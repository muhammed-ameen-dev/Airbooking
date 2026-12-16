import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { extractErrorMessage } from '../../api/client';
import { getFlightDetails } from '../../api/flightsApi';
import AirlineLogo from '../../components/AirlineLogo';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency, formatDateTime, formatDuration } from '../../components/formatters';

export default function FlightDetailsPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const requestedPassengers = Math.max(
    1,
    Math.min(
      9,
      Number.parseInt(searchParams.get('passengers') || searchParams.get('seats') || '1', 10) || 1
    )
  );

  const [flight, setFlight] = useState(null);
  const [seats, setSeats] = useState(requestedPassengers);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;

    async function loadFlight() {
      setLoading(true);
      setErrorMessage('');
      try {
        const data = await getFlightDetails(id);
        if (!active) return;
        setFlight(data);
        const cap = Math.max(1, Math.min(9, data.available_seats || 1));
        setSeats(Math.min(requestedPassengers, cap));
      } catch (err) {
        if (!active) return;
        setErrorMessage(extractErrorMessage(err, 'Unable to load flight details.'));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadFlight();
    return () => {
      active = false;
    };
  }, [id, requestedPassengers]);

  if (loading) {
    return <LoadingSpinner label="Loading flight details..." />;
  }

  if (errorMessage || !flight) {
    return (
      <div className="card">
        <AlertBanner type="error" message={errorMessage || 'Flight not found.'} />
        <Link to="/flights/search" className="btn btn-secondary">
          Back to Flight Search
        </Link>
      </div>
    );
  }

  const isBookable = flight.flight_status !== 'Cancelled' && flight.available_seats > 0;
  const maxSeats = Math.max(1, Math.min(9, flight.available_seats));
  const parsedSeats = Number.parseInt(seats, 10) || 0;
  const isSeatInputValid =
    Number.isInteger(Number(seats)) && parsedSeats >= 1 && parsedSeats <= maxSeats;
  const validSeats = Math.min(Math.max(1, parsedSeats || 1), maxSeats);
  const estimatedTotal = Number(flight.price) * validSeats;
  const duration = formatDuration(flight.departure_datetime, flight.arrival_datetime);

  const handleChooseSeatsClick = () => {
    navigate(`/flights/${flight.id}/seats?passengers=${validSeats}`);
  };

  return (
    <div>
      <div className="checkout-steps" aria-label="Booking progress">
        <span className="checkout-step checkout-step--active">
          <span className="checkout-step__num">1</span>
          Flight Details
        </span>
        <span className="checkout-step__sep">→</span>
        <span className="checkout-step">
          <span className="checkout-step__num">2</span>
          Select Seats
        </span>
        <span className="checkout-step__sep">→</span>
        <span className="checkout-step">
          <span className="checkout-step__num">3</span>
          Simulated Payment
        </span>
        <span className="checkout-step__sep">→</span>
        <span className="checkout-step">
          <span className="checkout-step__num">4</span>
          Confirmation
        </span>
      </div>

      <section className="hero-card" style={{ padding: '1.75rem' }}>
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <div className="inline-airline-meta" style={{ marginBottom: '0.65rem' }}>
              <AirlineLogo
                airlineName={flight.airline_name}
                flightNumber={flight.flight_number}
                size="sm"
              />
              <span className="hero-eyebrow" style={{ marginBottom: 0 }}>
                {flight.airline_name} • Flight {flight.flight_number}
              </span>
            </div>
            <h1>
              {flight.departure_airport} → {flight.arrival_airport}
            </h1>
            <p className="tabular">
              {flight.departure_city} to {flight.arrival_city}
              {duration ? ` • ${duration} Non-stop` : ''}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <StatusBadge value={flight.flight_status} />
            <Link to="/flights/search" className="btn btn-outline btn-sm">
              Back to Search
            </Link>
          </div>
        </div>
      </section>

      {!isBookable && (
        <AlertBanner
          type="error"
          message={
            flight.flight_status === 'Cancelled'
              ? 'This flight has been cancelled and cannot be booked.'
              : 'This flight has no available seats remaining.'
          }
        />
      )}

      <div className="grid-2">
        <section className="card">
          <h2 className="card__title">Flight Itinerary</h2>
          <div className="summary-row">
            <span className="muted">Airline</span>
            <span className="inline-airline-meta">
              <AirlineLogo
                airlineName={flight.airline_name}
                flightNumber={flight.flight_number}
                size="sm"
              />
              <strong>{flight.airline_name}</strong>
            </span>
          </div>
          <div className="summary-row">
            <span className="muted">Flight Number</span>
            <strong className="tabular">{flight.flight_number}</strong>
          </div>
          <div className="summary-row">
            <span className="muted">Departure</span>
            <span className="tabular">
              <strong>
                {flight.departure_city} ({flight.departure_airport})
              </strong>{' '}
              — {formatDateTime(flight.departure_datetime)}
            </span>
          </div>
          <div className="summary-row">
            <span className="muted">Arrival</span>
            <span className="tabular">
              <strong>
                {flight.arrival_city} ({flight.arrival_airport})
              </strong>{' '}
              — {formatDateTime(flight.arrival_datetime)}
            </span>
          </div>
          {duration && (
            <div className="summary-row">
              <span className="muted">Duration</span>
              <span>{duration}</span>
            </div>
          )}
          <div className="summary-row">
            <span className="muted">Flight Status</span>
            <StatusBadge value={flight.flight_status} />
          </div>
          <div className="summary-row">
            <span className="muted">Available Seats</span>
            <strong className="tabular">
              {flight.available_seats} / {flight.total_seats}
            </strong>
          </div>
        </section>

        <section className="card">
          <h2 className="card__title">Passengers & Fare Summary</h2>

          <div className="summary-row">
            <span className="muted">Price per Passenger</span>
            <strong className="tabular">{formatCurrency(flight.price)}</strong>
          </div>

          <div className="form-group" style={{ marginTop: '1rem' }}>
            <label className="form-label" htmlFor="seat-count-input">
              Number of Passengers
            </label>
            <div className="seat-stepper">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-label="Decrease passengers"
                disabled={!isBookable || validSeats <= 1}
                onClick={() => setSeats(Math.max(1, validSeats - 1))}
              >
                −
              </button>
              <input
                id="seat-count-input"
                type="number"
                min="1"
                max={maxSeats}
                className="form-input"
                value={seats}
                onChange={(e) => setSeats(e.target.value)}
                disabled={!isBookable}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-label="Increase passengers"
                disabled={!isBookable || validSeats >= maxSeats}
                onClick={() => setSeats(Math.min(maxSeats, validSeats + 1))}
              >
                +
              </button>
            </div>
            <span className="muted" style={{ fontSize: '0.82rem' }}>
              Available seats on flight: {flight.available_seats} seat(s)
            </span>
          </div>

          <div className="summary-row" style={{ marginTop: '1rem' }}>
            <span className="muted">
              Base Fare ({validSeats} × {formatCurrency(flight.price)})
            </span>
            <span className="tabular">{formatCurrency(estimatedTotal)}</span>
          </div>
          <div className="summary-row">
            <span className="summary-total">Estimated Base Fare</span>
            <span className="summary-total tabular">{formatCurrency(estimatedTotal)}</span>
          </div>
          <p className="muted" style={{ fontSize: '0.82rem', marginTop: '0.5rem', marginBottom: 0 }}>
            Choose specific seats on the 3-3 aircraft cabin map next. Extra-legroom charges apply if
            selected.
          </p>

          <button
            type="button"
            className="btn btn-accent btn-full"
            style={{ marginTop: '0.75rem' }}
            disabled={!isBookable || !isSeatInputValid}
            onClick={handleChooseSeatsClick}
          >
            Choose Your Seats
          </button>
        </section>
      </div>
    </div>
  );
}
