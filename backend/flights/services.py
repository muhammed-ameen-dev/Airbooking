"""
Real-time flight status integration (AirLabs /v9/flight or OpenSky Network) with safe DB fallback.
"""

import logging

import requests
from django.conf import settings

from .models import Flight

logger = logging.getLogger(__name__)

_AIRLABS_STATUS_MAP = {
    'scheduled': Flight.FlightStatus.ON_TIME,
    'en-route': Flight.FlightStatus.ON_TIME,
    'active': Flight.FlightStatus.ON_TIME,
    'landed': Flight.FlightStatus.ON_TIME,
    'delayed': Flight.FlightStatus.DELAYED,
    'cancelled': Flight.FlightStatus.CANCELLED,
    'canceled': Flight.FlightStatus.CANCELLED,
}

_AIRLABS_QUOTA_CODES = {'min_limit_exceeded', 'hour_limit_exceeded', 'month_limit_exceeded'}
_AIRLABS_AUTH_CODES = {'unknown_api_key', 'expired_api_key'}


def _database_status_payload(flight: Flight, *, source: str, message: str) -> dict:
    return {
        'status': flight.flight_status,
        'source': source,
        'is_live': False,
        'provider': 'Database (Stored Status)',
        'message': message,
    }


def _safe_json(response: requests.Response) -> dict:
    try:
        data = response.json()
        return data if isinstance(data, dict) else {}
    except ValueError:
        return {}


def _airlabs_error_fallback(flight: Flight, error_code: str, status_code: int) -> dict:
    code = (error_code or '').strip().lower()
    if status_code == 429 or code in _AIRLABS_QUOTA_CODES:
        return _database_status_payload(
            flight,
            source='database_fallback',
            message='AirLabs API rate or quota limit reached; live status is unavailable (showing stored database status).',
        )
    if status_code in (401, 403) or code in _AIRLABS_AUTH_CODES:
        return _database_status_payload(
            flight,
            source='database_fallback',
            message='AirLabs API credentials were rejected; live status is unavailable (showing stored database status).',
        )
    if status_code == 404 or code == 'not_found':
        return _database_status_payload(
            flight,
            source='database_fallback',
            message='No live AirLabs record found for this flight; showing stored database status.',
        )
    return _database_status_payload(
        flight,
        source='database_fallback',
        message='AirLabs returned an error response; live status is unavailable (showing stored database status).',
    )


def _fetch_airlabs_status(flight: Flight, api_key: str) -> dict:
    flight_code = flight.flight_number.strip().upper()
    response = requests.get(
        'https://airlabs.co/api/v9/flight',
        params={'flight_iata': flight_code, 'api_key': api_key},
        timeout=5,
    )
    payload = _safe_json(response)
    error_obj = payload.get('error') if isinstance(payload.get('error'), dict) else {}
    error_code = str(error_obj.get('code') or '')

    if response.status_code in (400, 401, 403, 404, 429) or error_obj:
        return _airlabs_error_fallback(flight, error_code, response.status_code)

    response.raise_for_status()

    flight_data = payload.get('response')
    if not isinstance(flight_data, dict) or not flight_data:
        return _database_status_payload(
            flight,
            source='database_fallback',
            message='Live status is unavailable from AirLabs for this flight; showing stored database status.',
        )

    raw_status = str(flight_data.get('status') or '').strip().lower()
    delayed_minutes = flight_data.get('delayed') or 0
    mapped_status = _AIRLABS_STATUS_MAP.get(raw_status, flight.flight_status)
    if delayed_minutes and mapped_status == Flight.FlightStatus.ON_TIME:
        mapped_status = Flight.FlightStatus.DELAYED

    return {
        'status': mapped_status,
        'source': 'airlabs',
        'is_live': True,
        'provider': 'AirLabs',
        'flight_iata': flight_data.get('flight_iata') or flight_code,
        'dep_iata': flight_data.get('dep_iata'),
        'arr_iata': flight_data.get('arr_iata'),
        'raw_status': raw_status or None,
        'delayed_minutes': delayed_minutes,
        'message': 'Live status retrieved from AirLabs.',
    }


def _fetch_opensky_status(flight: Flight, client_id: str, client_secret: str) -> dict:
    token_resp = requests.post(
        'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token',
        data={
            'grant_type': 'client_credentials',
            'client_id': client_id,
            'client_secret': client_secret,
        },
        timeout=5,
    )
    if token_resp.status_code == 429:
        return _database_status_payload(
            flight,
            source='database_fallback',
            message='OpenSky rate limit reached; showing stored database flight status.',
        )
    token_resp.raise_for_status()
    access_token = token_resp.json().get('access_token')
    if not access_token:
        return _database_status_payload(
            flight,
            source='database_fallback',
            message='OpenSky authentication did not return a token; showing stored database status.',
        )

    states_resp = requests.get(
        'https://opensky-network.org/api/states/all',
        headers={'Authorization': f'Bearer {access_token}'},
        timeout=5,
    )
    if states_resp.status_code == 429:
        return _database_status_payload(
            flight,
            source='database_fallback',
            message='OpenSky rate limit reached; showing stored database flight status.',
        )
    states_resp.raise_for_status()
    states = states_resp.json().get('states') or []
    callsign_target = flight.flight_number.strip().upper()
    matched = next(
        (row for row in states if len(row) > 1 and str(row[1] or '').strip().upper() == callsign_target),
        None,
    )
    if not matched:
        return _database_status_payload(
            flight,
            source='database_fallback',
            message='Flight is not currently active in OpenSky live states; showing stored database status.',
        )

    return {
        'status': flight.flight_status,
        'source': 'opensky',
        'is_live': True,
        'provider': 'OpenSky Network',
        'on_ground': bool(matched[8]) if len(matched) > 8 else None,
        'message': 'Live aircraft state observed via OpenSky Network.',
    }


def get_flight_live_status(flight: Flight) -> dict:
    """
    Retrieve external flight status via configured provider (AirLabs or OpenSky),
    falling back safely to the stored database status when credentials are missing or API calls fail.
    """
    provider = getattr(settings, 'FLIGHT_STATUS_PROVIDER', 'airlabs').lower()

    try:
        if provider == 'opensky':
            client_id = getattr(settings, 'OPENSKY_CLIENT_ID', '').strip()
            client_secret = getattr(settings, 'OPENSKY_CLIENT_SECRET', '').strip()
            if not client_id or not client_secret:
                return _database_status_payload(
                    flight,
                    source='database',
                    message='Using stored database flight status (OpenSky credentials are not configured).',
                )
            return _fetch_opensky_status(flight, client_id, client_secret)

        api_key = getattr(settings, 'AIRLABS_API_KEY', '').strip()
        if not api_key:
            return _database_status_payload(
                flight,
                source='database',
                message='Using stored database flight status (AirLabs API key is not configured).',
            )
        return _fetch_airlabs_status(flight, api_key)

    except requests.RequestException as exc:
        logger.warning(
            'External flight status request failed for %s (%s).',
            flight.flight_number,
            exc.__class__.__name__,
        )
        return _database_status_payload(
            flight,
            source='database_fallback',
            message='External flight status service is temporarily unavailable; showing stored database status.',
        )
