import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { cancelBooking, getMyBookings } from '../../api/bookingsApi';
import { extractErrorMessage } from '../../api/client';
import AirlineLogo from '../../components/AirlineLogo';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency, formatDateTime } from '../../components/formatters';

export default function MyTripsPage() {
  const [bookings, setBookings] = useState([]);
  const [statusTab, setStatusTab] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const loadTrips = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const data = await getMyBookings();
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Unable to load your trips.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  const handleCancelBooking = async (bookingId) => {
    setErrorMessage('');
    setActionMessage('');
    setCancellingId(bookingId);
    try {
      const response = await cancelBooking(bookingId);
      setActionMessage(response?.message || 'Booking cancelled successfully.');
      setConfirmCancelId(null);
      await loadTrips();
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Unable to cancel booking.'));
    } finally {
      setCancellingId(null);
    }
  };

  const confirmedCount = bookings.filter((b) => b.booking_status === 'Confirmed').length;
  const pendingCount = bookings.filter((b) => b.booking_status === 'Pending').length;
  const cancelledCount = bookings.filter((b) => b.booking_status === 'Cancelled').length;
  const filteredBookings =
    statusTab === 'ALL'
      ? bookings
      : bookings.filter((b) => b.booking_status === statusTab);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Trips</h1>
          <p className="page-subtitle">
            View your flight reservations, simulated payment receipts, and current flight status.
          </p>
        </div>
        <Link to="/flights/search" className="btn btn-primary">
          Search Flights
        </Link>
      </div>

      {!loading && bookings.length > 0 && (
        <section className="grid-3" style={{ marginBottom: '1.25rem' }}>
          <div className="stat-box">
            <div className="stat-box__label">Total Bookings</div>
            <div className="stat-box__value">{bookings.length}</div>
          </div>
          <div className="stat-box stat-box--success">
            <div className="stat-box__label">Confirmed Trips</div>
            <div className="stat-box__value">{confirmedCount}</div>
          </div>
          <div className="stat-box stat-box--warning">
            <div className="stat-box__label">Cancelled Trips</div>
            <div className="stat-box__value">{cancelledCount}</div>
          </div>
        </section>
      )}

      {!loading && bookings.length > 0 && (
        <div className="tab-bar" role="tablist" aria-label="Filter trips by status">
          <button
            type="button"
            className={`tab-btn ${statusTab === 'ALL' ? 'tab-btn--active' : ''}`}
            onClick={() => setStatusTab('ALL')}
          >
            All Trips ({bookings.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${statusTab === 'Confirmed' ? 'tab-btn--active' : ''}`}
            onClick={() => setStatusTab('Confirmed')}
          >
            Confirmed ({confirmedCount})
          </button>
          <button
            type="button"
            className={`tab-btn ${statusTab === 'Pending' ? 'tab-btn--active' : ''}`}
            onClick={() => setStatusTab('Pending')}
          >
            Pending ({pendingCount})
          </button>
          <button
            type="button"
            className={`tab-btn ${statusTab === 'Cancelled' ? 'tab-btn--active' : ''}`}
            onClick={() => setStatusTab('Cancelled')}
          >
            Cancelled ({cancelledCount})
          </button>
        </div>
      )}

      <AlertBanner type="error" message={errorMessage} />
      <AlertBanner type="success" message={actionMessage} />

      {loading ? (
        <LoadingSpinner label="Loading your bookings..." />
      ) : bookings.length === 0 ? (
        <div className="card empty-state">
          <p style={{ marginTop: 0 }}>You have no flight bookings yet.</p>
          <Link to="/flights/search" className="btn btn-primary">
            Find Your First Flight
          </Link>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="card empty-state">
          No {statusTab.toLowerCase()} bookings found.
        </div>
      ) : (
        <div className="flight-list">
          {filteredBookings.map((booking) => (
            <article className="boarding-pass" key={booking.id}>
              <div className="boarding-pass__header" style={{ padding: '1rem 1.4rem' }}>
                <div className="inline-airline-meta">
                  <AirlineLogo
                    airlineName={booking.flight.airline_name}
                    flightNumber={booking.flight.flight_number}
                    size="sm"
                  />
                  <div>
                    <span style={{ fontSize: '0.78rem', opacity: 0.85, display: 'block' }}>
                      {booking.flight.airline_name} — Flight {booking.flight.flight_number} • Booked{' '}
                      {formatDateTime(booking.created_at)}
                    </span>
                    <strong className="boarding-pass__ref" style={{ fontSize: '1.15rem' }}>
                      {booking.booking_reference}
                    </strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <StatusBadge value={booking.booking_status} />
                  <StatusBadge value={booking.payment_status} />
                  <StatusBadge value={booking.flight.flight_status} />
                </div>
              </div>

              <div className="boarding-pass__body" style={{ padding: '1.25rem 1.4rem' }}>
                <div className="grid-3" style={{ marginBottom: '1rem' }}>
                  <div className="stat-box">
                    <div className="stat-box__label">Route</div>
                    <div style={{ fontWeight: 700, marginTop: '0.25rem', color: 'var(--navy-900)' }}>
                      {booking.flight.departure_city} ({booking.flight.departure_airport}) →{' '}
                      {booking.flight.arrival_city} ({booking.flight.arrival_airport})
                    </div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-box__label">Schedule</div>
                    <div className="tabular" style={{ fontSize: '0.86rem', marginTop: '0.25rem' }}>
                      Departs: {formatDateTime(booking.flight.departure_datetime)}
                      <br />
                      Arrives: {formatDateTime(booking.flight.arrival_datetime)}
                    </div>
                  </div>
                  <div className="stat-box stat-box--accent">
                    <div className="stat-box__label">Seats &amp; Total Fare</div>
                    <div
                      className="tabular"
                      style={{ fontWeight: 800, marginTop: '0.25rem', color: 'var(--navy-900)' }}
                    >
                      {booking.selected_seats && booking.selected_seats.length > 0
                        ? `${booking.selected_seats.join(', ')} (${booking.number_of_seats})`
                        : `${booking.number_of_seats} seat(s)`}{' '}
                      • {formatCurrency(booking.total_amount)}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                  {booking.booking_status === 'Pending' && booking.payment_status === 'Pending' && (
                    <Link
                      to={`/bookings/${booking.id}/payment`}
                      state={{ booking }}
                      className="btn btn-accent btn-sm"
                    >
                      Complete Payment
                    </Link>
                  )}

                  <Link
                    to={`/bookings/confirmation/${booking.id}`}
                    state={{ booking }}
                    className="btn btn-secondary btn-sm"
                  >
                    View Details
                  </Link>

                  {(booking.booking_status === 'Confirmed' ||
                    booking.booking_status === 'Pending') &&
                    (confirmCancelId === booking.id ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={cancellingId === booking.id}
                          onClick={() => handleCancelBooking(booking.id)}
                        >
                          {cancellingId === booking.id ? 'Cancelling...' : 'Confirm Cancellation'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={cancellingId === booking.id}
                          onClick={() => setConfirmCancelId(null)}
                        >
                          Keep Booking
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => setConfirmCancelId(booking.id)}
                      >
                        Cancel Booking
                      </button>
                    ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
