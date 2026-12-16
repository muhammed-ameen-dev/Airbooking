import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';

import { getBookingDetails, processSimulatedPayment } from '../../api/bookingsApi';
import { extractErrorMessage } from '../../api/client';
import AirlineLogo from '../../components/AirlineLogo';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency, formatDateTime, formatDuration } from '../../components/formatters';
import { useAuth } from '../../context/AuthContext';

function formatCountdown(secondsRemaining) {
  if (secondsRemaining === null || secondsRemaining <= 0) return '00:00';
  const mins = Math.floor(secondsRemaining / 60);
  const secs = secondsRemaining % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function BookingPaymentPage() {
  const { bookingId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [booking, setBooking] = useState(() => location.state?.booking || null);
  const [loading, setLoading] = useState(!location.state?.booking);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState(() => location.state?.message || '');
  const [secondsLeft, setSecondsLeft] = useState(null);

  const loadReservation = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const data = await getBookingDetails(bookingId);
      setBooking(data);
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Unable to load reservation details.'));
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    if (!booking || String(booking.id) !== String(bookingId)) {
      loadReservation();
    }
  }, [booking, bookingId, loadReservation]);

  useEffect(() => {
    if (!booking?.reserved_until || booking.booking_status !== 'Pending') {
      setSecondsLeft(null);
      return undefined;
    }

    const computeRemaining = () => {
      const diff = Math.floor((new Date(booking.reserved_until).getTime() - Date.now()) / 1000);
      return Math.max(0, diff);
    };

    setSecondsLeft(computeRemaining());
    const timer = setInterval(() => {
      setSecondsLeft(computeRemaining());
    }, 1000);

    return () => clearInterval(timer);
  }, [booking?.reserved_until, booking?.booking_status]);

  if (loading) {
    return <LoadingSpinner label="Loading reservation summary..." />;
  }

  if (!booking) {
    return (
      <div className="card">
        <AlertBanner type="error" message={errorMessage || 'Booking reservation was not found.'} />
        <Link to="/flights/search" className="btn btn-secondary">
          Back to Flight Search
        </Link>
      </div>
    );
  }

  const flight = booking.flight || {};
  const isPending = booking.booking_status === 'Pending' && booking.payment_status === 'Pending';
  const isConfirmed = booking.booking_status === 'Confirmed' && booking.payment_status === 'Paid';
  const isExpired = isPending && secondsLeft !== null && secondsLeft <= 0;
  const canPay = isPending && !isExpired && !submitting;

  const extraTotal = (booking.seat_details || []).reduce(
    (sum, s) => sum + Number(s.extra_price || 0),
    0
  );
  const baseSubtotal = Number(flight.price || 0) * booking.number_of_seats;
  const duration = formatDuration(flight.departure_datetime, flight.arrival_datetime);

  const handlePayment = async (outcome) => {
    if (!canPay) return;
    setErrorMessage('');
    setInfoMessage('');
    setSubmitting(true);
    try {
      const response = await processSimulatedPayment(booking.id, {
        simulate_outcome: outcome,
      });
      navigate(`/bookings/confirmation/${response.booking.id}`, {
        replace: true,
        state: {
          booking: response.booking,
          message: response.message,
        },
      });
    } catch (err) {
      const updatedBooking = err?.response?.data?.booking;
      if (updatedBooking) {
        setBooking(updatedBooking);
      }
      setErrorMessage(
        extractErrorMessage(
          err,
          'Simulated payment could not be completed. Reserved seats may have been released.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="checkout-steps" aria-label="Booking progress">
        <span className="checkout-step checkout-step--done">
          <span className="checkout-step__num">✓</span>
          Flight Details
        </span>
        <span className="checkout-step__sep">→</span>
        <span className="checkout-step checkout-step--done">
          <span className="checkout-step__num">✓</span>
          Select Seats
        </span>
        <span className="checkout-step__sep">→</span>
        <span className="checkout-step checkout-step--active">
          <span className="checkout-step__num">3</span>
          Simulated Payment
        </span>
        <span className="checkout-step__sep">→</span>
        <span className="checkout-step">
          <span className="checkout-step__num">4</span>
          Confirmation
        </span>
      </div>

      <div className="page-header">
        <div>
          <h1 className="page-title">Booking Review &amp; Simulated Payment</h1>
          <p className="page-subtitle">
            Reference <strong className="tabular">{booking.booking_reference}</strong> — Complete
            simulated checkout to lock your selected seats.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <StatusBadge value={booking.booking_status} />
          <StatusBadge value={booking.payment_status} />
        </div>
      </div>

      {infoMessage && !errorMessage && <AlertBanner type="info" message={infoMessage} />}
      <AlertBanner type="error" message={errorMessage} />

      {isExpired && (
        <AlertBanner
          type="warning"
          message="Your temporary seat reservation window has expired. Reserved seats have been released back to the aircraft cabin map."
        />
      )}

      {isConfirmed && (
        <AlertBanner
          type="success"
          message="Payment has already been completed and your booking is confirmed."
        />
      )}

      <div className="grid-2">
        <section className="card">
          <h2 className="card__title">Flight &amp; Selected Seat Details</h2>
          <div className="summary-row">
            <span className="muted">Booking Reference</span>
            <strong className="tabular">{booking.booking_reference}</strong>
          </div>
          <div className="summary-row">
            <span className="muted">Passenger</span>
            <strong>{booking.passenger_name || user?.full_name || user?.username}</strong>
          </div>
          <div className="summary-row">
            <span className="muted">Flight</span>
            <span className="inline-airline-meta">
              <AirlineLogo
                airlineName={flight.airline_name}
                flightNumber={flight.flight_number}
                size="sm"
              />
              <strong>
                {flight.airline_name} ({flight.flight_number})
              </strong>
            </span>
          </div>
          <div className="summary-row">
            <span className="muted">Route</span>
            <span>
              {flight.departure_city} ({flight.departure_airport}) →{' '}
              {flight.arrival_city} ({flight.arrival_airport})
            </span>
          </div>
          <div className="summary-row">
            <span className="muted">Departure</span>
            <span className="tabular">{formatDateTime(flight.departure_datetime)}</span>
          </div>
          <div className="summary-row">
            <span className="muted">Arrival</span>
            <span className="tabular">{formatDateTime(flight.arrival_datetime)}</span>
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
            <span className="muted">Passengers</span>
            <strong className="tabular">{booking.number_of_seats}</strong>
          </div>
          <div className="summary-row">
            <span className="muted">Selected Seats</span>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              {(booking.seat_details && booking.seat_details.length > 0
                ? booking.seat_details
                : (booking.selected_seats || []).map((s) => ({ seat_number: s, extra_price: 0 }))
              ).map((seat) => (
                <span key={seat.seat_number} className="seat-chip seat-chip--readonly">
                  {seat.seat_number}
                  {Number(seat.extra_price) > 0 && (
                    <span className="seat-chip__extra">+{formatCurrency(seat.extra_price)}</span>
                  )}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="card">
          <h2 className="card__title">Simulated Payment</h2>

          {isPending && secondsLeft !== null && !isExpired && (
            <div className="summary-row">
              <span className="muted">Seat Hold Timer</span>
              <strong className="tabular" style={{ color: 'var(--blue-700)' }}>
                {formatCountdown(secondsLeft)} remaining
              </strong>
            </div>
          )}

          <div className="summary-row">
            <span className="muted">Price per Passenger</span>
            <span className="tabular">{formatCurrency(flight.price)}</span>
          </div>
          <div className="summary-row">
            <span className="muted">
              Base Fare ({booking.number_of_seats} × {formatCurrency(flight.price)})
            </span>
            <span className="tabular">{formatCurrency(baseSubtotal)}</span>
          </div>
          <div className="summary-row">
            <span className="muted">Extra Legroom Charges</span>
            <span className="tabular">{formatCurrency(extraTotal)}</span>
          </div>
          <div className="summary-row">
            <span className="summary-total">Total Amount</span>
            <span className="summary-total tabular">{formatCurrency(booking.total_amount)}</span>
          </div>

          {isPending && !isExpired ? (
            <div style={{ marginTop: '1.25rem' }}>
              <button
                type="button"
                className="btn btn-accent btn-full"
                disabled={!canPay}
                onClick={() => handlePayment('success')}
              >
                {submitting
                  ? 'Processing Simulated Payment...'
                  : `Pay ${formatCurrency(booking.total_amount)} & Confirm Booking`}
              </button>
              <p className="muted" style={{ fontSize: '0.82rem', margin: '0.65rem 0 0', textAlign: 'center' }}>
                Simulated checkout — no card details or external payment required.
              </p>
            </div>
          ) : isConfirmed ? (
            <div style={{ marginTop: '1.25rem' }}>
              <Link to={`/bookings/confirmation/${booking.id}`} className="btn btn-primary btn-full">
                View Booking Confirmation
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '1.25rem' }}>
              <Link
                to={`/flights/${flight.id}/seats?passengers=${booking.number_of_seats}`}
                className="btn btn-primary"
              >
                Select Seats Again
              </Link>
              <Link to="/my-trips" className="btn btn-secondary">
                Go to My Trips
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
