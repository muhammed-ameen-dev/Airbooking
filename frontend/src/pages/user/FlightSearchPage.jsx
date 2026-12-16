import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { extractErrorMessage } from '../../api/client';
import { searchFlights } from '../../api/flightsApi';
import AlertBanner from '../../components/AlertBanner';
import FlightCard from '../../components/FlightCard';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function FlightSearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState({
    departure: searchParams.get('departure') || searchParams.get('departure_airport') || '',
    arrival: searchParams.get('arrival') || searchParams.get('arrival_airport') || '',
    travel_date: searchParams.get('travel_date') || '',
    min_seats: searchParams.get('min_seats') || '',
    airline: searchParams.get('airline') || '',
    flight_status: searchParams.get('flight_status') || '',
    available_only: searchParams.get('available_only') !== 'false',
    max_price: searchParams.get('max_price') || '',
    departure_window: searchParams.get('departure_window') || '',
  });
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'departure_asc');

  const [flights, setFlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const runSearch = useCallback(async (queryFilters) => {
    setLoading(true);
    setErrorMessage('');
    try {
      const results = await searchFlights({
        departure: queryFilters.departure.trim(),
        arrival: queryFilters.arrival.trim(),
        travel_date: queryFilters.travel_date,
        min_seats: queryFilters.min_seats,
        airline: queryFilters.airline.trim(),
        flight_status: queryFilters.flight_status,
        available_only: queryFilters.available_only ? 'true' : '',
      });
      setFlights(Array.isArray(results) ? results : []);
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Failed to search flights.'));
      setFlights([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runSearch(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextParams = new URLSearchParams();
    if (filters.departure.trim()) nextParams.set('departure', filters.departure.trim());
    if (filters.arrival.trim()) nextParams.set('arrival', filters.arrival.trim());
    if (filters.travel_date) nextParams.set('travel_date', filters.travel_date);
    if (filters.min_seats) nextParams.set('min_seats', filters.min_seats);
    if (filters.airline.trim()) nextParams.set('airline', filters.airline.trim());
    if (filters.flight_status) nextParams.set('flight_status', filters.flight_status);
    nextParams.set('available_only', String(filters.available_only));
    setSearchParams(nextParams);
    runSearch(filters);
  };

  const handleReset = () => {
    const resetFilters = {
      departure: '',
      arrival: '',
      travel_date: '',
      min_seats: '',
      airline: '',
      flight_status: '',
      available_only: true,
      max_price: '',
      departure_window: '',
    };
    setFilters(resetFilters);
    setSortBy('departure_asc');
    setSearchParams({});
    runSearch(resetFilters);
  };

  const displayedFlights = useMemo(() => {
    const maxPriceVal = filters.max_price !== '' ? Number(filters.max_price) : null;
    const filtered = flights.filter((flight) => {
      if (maxPriceVal !== null && !Number.isNaN(maxPriceVal) && Number(flight.price) > maxPriceVal) {
        return false;
      }
      if (filters.departure_window) {
        const hour = new Date(flight.departure_datetime).getHours();
        if (filters.departure_window === 'morning' && (hour < 5 || hour >= 12)) return false;
        if (filters.departure_window === 'afternoon' && (hour < 12 || hour >= 18)) return false;
        if (filters.departure_window === 'evening' && hour >= 5 && hour < 18) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'price_asc') return Number(a.price) - Number(b.price);
      if (sortBy === 'price_desc') return Number(b.price) - Number(a.price);
      if (sortBy === 'departure_desc') {
        return new Date(b.departure_datetime).getTime() - new Date(a.departure_datetime).getTime();
      }
      return new Date(a.departure_datetime).getTime() - new Date(b.departure_datetime).getTime();
    });
  }, [flights, filters.max_price, filters.departure_window, sortBy]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Search Flights</h1>
          <p className="page-subtitle">
            Filter scheduled flights by airport or city, departure date, airline, and available seats.
          </p>
        </div>
      </div>

      <div className="search-layout">
        <aside className="filter-sidebar">
          <div className="filter-sidebar__head">
            <strong style={{ fontSize: '1.05rem', color: 'var(--navy-900)' }}>Filters</strong>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleReset} disabled={loading}>
              Reset
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="search-dep">
                Departure Airport / City
              </label>
              <input
                id="search-dep"
                type="text"
                className="form-input"
                placeholder="e.g. DEL or Delhi"
                value={filters.departure}
                onChange={(e) => setFilters((p) => ({ ...p, departure: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="search-arr">
                Arrival Airport / City
              </label>
              <input
                id="search-arr"
                type="text"
                className="form-input"
                placeholder="e.g. BOM or Mumbai"
                value={filters.arrival}
                onChange={(e) => setFilters((p) => ({ ...p, arrival: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="search-date">
                Travel Date
              </label>
              <input
                id="search-date"
                type="date"
                className="form-input"
                value={filters.travel_date}
                onChange={(e) => setFilters((p) => ({ ...p, travel_date: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="search-seats">
                Minimum Seats
              </label>
              <input
                id="search-seats"
                type="number"
                min="1"
                className="form-input"
                placeholder="1"
                value={filters.min_seats}
                onChange={(e) => setFilters((p) => ({ ...p, min_seats: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="search-airline">
                Airline
              </label>
              <input
                id="search-airline"
                type="text"
                className="form-input"
                placeholder="e.g. IndiGo, Air India"
                value={filters.airline}
                onChange={(e) => setFilters((p) => ({ ...p, airline: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="search-max-price">
                Maximum Fare (₹)
              </label>
              <input
                id="search-max-price"
                type="number"
                min="0"
                step="100"
                className="form-input"
                placeholder="e.g. 5500"
                value={filters.max_price}
                onChange={(e) => setFilters((p) => ({ ...p, max_price: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="search-dep-window">
                Departure Time Window
              </label>
              <select
                id="search-dep-window"
                className="form-select"
                value={filters.departure_window}
                onChange={(e) => setFilters((p) => ({ ...p, departure_window: e.target.value }))}
              >
                <option value="">Any Time</option>
                <option value="morning">Morning (05:00 – 11:59)</option>
                <option value="afternoon">Afternoon (12:00 – 17:59)</option>
                <option value="evening">Evening / Night (18:00 – 04:59)</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="search-status">
                Flight Status
              </label>
              <select
                id="search-status"
                className="form-select"
                value={filters.flight_status}
                onChange={(e) => setFilters((p) => ({ ...p, flight_status: e.target.value }))}
              >
                <option value="">All Statuses</option>
                <option value="On-time">On-time</option>
                <option value="Delayed">Delayed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            <label className="checkbox-row" style={{ marginBottom: '1rem' }}>
              <input
                type="checkbox"
                checked={filters.available_only}
                onChange={(e) => setFilters((p) => ({ ...p, available_only: e.target.checked }))}
              />
              Available flights only
            </label>

            <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
              {loading ? 'Searching...' : 'Apply Filters'}
            </button>
          </form>
        </aside>

        <div>
          <AlertBanner type="error" message={errorMessage} />

          {loading ? (
            <LoadingSpinner label="Searching flights..." />
          ) : displayedFlights.length === 0 ? (
            <div className="card empty-state">
              <p style={{ marginTop: 0 }}>No flights matched your selected filters.</p>
              <button type="button" className="btn btn-secondary" onClick={handleReset}>
                Show All Available Flights
              </button>
            </div>
          ) : (
            <div>
              <div className="search-results-bar">
                <span className="muted" style={{ fontWeight: 600 }}>
                  Showing {displayedFlights.length} matching flight
                  {displayedFlights.length === 1 ? '' : 's'}
                </span>
                <div className="search-sort-control">
                  <label className="form-label" htmlFor="search-sort-by" style={{ margin: 0 }}>
                    Sort by
                  </label>
                  <select
                    id="search-sort-by"
                    className="form-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="departure_asc">Departure Time (Earliest)</option>
                    <option value="departure_desc">Departure Time (Latest)</option>
                    <option value="price_asc">Price (Low to High)</option>
                    <option value="price_desc">Price (High to Low)</option>
                  </select>
                </div>
              </div>
              <div className="flight-list">
                {displayedFlights.map((flight) => (
                  <FlightCard
                    key={flight.id}
                    flight={flight}
                    passengerCount={filters.min_seats || 1}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
