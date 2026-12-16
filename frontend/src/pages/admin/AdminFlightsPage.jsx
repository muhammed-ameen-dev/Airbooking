import { useCallback, useEffect, useState } from 'react';

import {
  createFlight,
  deleteFlight,
  getAdminFlights,
  updateFlight,
  updateFlightStatus,
} from '../../api/adminApi';
import { extractErrorMessage } from '../../api/client';
import AirlineLogo from '../../components/AirlineLogo';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency, formatDateTime } from '../../components/formatters';

const EMPTY_FORM = {
  airline_name: '',
  flight_number: '',
  departure_airport: '',
  arrival_airport: '',
  departure_city: '',
  arrival_city: '',
  departure_datetime: '',
  arrival_datetime: '',
  price: '',
  total_seats: '',
  available_seats: '',
  flight_status: 'On-time',
};

function toLocalDateTimeInput(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export default function AdminFlightsPage() {
  const [flights, setFlights] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingFlightId, setEditingFlightId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  const loadFlights = useCallback(async (search = '', flightStatus = '') => {
    setLoading(true);
    setErrorMessage('');
    try {
      const data = await getAdminFlights({ search, flight_status: flightStatus });
      setFlights(Array.isArray(data) ? data : []);
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Unable to load flights.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFlights();
  }, [loadFlights]);

  const openCreateForm = () => {
    setEditingFlightId(null);
    setFormData(EMPTY_FORM);
    setShowForm(true);
    setErrorMessage('');
    setSuccessMessage('');
  };

  const openEditForm = (flight) => {
    setEditingFlightId(flight.id);
    setFormData({
      airline_name: flight.airline_name,
      flight_number: flight.flight_number,
      departure_airport: flight.departure_airport,
      arrival_airport: flight.arrival_airport,
      departure_city: flight.departure_city,
      arrival_city: flight.arrival_city,
      departure_datetime: toLocalDateTimeInput(flight.departure_datetime),
      arrival_datetime: toLocalDateTimeInput(flight.arrival_datetime),
      price: String(flight.price),
      total_seats: String(flight.total_seats),
      available_seats: String(flight.available_seats),
      flight_status: flight.flight_status,
    });
    setShowForm(true);
    setErrorMessage('');
    setSuccessMessage('');
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const totalSeats = Number.parseInt(formData.total_seats, 10);
    const availableSeats =
      formData.available_seats === ''
        ? totalSeats
        : Number.parseInt(formData.available_seats, 10);
    const priceNum = Number(formData.price);

    if (
      !formData.airline_name.trim() ||
      !formData.flight_number.trim() ||
      !formData.departure_airport.trim() ||
      !formData.arrival_airport.trim() ||
      !formData.departure_city.trim() ||
      !formData.arrival_city.trim() ||
      !formData.departure_datetime ||
      !formData.arrival_datetime
    ) {
      setErrorMessage('All flight route, airline, and schedule fields are required.');
      return;
    }

    if (new Date(formData.arrival_datetime) <= new Date(formData.departure_datetime)) {
      setErrorMessage('Arrival date/time must be after departure date/time.');
      return;
    }

    if (Number.isNaN(priceNum) || priceNum < 0) {
      setErrorMessage('Ticket price must be zero or greater.');
      return;
    }

    if (Number.isNaN(totalSeats) || totalSeats < 1) {
      setErrorMessage('Total seats must be at least 1.');
      return;
    }

    if (Number.isNaN(availableSeats) || availableSeats < 0 || availableSeats > totalSeats) {
      setErrorMessage('Available seats must be between 0 and total seats.');
      return;
    }

    const payload = {
      airline_name: formData.airline_name.trim(),
      flight_number: formData.flight_number.trim().toUpperCase(),
      departure_airport: formData.departure_airport.trim().toUpperCase(),
      arrival_airport: formData.arrival_airport.trim().toUpperCase(),
      departure_city: formData.departure_city.trim(),
      arrival_city: formData.arrival_city.trim(),
      departure_datetime: new Date(formData.departure_datetime).toISOString(),
      arrival_datetime: new Date(formData.arrival_datetime).toISOString(),
      price: priceNum.toFixed(2),
      total_seats: totalSeats,
      available_seats: availableSeats,
      flight_status: formData.flight_status,
    };

    setSubmitting(true);
    try {
      if (editingFlightId) {
        await updateFlight(editingFlightId, payload);
        setSuccessMessage(`Flight ${payload.flight_number} updated successfully.`);
      } else {
        await createFlight(payload);
        setSuccessMessage(`Flight ${payload.flight_number} created successfully.`);
      }
      setShowForm(false);
      setEditingFlightId(null);
      setFormData(EMPTY_FORM);
      await loadFlights(searchTerm, statusFilter);
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Unable to save flight.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (flight, nextStatus) => {
    if (flight.flight_status === nextStatus) return;
    setErrorMessage('');
    setSuccessMessage('');
    setUpdatingStatusId(flight.id);
    try {
      const response = await updateFlightStatus(flight.id, nextStatus);
      setSuccessMessage(
        response?.message || `Flight ${flight.flight_number} updated to ${nextStatus}.`
      );
      await loadFlights(searchTerm, statusFilter);
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Failed to update flight status.'));
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleDelete = async (flight) => {
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await deleteFlight(flight.id);
      setSuccessMessage(`Flight ${flight.flight_number} deleted.`);
      await loadFlights(searchTerm, statusFilter);
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Unable to delete flight.'));
    }
  };

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    loadFlights(searchTerm.trim(), statusFilter);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Flight Management</h1>
          <p className="page-subtitle">
            Create flights, edit details, monitor seat availability, and update flight status.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateForm}>
          + Create Flight
        </button>
      </div>

      <AlertBanner type="error" message={errorMessage} />
      <AlertBanner type="success" message={successMessage} />

      {showForm && (
        <section className="card" style={{ marginBottom: '1.5rem' }}>
          <div className="page-header" style={{ marginBottom: '1rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--navy-900)' }}>
              {editingFlightId ? 'Edit Flight Details' : 'Create New Flight'}
            </h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="fl-airline">
                Airline Name
              </label>
              <input
                id="fl-airline"
                className="form-input"
                value={formData.airline_name}
                onChange={(e) => setFormData((p) => ({ ...p, airline_name: e.target.value }))}
                placeholder="IndiGo"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="fl-number">
                Flight Number
              </label>
              <input
                id="fl-number"
                className="form-input"
                value={formData.flight_number}
                onChange={(e) => setFormData((p) => ({ ...p, flight_number: e.target.value }))}
                placeholder="6E204"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="fl-dep-airport">
                Departure Airport
              </label>
              <input
                id="fl-dep-airport"
                className="form-input"
                value={formData.departure_airport}
                onChange={(e) => setFormData((p) => ({ ...p, departure_airport: e.target.value }))}
                placeholder="DEL"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="fl-arr-airport">
                Arrival Airport
              </label>
              <input
                id="fl-arr-airport"
                className="form-input"
                value={formData.arrival_airport}
                onChange={(e) => setFormData((p) => ({ ...p, arrival_airport: e.target.value }))}
                placeholder="BOM"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="fl-dep-city">
                Departure City
              </label>
              <input
                id="fl-dep-city"
                className="form-input"
                value={formData.departure_city}
                onChange={(e) => setFormData((p) => ({ ...p, departure_city: e.target.value }))}
                placeholder="New Delhi"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="fl-arr-city">
                Arrival City
              </label>
              <input
                id="fl-arr-city"
                className="form-input"
                value={formData.arrival_city}
                onChange={(e) => setFormData((p) => ({ ...p, arrival_city: e.target.value }))}
                placeholder="Mumbai"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="fl-dep-dt">
                Departure Date & Time
              </label>
              <input
                id="fl-dep-dt"
                type="datetime-local"
                className="form-input"
                value={formData.departure_datetime}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, departure_datetime: e.target.value }))
                }
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="fl-arr-dt">
                Arrival Date & Time
              </label>
              <input
                id="fl-arr-dt"
                type="datetime-local"
                className="form-input"
                value={formData.arrival_datetime}
                onChange={(e) => setFormData((p) => ({ ...p, arrival_datetime: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="fl-price">
                Ticket Price (INR)
              </label>
              <input
                id="fl-price"
                type="number"
                step="0.01"
                min="0"
                className="form-input"
                value={formData.price}
                onChange={(e) => setFormData((p) => ({ ...p, price: e.target.value }))}
                placeholder="4850.00"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="fl-total-seats">
                Total Seats
              </label>
              <input
                id="fl-total-seats"
                type="number"
                min="1"
                className="form-input"
                value={formData.total_seats}
                onChange={(e) => setFormData((p) => ({ ...p, total_seats: e.target.value }))}
                placeholder="120"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="fl-avail-seats">
                Available Seats
              </label>
              <input
                id="fl-avail-seats"
                type="number"
                min="0"
                className="form-input"
                value={formData.available_seats}
                onChange={(e) => setFormData((p) => ({ ...p, available_seats: e.target.value }))}
                placeholder="Defaults to total seats"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="fl-status">
                Flight Status
              </label>
              <select
                id="fl-status"
                className="form-select"
                value={formData.flight_status}
                onChange={(e) => setFormData((p) => ({ ...p, flight_status: e.target.value }))}
              >
                <option value="On-time">On-time</option>
                <option value="Delayed">Delayed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting
                ? 'Saving...'
                : editingFlightId
                  ? 'Save Flight Changes'
                  : 'Create Flight'}
            </button>
          </form>
        </section>
      )}

      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <form onSubmit={handleFilterSubmit} className="form-grid">
          <div className="form-group">
            <label className="form-label" htmlFor="adm-fl-search">
              Search Flights
            </label>
            <input
              id="adm-fl-search"
              className="form-input"
              placeholder="Flight #, airline, airport, or city"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="adm-fl-status">
              Filter by Status
            </label>
            <select
              id="adm-fl-status"
              className="form-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="On-time">On-time</option>
              <option value="Delayed">Delayed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          <div className="inline-actions">
            <button type="submit" className="btn btn-primary">
              Filter
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('');
                loadFlights('', '');
              }}
            >
              Reset
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        {loading ? (
          <LoadingSpinner label="Loading flights..." />
        ) : flights.length === 0 ? (
          <div className="empty-state">No flights found. Create a flight to get started.</div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Flight</th>
                  <th>Route</th>
                  <th>Schedule</th>
                  <th>Price</th>
                  <th>Seats</th>
                  <th>Status</th>
                  <th>Update Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {flights.map((flight) => (
                  <tr key={flight.id}>
                    <td>
                      <div className="inline-airline-meta">
                        <AirlineLogo
                          airlineName={flight.airline_name}
                          flightNumber={flight.flight_number}
                          size="sm"
                        />
                        <div>
                          <strong>{flight.flight_number}</strong>
                          <div className="muted" style={{ fontSize: '0.82rem' }}>
                            {flight.airline_name}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <strong>
                        {flight.departure_airport} → {flight.arrival_airport}
                      </strong>
                      <div className="muted" style={{ fontSize: '0.82rem' }}>
                        {flight.departure_city} to {flight.arrival_city}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.85rem' }}>
                      Dep: {formatDateTime(flight.departure_datetime)}
                      <br />
                      Arr: {formatDateTime(flight.arrival_datetime)}
                    </td>
                    <td>{formatCurrency(flight.price)}</td>
                    <td>
                      <strong>
                        {flight.available_seats} / {flight.total_seats}
                      </strong>
                    </td>
                    <td>
                      <StatusBadge value={flight.flight_status} />
                    </td>
                    <td>
                      <select
                        aria-label={`Update status for ${flight.flight_number}`}
                        className="form-select"
                        style={{ minWidth: '125px', padding: '0.4rem 0.55rem' }}
                        value={flight.flight_status}
                        disabled={updatingStatusId === flight.id}
                        onChange={(e) => handleStatusChange(flight, e.target.value)}
                      >
                        <option value="On-time">On-time</option>
                        <option value="Delayed">Delayed</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </td>
                    <td>
                      <div className="inline-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEditForm(flight)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(flight)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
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
