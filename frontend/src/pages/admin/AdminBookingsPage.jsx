import { useCallback, useEffect, useState } from 'react';

import { getAdminBookings, getDashboardStats } from '../../api/adminApi';
import { extractErrorMessage } from '../../api/client';
import AirlineLogo from '../../components/AirlineLogo';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency, formatDateTime } from '../../components/formatters';

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [stats, setStats] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    booking_status: '',
    payment_status: '',
  });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadBookingsAndStats = useCallback(async (queryFilters) => {
    setLoading(true);
    setErrorMessage('');
    try {
      const [bookingList, dashboardStats] = await Promise.all([
        getAdminBookings({
          search: queryFilters.search.trim(),
          booking_status: queryFilters.booking_status,
          payment_status: queryFilters.payment_status,
        }),
        getDashboardStats(),
      ]);
      setBookings(Array.isArray(bookingList) ? bookingList : []);
      setStats(dashboardStats);
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Failed to load booking records.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookingsAndStats(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    loadBookingsAndStats(filters);
  };

  const handleReset = () => {
    const clean = { search: '', booking_status: '', payment_status: '' };
    setFilters(clean);
    loadBookingsAndStats(clean);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Booking Records & Statistics</h1>
          <p className="page-subtitle">
            Monitor passenger bookings, simulated payment statuses, and platform booking metrics.
          </p>
        </div>
      </div>

      <AlertBanner type="error" message={errorMessage} />

      {stats && (
        <section className="grid-3" style={{ marginBottom: '1.5rem' }}>
          <div className="stat-box">
            <div className="stat-box__label">Total Bookings</div>
            <div className="stat-box__value">{stats.total_bookings}</div>
          </div>
          <div className="stat-box stat-box--accent">
            <div className="stat-box__label">Confirmed / Cancelled</div>
            <div className="stat-box__value">
              {stats.confirmed_bookings} / {stats.cancelled_bookings}
            </div>
          </div>
          <div className="stat-box stat-box--success">
            <div className="stat-box__label">Confirmed Revenue (Simulated)</div>
            <div className="stat-box__value">{formatCurrency(stats.total_revenue)}</div>
          </div>
        </section>
      )}

      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <form onSubmit={handleFilterSubmit} className="form-grid">
          <div className="form-group">
            <label className="form-label" htmlFor="bk-search">
              Search Bookings
            </label>
            <input
              id="bk-search"
              className="form-input"
              placeholder="Reference, username, email, or flight #"
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="bk-status">
              Booking Status
            </label>
            <select
              id="bk-status"
              className="form-select"
              value={filters.booking_status}
              onChange={(e) => setFilters((p) => ({ ...p, booking_status: e.target.value }))}
            >
              <option value="">All Booking Statuses</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="bk-payment">
              Payment Status
            </label>
            <select
              id="bk-payment"
              className="form-select"
              value={filters.payment_status}
              onChange={(e) => setFilters((p) => ({ ...p, payment_status: e.target.value }))}
            >
              <option value="">All Payment Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Failed">Failed</option>
            </select>
          </div>

          <div className="inline-actions">
            <button type="submit" className="btn btn-primary">
              Apply Filters
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleReset}>
              Reset
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        {loading ? (
          <LoadingSpinner label="Loading booking records..." />
        ) : bookings.length === 0 ? (
          <div className="empty-state">No booking records match the selected criteria.</div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Passenger</th>
                  <th>Flight</th>
                  <th>Seats</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Booking</th>
                  <th>Flight Status</th>
                  <th>Booked At</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr key={booking.id}>
                    <td>
                      <strong>{booking.booking_reference}</strong>
                    </td>
                    <td>
                      <strong>{booking.passenger_name || booking.username}</strong>
                      <div className="muted" style={{ fontSize: '0.82rem' }}>
                        @{booking.username} • {booking.user_email}
                      </div>
                    </td>
                    <td>
                      <div className="inline-airline-meta">
                        <AirlineLogo
                          airlineName={booking.flight.airline_name}
                          flightNumber={booking.flight.flight_number}
                          size="sm"
                        />
                        <div>
                          <strong>
                            {booking.flight.airline_name} · {booking.flight.flight_number}
                          </strong>
                          <div className="muted" style={{ fontSize: '0.82rem' }}>
                            {booking.flight.departure_airport} → {booking.flight.arrival_airport}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      {booking.selected_seats && booking.selected_seats.length > 0 ? (
                        <>
                          <strong>{booking.selected_seats.join(', ')}</strong>
                          <div className="muted" style={{ fontSize: '0.78rem' }}>
                            {booking.number_of_seats} passenger(s)
                          </div>
                        </>
                      ) : (
                        booking.number_of_seats
                      )}
                    </td>
                    <td>
                      <strong>{formatCurrency(booking.total_amount)}</strong>
                    </td>
                    <td>
                      <StatusBadge value={booking.payment_status} />
                    </td>
                    <td>
                      <StatusBadge value={booking.booking_status} />
                    </td>
                    <td>
                      <StatusBadge value={booking.flight.flight_status} />
                    </td>
                    <td style={{ fontSize: '0.84rem' }}>{formatDateTime(booking.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
