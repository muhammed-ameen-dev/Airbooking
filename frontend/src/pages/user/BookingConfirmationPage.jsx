import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';

import { getBookingDetails } from '../../api/bookingsApi';
import { extractErrorMessage } from '../../api/client';
import AirlineLogo from '../../components/AirlineLogo';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency, formatDateTime, formatDuration } from '../../components/formatters';

export default function BookingConfirmationPage() {
  const { bookingId } = useParams();
  const location = useLocation();

  const initialStateBooking =
    location.state?.booking && String(location.state.booking.id) === String(bookingId)
      ? location.state.booking
      : null;

  const [booking, setBooking] = useState(initialStateBooking);
  const [loading, setLoading] = useState(!initialStateBooking);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;

    async function syncBookingFromBackend() {
      if (!initialStateBooking) {
        setLoading(true);
      }
      setErrorMessage('');
      try {
        const data = await getBookingDetails(bookingId);
        if (!active) return;
        setBooking(data);
      } catch (err) {
        if (!active) return;
        if (!initialStateBooking) {
          setErrorMessage(extractErrorMessage(err, 'Unable to load booking confirmation.'));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    syncBookingFromBackend();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);

  if (loading) {
    return <LoadingSpinner label="Loading booking confirmation..." />;
  }

  if (errorMessage || !booking) {
    return (
      <div className="card">
        <AlertBanner type="error" message={errorMessage || 'Booking record not found.'} />
        <Link to="/my-trips" className="btn btn-secondary">
          Go to My Trips
        </Link>
      </div>
    );
  }

  const flight = booking.flight || {};
  const isConfirmedPaid =
    booking.payment_status === 'Paid' && booking.booking_status === 'Confirmed';
  const isPending = booking.booking_status === 'Pending' && booking.payment_status === 'Pending';

  const seatDisplayList =
    booking.seat_details && booking.seat_details.length > 0
      ? booking.seat_details
      : (booking.selected_seats || []).map((s) => ({ seat_number: s, extra_price: 0 }));

  const passengerCount = Number(booking.number_of_seats || seatDisplayList.length || 0);
  const baseFareSubtotal = Number(flight.price || 0) * passengerCount;
  const extraLegroomTotal = seatDisplayList.reduce(
    (sum, s) => sum + Number(s.extra_price || 0),
    0
  );
  const duration = formatDuration(flight.departure_datetime, flight.arrival_datetime);

  const departureDisplay = flight.departure_city
    ? `${flight.departure_city} (${flight.departure_airport || '—'})`
    : flight.departure_airport || '—';
  const arrivalDisplay = flight.arrival_city
    ? `${flight.arrival_city} (${flight.arrival_airport || '—'})`
    : flight.arrival_airport || '—';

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
        <span
          className={`checkout-step ${
            isConfirmedPaid ? 'checkout-step--done' : 'checkout-step--active'
          }`}
        >
          <span className="checkout-step__num">{isConfirmedPaid ? '✓' : '3'}</span>
          Simulated Payment
        </span>
        <span className="checkout-step__sep">→</span>
        <span className={`checkout-step ${isConfirmedPaid ? 'checkout-step--active' : ''}`}>
          <span className="checkout-step__num">4</span>
          Confirmation
        </span>
      </div>

      {isConfirmedPaid ? (
        <AlertBanner
          type="success"
          message={
            location.state?.message ||
            'Booking confirmed! Simulated payment completed and your seats have been assigned.'
          }
        />
      ) : isPending ? (
        <AlertBanner
          type="warning"
          message="Payment is still Pending. Complete simulated payment before the reservation expires to confirm your booking."
        />
      ) : (
        <AlertBanner
          type="error"
          message={`Booking status: ${booking.booking_status || 'Cancelled'} • Payment status: ${
            booking.payment_status || 'Failed'
          }.`}
        />
      )}

      <section className="boarding-pass">
        <div className="boarding-pass__header">
          <div>
            <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', opacity: 0.84, letterSpacing: '0.04em' }}>
              Booking Reference
            </div>
            <div className="boarding-pass__ref">{booking.booking_reference || '—'}</div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <StatusBadge value={booking.booking_status || 'Pending'} />
            <StatusBadge value={booking.payment_status || 'Pending'} />
          </div>
        </div>

        <div className="boarding-pass__body">
          <div className="grid-3">
            <div className="stat-box">
              <div className="stat-box__label">Route</div>
              <div className="stat-box__value" style={{ fontSize: '1.25rem' }}>
                {flight.departure_airport || '—'} → {flight.arrival_airport || '—'}
              </div>
            </div>
            <div className="stat-box stat-box--accent">
              <div className="stat-box__label">Passengers</div>
              <div className="stat-box__value">{passengerCount}</div>
            </div>
            <div className="stat-box stat-box--success">
              <div className="stat-box__label">
                {isConfirmedPaid ? 'Total Paid (Simulated)' : 'Total Fare'}
              </div>
              <div className="stat-box__value">{formatCurrency(booking.total_amount)}</div>
            </div>
          </div>

          <div className="boarding-pass__divider" />

          <div className="summary-row">
            <span className="muted">Booking Reference</span>
            <strong className="tabular">{booking.booking_reference || '—'}</strong>
          </div>
          <div className="summary-row">
            <span className="muted">Passenger</span>
            <strong>{booking.passenger_name || booking.username || 'Traveler'}</strong>
          </div>
          <div className="summary-row">
            <span className="muted">Airline</span>
            <span className="inline-airline-meta">
              <AirlineLogo
                airlineName={flight.airline_name}
                flightNumber={flight.flight_number}
                size="sm"
              />
              <strong>{flight.airline_name || '—'}</strong>
            </span>
          </div>
          <div className="summary-row">
            <span className="muted">Flight Number</span>
            <strong className="tabular">{flight.flight_number || '—'}</strong>
          </div>
          <div className="summary-row">
            <span className="muted">Departure Airport</span>
            <strong>{departureDisplay}</strong>
          </div>
          <div className="summary-row">
            <span className="muted">Arrival Airport</span>
            <strong>{arrivalDisplay}</strong>
          </div>
          <div className="summary-row">
            <span className="muted">Departure Date &amp; Time</span>
            <span className="tabular">{formatDateTime(flight.departure_datetime)}</span>
          </div>
          <div className="summary-row">
            <span className="muted">Arrival Date &amp; Time</span>
            <span className="tabular">{formatDateTime(flight.arrival_datetime)}</span>
          </div>
          {duration && (
            <div className="summary-row">
              <span className="muted">Duration</span>
              <span>{duration}</span>
            </div>
          )}
          <div className="summary-row">
            <span className="muted">Passenger Count</span>
            <strong className="tabular">
              {passengerCount} {passengerCount === 1 ? 'passenger' : 'passengers'}
            </strong>
          </div>
          <div className="summary-row">
            <span className="muted">Selected Seats</span>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              {seatDisplayList.length > 0 ? (
                seatDisplayList.map((seat) => (
                  <span key={seat.seat_number} className="seat-chip seat-chip--readonly">
                    {seat.seat_number}
                    {Number(seat.extra_price) > 0 && (
                      <span className="seat-chip__extra">+{formatCurrency(seat.extra_price)}</span>
                    )}
                  </span>
                ))
              ) : (
                <span>{passengerCount} seat(s)</span>
              )}
            </div>
          </div>
          {Number(flight.price) > 0 && (
            <div className="summary-row">
              <span className="muted">
                Base Fare ({passengerCount} × {formatCurrency(flight.price)})
              </span>
              <span className="tabular">{formatCurrency(baseFareSubtotal)}</span>
            </div>
          )}
          {extraLegroomTotal > 0 && (
            <div className="summary-row">
              <span className="muted">Extra Legroom Charges</span>
              <span className="tabular">{formatCurrency(extraLegroomTotal)}</span>
            </div>
          )}
          <div className="summary-row">
            <span className="muted">Total Amount</span>
            <strong className="tabular">{formatCurrency(booking.total_amount)}</strong>
          </div>
          <div className="summary-row">
            <span className="muted">Payment Status</span>
            <StatusBadge value={booking.payment_status || 'Pending'} />
          </div>
          <div className="summary-row">
            <span className="muted">Flight Status</span>
            <StatusBadge value={flight.flight_status || 'On-time'} />
          </div>
          <div className="summary-row">
            <span className="muted">Booked On</span>
            <span className="tabular">{formatDateTime(booking.created_at)}</span>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '1.5rem' }}>
            {isPending && (
              <Link to={`/bookings/${booking.id}/payment`} className="btn btn-accent">
                Complete Simulated Payment
              </Link>
            )}
            <Link to="/my-trips" className="btn btn-primary">
              View My Trips
            </Link>
            <Link to="/flights/search" className="btn btn-secondary">
              Book Another Flight
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
