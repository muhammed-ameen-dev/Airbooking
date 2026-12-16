import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { searchFlights } from '../../api/flightsApi';
import AirlineLogo from '../../components/AirlineLogo';
import FlightCard from '../../components/FlightCard';
import { formatCurrency } from '../../components/formatters';
import { useAuth } from '../../context/AuthContext';

const TOP_DESTINATIONS = [
  { city: 'New Delhi', airport: 'DEL', image: '/images/dest-delhi.jpg' },
  { city: 'Mumbai', airport: 'BOM', image: '/images/dest-mumbai.jpg' },
  { city: 'Bengaluru', airport: 'BLR', image: '/images/dest-bengaluru.jpg' },
  { city: 'Goa', airport: 'GOI', image: '/images/dest-goa.jpg' },
];

const POPULAR_AIRLINES = [
  { name: 'IndiGo', code: '6E' },
  { name: 'Air India', code: 'AI' },
  { name: 'Vistara', code: 'UK' },
  { name: 'Akasa Air', code: 'QP' },
  { name: 'SpiceJet', code: 'SG' },
  { name: 'AirBooking Airways', code: 'AB' },
];

const CABIN_EXPERIENCES = [
  {
    name: 'Economy Class',
    image: '/images/cabin-economy.jpg',
    summary: 'Thoughtfully contoured seating with generous overhead space and transparent fares across every route.',
  },
  {
    name: 'Premium Economy',
    image: '/images/cabin-premium-economy.jpg',
    summary: 'Wider ergonomic seats, extended legroom, and added cabin comfort for relaxed domestic and regional travel.',
  },
  {
    name: 'Business Class',
    image: '/images/cabin-business.jpg',
    summary: 'Dedicated forward-cabin sanctuary with lie-flat comfort, calm ambiance, and seamless priority service.',
  },
  {
    name: 'First Class',
    image: '/images/cabin-first.jpg',
    summary: 'Signature private suites crafted with refined materials, expansive personal space, and attentive hospitality.',
  },
];

const WHY_CHOOSE_ITEMS = [
  {
    title: 'Interactive Seat Map',
    description: 'Choose your preferred window, aisle, or extra-legroom seat from the live 3-3 aircraft cabin map.',
  },
  {
    title: 'Account Protection',
    description: 'Protected sign-in and personal trip management keep your itineraries and reservations private.',
  },
  {
    title: 'Reliable Flight Updates',
    description: 'View current flight status updates clearly alongside schedules, departures, and arrival gates.',
  },
  {
    title: 'Instant Confirmation',
    description: 'Receive immediate booking references and clear e-ticket summaries right after checkout.',
  },
];

