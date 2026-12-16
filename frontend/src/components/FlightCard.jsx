import { Link } from 'react-router-dom';

import AirlineLogo from './AirlineLogo';
import StatusBadge from './StatusBadge';
import { formatCurrency, formatDateTime, formatDuration } from './formatters';

function formatShortTime(isoString) {
  if (!isoString) return '--:--';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function FlightCard({ flight, passengerCount = 1 }) {
  const duration = formatDuration(flight.departure_datetime, flight.arrival_datetime);
  const parsedPassengers = Number.parseInt(passengerCount, 10);
  const detailsUrl =
    Number.isInteger(parsedPassengers) && parsedPassengers > 1
      ? `/flights/${flight.id}?passengers=${parsedPassengers}`
      : `/flights/${flight.id}`;
  const ratio =
    flight.total_seats > 0 ? Math.min(100, (flight.available_seats / flight.total_seats) * 100) : 0;
  const meterVariant =
    flight.available_seats === 0
      ? 'seat-meter__fill--empty'
      : flight.available_seats <= 5
        ? 'seat-meter__fill--low'
        : '';

  return (
    <article className="flight-card">
      <div>
        <div className="flight-card__brand">
          <AirlineLogo
            airlineName={flight.airline_name}
            flightNumber={flight.flight_number}
            size="md"
          />
          <div>
            <div className="flight-card__airline">{flight.airline_name}</div>
            <div className="flight-card__number tabular">Flight {flight.flight_number}</div>
          </div>
        </div>
        <div style={{ marginTop: '0.65rem' }}>
          <StatusBadge value={flight.flight_status} />
        </div>
      </div>

      <div className="flight-route">
        <div>
          <div className="flight-point__code tabular">{formatShortTime(flight.departure_datetime)}</div>
          <div className="flight-point__city">
            <strong>{flight.departure_airport}</strong> • {flight.departure_city}
          </div>
          <div className="flight-point__time tabular">{formatDateTime(flight.departure_datetime)}</div>
        </div>

        <div className="flight-line">
          <span>{duration || 'Direct'}</span>
          <div className="flight-line__track" aria-hidden="true">
            <span className="flight-line__bar" />
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
            </svg>
            <span className="flight-line__bar" />
          </div>
          <span>Direct</span>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div className="flight-point__code tabular">{formatShortTime(flight.arrival_datetime)}</div>
          <div className="flight-point__city">
            <strong>{flight.arrival_airport}</strong> • {flight.arrival_city}
          </div>
          <div className="flight-point__time tabular">{formatDateTime(flight.arrival_datetime)}</div>
        </div>
      </div>

      <div className="flight-card__action">
        <div className="price-tag">{formatCurrency(flight.price)}</div>
        <div className="muted tabular" style={{ fontSize: '0.83rem', fontWeight: 600 }}>
          {flight.available_seats} of {flight.total_seats} seats left
        </div>
        <div className="seat-meter" aria-hidden="true">
          <div className={`seat-meter__fill ${meterVariant}`} style={{ width: `${ratio}%` }} />
        </div>
        <Link to={detailsUrl} className="btn btn-primary btn-sm" style={{ marginTop: '0.35rem' }}>
          {flight.flight_status === 'Cancelled' || flight.available_seats === 0
            ? 'View Details'
            : 'Choose Flight'}
        </Link>
      </div>
    </article>
  );
}
