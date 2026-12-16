import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { getMyBookings } from '../../api/bookingsApi';
import { extractErrorMessage } from '../../api/client';
import { searchFlights } from '../../api/flightsApi';
import AlertBanner from '../../components/AlertBanner';
import FlightCard from '../../components/FlightCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency, formatDateTime } from '../../components/formatters';
import { useAuth } from '../../context/AuthContext';

export default function UserDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [quickSearch, setQuickSearch] = useState({
    departure: '',
    arrival: '',
    travel_date: '',
    min_seats: '1',
  });
  const [flights, setFlights] = useState([]);
  const [allBookings, setAllBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;

    async function loadDashboardData() {
      setLoading(true);
      setErrorMessage('');
      try {
        const [flightList, bookingList] = await Promise.all([
          searchFlights({ available_only: 'true' }),
          getMyBookings(),
        ]);
        if (!active) return;
        setFlights(Array.isArray(flightList) ? flightList.slice(0, 5) : []);
        setAllBookings(Array.isArray(bookingList) ? bookingList : []);
      } catch (err) {
        if (!active) return;
        setErrorMessage(extractErrorMessage(err, 'Unable to load dashboard information.'));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboardData();
    return () => {
      active = false;
    };
  }, []);

  const handleSwap = () => {
    setQuickSearch((prev) => ({
      ...prev,
      departure: prev.arrival,
      arrival: prev.departure,
    }));
  };

  const handleQuickSearchSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (quickSearch.departure.trim()) {
      params.set('departure', quickSearch.departure.trim());
    }
    if (quickSearch.arrival.trim()) {
      params.set('arrival', quickSearch.arrival.trim());
    }
    if (quickSearch.travel_date) {
      params.set('travel_date', quickSearch.travel_date);
    }
    if (quickSearch.min_seats) {
      params.set('min_seats', quickSearch.min_seats);
    }
    params.set('available_only', 'true');
    navigate(`/flights/search?${params.toString()}`);
  };

  const confirmedCount = allBookings.filter((b) => b.booking_status === 'Confirmed').length;
  const recentBookings = allBookings.slice(0, 3);

  return (
    <div>
      <section className="hero-card" style={{ padding: '2rem' }}>
        <span className="hero-eyebrow" style={{ marginBottom: '0.75rem' }}>
          Traveler Dashboard
        </span>
        <h1>Welcome back, {user?.full_name || user?.username}</h1>
        <p>
          Search open flights, inspect availability, and manage your reservations in one place.
        </p>

        <div className="ref-search-card" style={{ marginTop: '1.35rem' }}>
          <form onSubmit={handleQuickSearchSubmit} className="hero-search-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="dash-dep">
                From (Airport / City)
              </label>
              <input
                id="dash-dep"
                type="text"
                className="form-input"
                placeholder="e.g. DEL or Delhi"
                value={quickSearch.departure}
                onChange={(e) =>
                  setQuickSearch((prev) => ({ ...prev, departure: e.target.value }))
                }
              />
            </div>

            <button
              type="button"
              className="swap-btn"
              title="Swap airports"
              aria-label="Swap departure and arrival"
              onClick={handleSwap}
            >
              ⇄
            </button>

            <div className="form-group">
              <label className="form-label" htmlFor="dash-arr">
                To (Airport / City)
              </label>
              <input
                id="dash-arr"
                type="text"
                className="form-input"
                placeholder="e.g. BOM or Mumbai"
                value={quickSearch.arrival}
                onChange={(e) =>
                  setQuickSearch((prev) => ({ ...prev, arrival: e.target.value }))
                }
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="dash-date">
                Travel Date
              </label>
              <input
                id="dash-date"
                type="date"
                className="form-input"
                value={quickSearch.travel_date}
                onChange={(e) =>
                  setQuickSearch((prev) => ({ ...prev, travel_date: e.target.value }))
                }
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="dash-seats">
                Seats
              </label>
              <input
                id="dash-seats"
                type="number"
                min="1"
                max="20"
                className="form-input"
                value={quickSearch.min_seats}
                onChange={(e) =>
                  setQuickSearch((prev) => ({ ...prev, min_seats: e.target.value }))
                }
              />
            </div>

            <button type="submit" className="btn btn-primary">
              Search Flights
            </button>
          </form>
        </div>
      </section>

      <AlertBanner type="error" message={errorMessage} />

      <section className="grid-3" style={{ marginBottom: '1.5rem' }}>
        <div className="stat-box">
          <div className="stat-box__label">Account Status</div>
          <div style={{ marginTop: '0.45rem' }}>
            <StatusBadge value={user?.approval_status || 'Approved'} />
          </div>
        </div>
        <div className="stat-box stat-box--accent">
          <div className="stat-box__label">Confirmed Trips</div>
          <div className="stat-box__value">{loading ? '—' : confirmedCount}</div>
        </div>
        <div className="stat-box stat-box--success">
          <div className="stat-box__label">Available Routes Listed</div>
          <div className="stat-box__value">{loading ? '—' : flights.length}</div>
        </div>
      </section>

      <div className="grid-2" style={{ marginBottom: '1.75rem' }}>
        <section className="card">
          <h2 className="card__title">Account Information</h2>
          <div className="summary-row">
            <span className="muted">Full Name</span>
            <strong>{user?.full_name || user?.username}</strong>
          </div>
          <div className="summary-row">
            <span className="muted">Username</span>
            <span>@{user?.username}</span>
          </div>
          <div className="summary-row">
            <span className="muted">Email</span>
            <span>{user?.email}</span>
          </div>
          <div className="summary-row">
            <span className="muted">Member Since</span>
            <span className="tabular">{formatDateTime(user?.date_joined)}</span>
          </div>
        </section>

        <section className="card">
          <div className="page-header" style={{ marginBottom: '0.75rem' }}>
            <h2 className="card__title" style={{ margin: 0 }}>
              Recent My Trips
            </h2>
            <Link to="/my-trips" className="btn btn-secondary btn-sm">
              View All Trips
            </Link>
          </div>
          {loading ? (
            <p className="muted">Loading recent bookings...</p>
          ) : recentBookings.length === 0 ? (
            <p className="muted" style={{ marginBottom: 0 }}>
              You have not booked any flights yet. Select an available flight below to reserve your
              first trip.
            </p>
          ) : (
            <div>
              {recentBookings.map((booking) => (
                <div className="summary-row" key={booking.id}>
                  <div>
                    <strong className="tabular">{booking.booking_reference}</strong>{' '}
                    <span className="muted">
                      ({booking.flight.departure_airport} → {booking.flight.arrival_airport})
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <strong className="tabular">{formatCurrency(booking.total_amount)}</strong>
                    <StatusBadge value={booking.booking_status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section>
        <div className="page-header" style={{ marginBottom: '1rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.3rem', color: 'var(--navy-900)' }}>
              Upcoming Available Flights
            </h2>
            <p className="page-subtitle">Flights currently open for seat reservation.</p>
          </div>
          <Link to="/flights/search" className="btn btn-secondary">
            Advanced Search
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading available flights..." />
        ) : flights.length === 0 ? (
          <div className="card empty-state">No available flights found right now.</div>
        ) : (
          <div className="flight-list">
            {flights.map((flight) => (
              <FlightCard key={flight.id} flight={flight} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