export default function HomePage() {
  const { isAuthenticated, isApproved, isAdmin } = useAuth();
  const navigate = useNavigate();

  const [search, setSearch] = useState({
    departure: '',
    arrival: '',
    travel_date: '',
    min_seats: '1',
  });
  const [liveFlights, setLiveFlights] = useState([]);
  const [loadingFlights, setLoadingFlights] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !isApproved) {
      setLiveFlights([]);
      return;
    }

    let active = true;
    setLoadingFlights(true);
    searchFlights({ available_only: 'true' })
      .then((data) => {
        if (active) setLiveFlights(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setLiveFlights([]);
      })
      .finally(() => {
        if (active) setLoadingFlights(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, isApproved]);

  const navigateToSearch = (queryObj) => {
    const params = new URLSearchParams();
    Object.entries(queryObj).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined) {
        params.set(k, String(v));
      }
    });
    params.set('available_only', 'true');
    const targetSearch = `?${params.toString()}`;

    if (isAuthenticated && isApproved) {
      navigate(`/flights/search${targetSearch}`);
    } else {
      navigate('/login', {
        state: {
          from: { pathname: '/flights/search', search: targetSearch },
          searchNotice: 'Sign in with an approved account to search live flights and reserve seats.',
        },
      });
    }
  };

  const handleSwap = () => {
    setSearch((prev) => ({
      ...prev,
      departure: prev.arrival,
      arrival: prev.departure,
    }));
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    navigateToSearch({
      departure: search.departure.trim(),
      arrival: search.arrival.trim(),
      travel_date: search.travel_date,
      min_seats: search.min_seats,
    });
  };

  const getLowestPriceForAirport = (airportCode) => {
    const matching = liveFlights.filter(
      (f) => f.arrival_airport === airportCode || f.departure_airport === airportCode
    );
    if (matching.length === 0) return null;
    const min = Math.min(...matching.map((f) => Number(f.price)));
    return Number.isNaN(min) ? null : min;
  };

  return (
    <div>
      {/* Hero Section inspired by Reference */}
      <section className="ref-hero">
        <h1 className="ref-hero__title">Smart Flight Finder</h1>
        <p className="ref-hero__subtitle">
          Discover a smarter way to fly — effortless flight search, interactive seat selection, and
          seamless trip management with AirBooking.
        </p>

        <div className="ref-hero__aircraft-wrap">
          <img
            src="/images/hero-plane.jpg"
            alt="AirBooking commercial passenger aircraft"
            className="ref-hero__aircraft"
          />
        </div>

        <div className="ref-search-card">
          <div className="ref-search-card__top">
            <span className="ref-search-tag">One Way Flight Search</span>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              {isAuthenticated ? (
                <>
                  <Link to="/dashboard" className="btn btn-secondary btn-sm">
                    Open Dashboard
                  </Link>
                  <Link to="/my-trips" className="btn btn-secondary btn-sm">
                    My Trips
                  </Link>
                  {isAdmin && (
                    <Link to="/admin/dashboard" className="btn btn-navy btn-sm">
                      Admin Portal
                    </Link>
                  )}
                </>
              ) : (
                <>
                  <Link to="/login" className="btn btn-secondary btn-sm">
                    Sign In
                  </Link>
                  <Link to="/register" className="btn btn-secondary btn-sm">
                    Create Account
                  </Link>
                  <Link to="/admin/login" className="btn btn-navy btn-sm">
                    Admin Login
                  </Link>
                </>
              )}
            </div>
          </div>

          <form onSubmit={handleSearchSubmit} className="hero-search-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="home-dep">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <path d="M2 22h20M13 6l8 5-2 2-7-3-4 4 2 2-1.5 1.5L7 15l-2.5 2.5L3 16l2.5-2.5L3 11l1.5-1.5 2 2 4-4-3-7 2-2 5 8z" />
                </svg>
                Departure Airport / City
              </label>
              <input
                id="home-dep"
                type="text"
                className="form-input"
                placeholder="e.g. DEL or Delhi"
                value={search.departure}
                onChange={(e) => setSearch((prev) => ({ ...prev, departure: e.target.value }))}
              />
            </div>

            <button
              type="button"
              className="swap-btn"
              title="Swap departure and arrival"
              aria-label="Swap departure and arrival"
              onClick={handleSwap}
            >
              ⇄
            </button>

            <div className="form-group">
              <label className="form-label" htmlFor="home-arr">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                Arrival Airport / City
              </label>
              <input
                id="home-arr"
                type="text"
                className="form-input"
                placeholder="e.g. BOM or Mumbai"
                value={search.arrival}
                onChange={(e) => setSearch((prev) => ({ ...prev, arrival: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="home-date">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
                Departure Date
              </label>
              <input
                id="home-date"
                type="date"
                className="form-input"
                value={search.travel_date}
                onChange={(e) => setSearch((prev) => ({ ...prev, travel_date: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="home-seats">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                Passengers
              </label>
              <input
                id="home-seats"
                type="number"
                min="1"
                max="20"
                className="form-input"
                value={search.min_seats}
                onChange={(e) => setSearch((prev) => ({ ...prev, min_seats: e.target.value }))}
              />
            </div>

            <button type="submit" className="btn btn-primary">
              Search Flights
            </button>
          </form>
        </div>
      </section>

      {/* Explore Top Destinations */}
      <section className="section-block">
        <div className="section-heading">
          <h2>Explore Top Destinations</h2>
          <p>Select a destination to search scheduled routes and live seat availability.</p>
        </div>

        <div className="dest-grid">
          {TOP_DESTINATIONS.map((dest) => {
            const realLowest = getLowestPriceForAirport(dest.airport);
            return (
              <button
                key={dest.airport}
                type="button"
                className="dest-card"
                onClick={() => navigateToSearch({ arrival: dest.airport })}
              >
                <img src={dest.image} alt={`${dest.city} (${dest.airport})`} className="dest-card__img" />
                <div className="dest-card__overlay">
                  <div className="dest-card__row">
                    <div>
                      <div className="dest-card__city">{dest.city}</div>
                      <div className="dest-card__code">Airport: {dest.airport}</div>
                    </div>
                    <div className="dest-card__price">
                      {realLowest !== null ? (
                        <>
                          <small>From</small>
                          <span className="tabular">{formatCurrency(realLowest)}</span>
                        </>
                      ) : (
                        <span>Search →</span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Flight Results Preview */}
      <section className="section-block">
        <div className="section-heading">
          <h2>Choose Your Perfect Flight</h2>
          <p>
            {isAuthenticated
              ? 'Scheduled flights currently open for seat reservation.'
              : 'Sign in with an approved traveler account to browse scheduled flights and book seats.'}
          </p>
        </div>

        {isAuthenticated ? (
          loadingFlights ? (
            <div className="card empty-state">Loading available flights...</div>
          ) : liveFlights.length === 0 ? (
            <div className="card empty-state">
              No available flights are currently scheduled. Check back after an administrator adds
              flights.
            </div>
          ) : (
            <div className="flight-list">
              {liveFlights.slice(0, 3).map((flight) => (
                <FlightCard key={flight.id} flight={flight} />
              ))}
              <div style={{ textAlign: 'center', marginTop: '0.5rem' }}>
                <Link to="/flights/search" className="btn btn-secondary">
                  View All Flights & Filters →
                </Link>
              </div>
            </div>
          )
        ) : (
          <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
            <h3 style={{ marginTop: 0, color: 'var(--navy-900)' }}>
              Sign In to Search &amp; Book Flights
            </h3>
            <p className="muted" style={{ maxWidth: '520px', margin: '0 auto 1.25rem' }}>
              Sign in with your approved traveler account to browse flight schedules, choose your
              aircraft seats, and manage upcoming trips.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <Link to="/login" className="btn btn-primary">
                Sign In to Search Flights
              </Link>
              <Link to="/register" className="btn btn-secondary">
                Create Account
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Popular Airlines */}
      <section className="section-block">
        <div className="section-heading">
          <h2>Most Popular Airlines</h2>
          <p>Browse scheduled AirBooking routes by carrier.</p>
        </div>

        <div className="airlines-grid">
          {POPULAR_AIRLINES.map((airline) => (
            <button
              key={airline.name}
              type="button"
              className="airline-pill"
              onClick={() => navigateToSearch({ airline: airline.name })}
            >
              <span className="airline-pill__left">
                <AirlineLogo
                  airlineName={airline.name}
                  airlineCode={airline.code}
                  size="sm"
                />
                <span className="airline-pill__name">{airline.name}</span>
              </span>
              <span className="airline-pill__arrow" aria-hidden="true">
                →
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Choose Your Travel Experience */}
      <section className="section-block" aria-labelledby="cabin-experience-heading">
        <div className="section-heading">
          <h2 id="cabin-experience-heading">Choose Your Travel Experience</h2>
          <p>Explore our cabin classes designed for comfort at every stage of your flight.</p>
        </div>

        <div className="cabin-photo-grid">
          {CABIN_EXPERIENCES.map((cabin) => (
            <article key={cabin.name} className="cabin-photo-card">
              <div className="cabin-photo-card__media">
                <img
                  src={cabin.image}
                  alt={`${cabin.name} aircraft cabin`}
                  className="cabin-photo-card__img"
                />
              </div>
              <div className="cabin-photo-card__body">
                <div>
                  <h3>{cabin.name}</h3>
                  <p>{cabin.summary}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => navigateToSearch({})}
                >
                  Search Flights →
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Why Choose AirBooking */}
      <section className="section-block" aria-labelledby="why-airbooking-heading">
        <div className="section-heading">
          <h2 id="why-airbooking-heading">Why Choose AirBooking</h2>
          <p>Modern airline booking designed for clarity, comfort, and reliability.</p>
        </div>

        <div className="why-grid">
          {WHY_CHOOSE_ITEMS.map((item, idx) => (
            <article key={item.title} className="why-card">
              <span className="why-card__num tabular" aria-hidden="true">
                0{idx + 1}
              </span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
