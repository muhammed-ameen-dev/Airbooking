"""
Tests for flight search, filtering, flight details, real-time status fallback,
and admin flight management endpoints.
"""

from datetime import timedelta
from decimal import Decimal
from unittest.mock import Mock, patch

import requests
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Flight, FlightSeat

User = get_user_model()


class FlightsAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='traveler',
            email='traveler@example.com',
            password='StrongPassword123!',
            approval_status=User.ApprovalStatus.APPROVED,
        )
        self.admin = User.objects.create_superuser(
            username='flightadmin',
            email='flightadmin@airbooking.local',
            password='AdminPassword123!',
        )

        now = timezone.now() + timedelta(days=3)
        self.flight1 = Flight.objects.create(
            airline_name='AirBooking Airways',
            flight_number='AB101',
            departure_airport='JFK',
            arrival_airport='LHR',
            departure_city='New York',
            arrival_city='London',
            departure_datetime=now,
            arrival_datetime=now + timedelta(hours=7),
            price=Decimal('550.00'),
            total_seats=100,
            available_seats=25,
            flight_status=Flight.FlightStatus.ON_TIME,
        )
        self.flight2 = Flight.objects.create(
            airline_name='SkyJet',
            flight_number='SJ202',
            departure_airport='JFK',
            arrival_airport='DXB',
            departure_city='New York',
            arrival_city='Dubai',
            departure_datetime=now + timedelta(days=2),
            arrival_datetime=now + timedelta(days=2, hours=12),
            price=Decimal('780.00'),
            total_seats=80,
            available_seats=0,
            flight_status=Flight.FlightStatus.ON_TIME,
        )
        self.flight3 = Flight.objects.create(
            airline_name='SkyJet',
            flight_number='SJ303',
            departure_airport='JFK',
            arrival_airport='LHR',
            departure_city='New York',
            arrival_city='London',
            departure_datetime=now + timedelta(hours=2),
            arrival_datetime=now + timedelta(hours=9),
            price=Decimal('610.00'),
            total_seats=60,
            available_seats=10,
            flight_status=Flight.FlightStatus.CANCELLED,
        )

    def test_unauthenticated_flight_search_rejected(self):
        resp = self.client.get(reverse('flight-search'))
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_flight_search_filters(self):
        self.client.force_authenticate(user=self.user)
        search_url = reverse('flight-search')

        # Filter by airports + availability
        resp = self.client.get(
            search_url,
            {
                'departure_airport': 'JFK',
                'arrival_airport': 'LHR',
                'available_only': 'true',
            },
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data), 1)
        self.assertEqual(resp.data[0]['flight_number'], 'AB101')

        # Filter by travel_date
        travel_date = self.flight2.departure_datetime.date().isoformat()
        date_resp = self.client.get(search_url, {'travel_date': travel_date})
        self.assertEqual(date_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(date_resp.data), 1)
        self.assertEqual(date_resp.data[0]['flight_number'], 'SJ202')

        # Invalid travel_date returns 400
        bad_date_resp = self.client.get(search_url, {'travel_date': '16-12-2026'})
        self.assertEqual(bad_date_resp.status_code, status.HTTP_400_BAD_REQUEST)

    @override_settings(AIRLABS_API_KEY='', OPENSKY_CLIENT_ID='', OPENSKY_CLIENT_SECRET='')
    def test_flight_detail_uses_stored_status_when_api_credentials_missing(self):
        self.client.force_authenticate(user=self.user)
        resp = self.client.get(reverse('flight-detail', args=[self.flight1.pk]))
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['flight_number'], 'AB101')
        self.assertFalse(resp.data['live_status']['is_live'])
        self.assertEqual(resp.data['live_status']['source'], 'database')
        self.assertEqual(resp.data['live_status']['status'], 'On-time')

    @override_settings(FLIGHT_STATUS_PROVIDER='airlabs', AIRLABS_API_KEY='secret-test-key')
    def test_flight_detail_airlabs_integration_and_graceful_fallback(self):
        self.client.force_authenticate(user=self.user)
        detail_url = reverse('flight-detail', args=[self.flight1.pk])

        mock_resp = Mock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {'response': {'status': 'delayed', 'delayed': 35}}
        mock_resp.raise_for_status = Mock()

        with patch('flights.services.requests.get', return_value=mock_resp):
            live_resp = self.client.get(detail_url)

        self.assertEqual(live_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(live_resp.data['live_status']['is_live'])
        self.assertEqual(live_resp.data['live_status']['status'], 'Delayed')
        self.assertNotIn('secret-test-key', str(live_resp.data))

        with patch('flights.services.requests.get', side_effect=requests.Timeout('timed out')):
            fallback_resp = self.client.get(detail_url)

        self.assertEqual(fallback_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(fallback_resp.data['live_status']['is_live'])
        self.assertEqual(fallback_resp.data['live_status']['source'], 'database_fallback')

    def test_admin_flight_management_and_authorization(self):
        self.client.force_authenticate(user=self.user)
        self.assertEqual(
            self.client.get(reverse('admin-flight-list-create')).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.put(
                reverse('admin-flight-status', args=[self.flight1.pk]),
                {'flight_status': 'Delayed'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.client.force_authenticate(user=self.admin)
        dep = timezone.now() + timedelta(days=5)
        create_resp = self.client.post(
            reverse('admin-flight-list-create'),
            {
                'airline_name': 'Pacific Air',
                'flight_number': 'pa909',
                'departure_airport': 'sfo',
                'arrival_airport': 'nrt',
                'departure_city': 'San Francisco',
                'arrival_city': 'Tokyo',
                'departure_datetime': dep.isoformat(),
                'arrival_datetime': (dep + timedelta(hours=11)).isoformat(),
                'price': '950.00',
                'total_seats': 120,
            },
            format='json',
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        created_id = create_resp.data['id']
        self.assertEqual(create_resp.data['flight_number'], 'PA909')
        self.assertEqual(create_resp.data['available_seats'], 120)

        # Update status
        status_resp = self.client.put(
            reverse('admin-flight-status', args=[created_id]),
            {'flight_status': 'Delayed'},
            format='json',
        )
        self.assertEqual(status_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(status_resp.data['flight']['flight_status'], 'Delayed')

        # Reject invalid negative price
        bad_update_resp = self.client.patch(
            reverse('admin-flight-detail', args=[created_id]),
            {'price': '-10.00'},
            format='json',
        )
        self.assertEqual(bad_update_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Full PUT update and DELETE unbooked flight
        put_resp = self.client.put(
            reverse('admin-flight-detail', args=[created_id]),
            {
                'airline_name': 'Pacific Air Express',
                'flight_number': 'PA909',
                'departure_airport': 'SFO',
                'arrival_airport': 'NRT',
                'departure_city': 'San Francisco',
                'arrival_city': 'Tokyo',
                'departure_datetime': dep.isoformat(),
                'arrival_datetime': (dep + timedelta(hours=10)).isoformat(),
                'price': '990.00',
                'total_seats': 120,
                'available_seats': 115,
                'flight_status': 'On-time',
            },
            format='json',
        )
        self.assertEqual(put_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(put_resp.data['airline_name'], 'Pacific Air Express')

        delete_resp = self.client.delete(reverse('admin-flight-detail', args=[created_id]))
        self.assertEqual(delete_resp.status_code, status.HTTP_204_NO_CONTENT)

    @override_settings(FLIGHT_STATUS_PROVIDER='airlabs', AIRLABS_API_KEY='secret-test-key')
    def test_airlabs_rate_limit_and_additional_search_filters(self):
        self.client.force_authenticate(user=self.user)

        rate_limit_resp = Mock()
        rate_limit_resp.status_code = 429
        with patch('flights.services.requests.get', return_value=rate_limit_resp):
            detail_resp = self.client.get(reverse('flight-detail', args=[self.flight1.pk]))

        self.assertEqual(detail_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(detail_resp.data['live_status']['is_live'])
        self.assertEqual(detail_resp.data['live_status']['source'], 'database_fallback')

        search_url = reverse('flight-search')
        city_resp = self.client.get(
            search_url, {'departure_city': 'New York', 'arrival_city': 'London', 'min_seats': '5'}
        )
        self.assertEqual(city_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(city_resp.data), 1)
        self.assertEqual(city_resp.data[0]['flight_number'], 'AB101')

        combined_resp = self.client.get(
            search_url,
            {'departure': 'New York', 'arrival': 'LHR', 'airline': 'AirBooking'},
        )
        self.assertEqual(combined_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(combined_resp.data), 1)
        self.assertEqual(combined_resp.data[0]['flight_number'], 'AB101')

    def test_flight_model_validation_and_db_constraints(self):
        dep = timezone.now() + timedelta(days=7)
        bad_flight = Flight(
            airline_name='Test Air',
            flight_number='TA100',
            departure_airport='DEL',
            arrival_airport='DEL',
            departure_city='Delhi',
            arrival_city='Delhi',
            departure_datetime=dep,
            arrival_datetime=dep - timedelta(hours=1),
            price=Decimal('-100.00'),
            total_seats=10,
            available_seats=15,
        )
        with self.assertRaises(ValidationError):
            bad_flight.full_clean()

        with self.assertRaises(IntegrityError):
            Flight.objects.create(
                airline_name='Test Air',
                flight_number='TA101',
                departure_airport='DEL',
                arrival_airport='BOM',
                departure_city='Delhi',
                arrival_city='Mumbai',
                departure_datetime=dep,
                arrival_datetime=dep + timedelta(hours=2),
                price=Decimal('1000.00'),
                total_seats=10,
                available_seats=12,
            )

    @override_settings(FLIGHT_STATUS_PROVIDER='airlabs', AIRLABS_API_KEY='secret-test-key')
    def test_flight_status_endpoint_and_airlabs_error_quota_payloads(self):
        status_url = reverse('flight-status', args=[self.flight1.pk])
        self.assertEqual(self.client.get(status_url).status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.user)

        quota_resp = Mock()
        quota_resp.status_code = 200
        quota_resp.json.return_value = {
            'error': {'code': 'month_limit_exceeded', 'message': 'Monthly limit exceeded'}
        }
        with patch('flights.services.requests.get', return_value=quota_resp):
            resp_quota = self.client.get(status_url)

        self.assertEqual(resp_quota.status_code, status.HTTP_200_OK)
        self.assertFalse(resp_quota.data['live_status']['is_live'])
        self.assertIn('quota', resp_quota.data['live_status']['message'].lower())
        self.assertNotIn('secret-test-key', str(resp_quota.data))

        auth_resp = Mock()
        auth_resp.status_code = 401
        auth_resp.json.return_value = {'error': {'code': 'unknown_api_key'}}
        with patch('flights.services.requests.get', return_value=auth_resp):
            resp_auth = self.client.get(status_url)

        self.assertEqual(resp_auth.status_code, status.HTTP_200_OK)
        self.assertFalse(resp_auth.data['live_status']['is_live'])
        self.assertEqual(resp_auth.data['stored_status'], self.flight1.flight_status)
        self.assertNotIn('secret-test-key', str(resp_auth.data))

    def test_seat_map_endpoint_layout_and_flight_seat_uniqueness(self):
        seats_url = reverse('flight-seats', args=[self.flight1.pk])
        self.assertEqual(self.client.get(seats_url).status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.user)
        resp = self.client.get(seats_url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['layout']['columns_left'], ['A', 'B', 'C'])
        self.assertEqual(resp.data['layout']['columns_right'], ['D', 'E', 'F'])
        self.assertEqual(len(resp.data['seats']), self.flight1.total_seats)

        row1_a = next(s for s in resp.data['seats'] if s['seat_number'] == '1A')
        self.assertEqual(row1_a['seat_class'], FlightSeat.SeatClass.EXTRA_LEGROOM)
        self.assertEqual(Decimal(row1_a['extra_price']), Decimal('500.00'))

        # Same seat_number cannot repeat within the same flight
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                FlightSeat.objects.create(
                    flight=self.flight1,
                    seat_number='1A',
                    row_number=99,
                    column_letter='A',
                )

        # Same seat_number IS allowed independently on another flight
        other_seat = FlightSeat.objects.filter(flight=self.flight2, seat_number='1A').first()
        if other_seat is None:
            other_seat = FlightSeat.objects.create(
                flight=self.flight2,
                seat_number='1A',
                row_number=1,
                column_letter='A',
            )
        self.assertEqual(other_seat.seat_number, '1A')
