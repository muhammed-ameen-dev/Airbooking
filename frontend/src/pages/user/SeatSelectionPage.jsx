import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { createBooking } from '../../api/bookingsApi';
import { extractErrorMessage } from '../../api/client';
import { getFlightSeats } from '../../api/flightsApi';
import AirlineLogo from '../../components/AirlineLogo';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency, formatDateTime, formatDuration } from '../../components/formatters';

export default function SeatSelectionPage() {
  const { id, flightId: legacyFlightId } = useParams();
  const resolvedFlightId = id || legacyFlightId;
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialPassengers = Math.max(
    1,
    Math.min(9, Number.parseInt(searchParams.get('passengers') || searchParams.get('seats') || '1', 10) || 1)
  );

  const [flight, setFlight] = useState(null);
  const [layout, setLayout] = useState({ columns_left: ['A', 'B', 'C'], columns_right: ['D', 'E', 'F'] });
  const [seats, setSeats] = useState([]);
  const [passengerCount, setPassengerCount] = useState(initialPassengers);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [selectionHint, setSelectionHint] = useState('');

  const loadSeatMap = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const data = await getFlightSeats(resolvedFlightId);
      setFlight(data.flight);
      setLayout(data.layout || { columns_left: ['A', 'B', 'C'], columns_right: ['D', 'E', 'F'] });
      setSeats(Array.isArray(data.seats) ? data.seats : []);
      setPassengerCount((prev) => {
        const cap = Math.max(1, Math.min(9, data.flight?.available_seats || 1));
        return Math.min(prev, cap);
      });
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Unable to load the aircraft seat map.'));
    } finally {
      setLoading(false);
    }
  }, [resolvedFlightId]);

  useEffect(() => {
    loadSeatMap();
  }, [loadSeatMap]);

  const rows = useMemo(() => {
    const grouped = new Map();
    seats.forEach((seat) => {
      if (!grouped.has(seat.row_number)) {
        grouped.set(seat.row_number, { rowNumber: seat.row_number, byCol: {} });
      }
      grouped.get(seat.row_number).byCol[seat.column_letter] = seat;
    });
    return Array.from(grouped.values()).sort((a, b) => a.rowNumber - b.rowNumber);
  }, [seats]);

  const selectedIdsSet = useMemo(() => new Set(selectedSeats.map((s) => s.id)), [selectedSeats]);

  const isBookable = flight && flight.flight_status !== 'Cancelled' && flight.available_seats > 0;
  const maxSelectablePassengers = flight ? Math.min(9, Math.max(1, flight.available_seats)) : 1;

  const handlePassengerChange = (nextCount) => {
    const clamped = Math.max(1, Math.min(maxSelectablePassengers, nextCount));
    setPassengerCount(clamped);
    setSelectionHint('');
    if (selectedSeats.length > clamped) {
      setSelectedSeats((prev) => prev.slice(0, clamped));
    }
  };

  const handleSeatToggle = (seat) => {
    if (!isBookable || seat.status !== 'Available' || submitting) {
      return;
    }
    setSelectionHint('');
    setErrorMessage('');

    if (selectedIdsSet.has(seat.id)) {
      setSelectedSeats((prev) => prev.filter((item) => item.id !== seat.id));
      return;
    }

    if (selectedSeats.length >= passengerCount) {
      setSelectionHint(
        `You already selected ${passengerCount} seat(s). Deselect a seat or increase passengers to pick another.`
      );
      return;
    }

    setSelectedSeats((prev) =>
      [...prev, seat].sort((a, b) => a.row_number - b.row_number || a.column_letter.localeCompare(b.column_letter))
    );
  };

  const baseFareTotal = flight ? Number(flight.price) * passengerCount : 0;
  const extraLegroomTotal = selectedSeats.reduce((sum, s) => sum + Number(s.extra_price || 0), 0);
  const grandTotal = selectedSeats.reduce((sum, s) => sum + Number(s.total_seat_price || 0), 0);
  const estimatedPreviewTotal =
    selectedSeats.length > 0
      ? baseFareTotal + extraLegroomTotal
      : baseFareTotal;

  const canContinue = Boolean(
    isBookable && selectedSeats.length === passengerCount && !submitting
  );

  const handleContinueToBooking = async () => {
    if (!canContinue || !flight) return;
    setSubmitting(true);
    setErrorMessage('');
    try {
      const response = await createBooking({
        flight: flight.id,
        seat_ids: selectedSeats.map((s) => s.id),
        number_of_seats: passengerCount,
      });
      navigate(`/bookings/${response.booking.id}/payment`, {
        state: {
          booking: response.booking,
          message: response.message,
        },
      });
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(err, 'Unable to reserve selected seats. Refreshing availability...')
      );
      setSelectedSeats([]);
      await loadSeatMap();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading aircraft seat map..." />;
  }

  if (!flight) {
    return (
      <div className="card">
        <AlertBanner type="error" message={errorMessage || 'Flight not found.'} />
        <Link to="/flights/search" className="btn btn-secondary">
          Back to Flight Search
        </Link>
      </div>
    );
  }

  const duration = formatDuration(flight.departure_datetime, flight.arrival_datetime);
  const leftCols = layout.columns_left || ['A', 'B', 'C'];
  const rightCols = layout.columns_right || ['D', 'E', 'F'];

  return (
    <div>
      <div className="checkout-steps" aria-label="Booking progress">
        <span className="checkout-step checkout-step--done">
          <span className="checkout-step__num">✓</span>
          Flight Details
        </span>
        <span className="checkout-step__sep">→</span>
        <span className="checkout-step checkout-step--active">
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

      <section className="hero-card" style={{ padding: '1.5rem 1.75rem' }}>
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
              {flight.departure_city} to {flight.arrival_city} •{' '}
              {formatDateTime(flight.departure_datetime)}
              {duration ? ` • ${duration}` : ''}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <StatusBadge value={flight.flight_status} />
            <Link
              to={`/flights/${flight.id}?passengers=${passengerCount}`}
              className="btn btn-outline btn-sm"
            >
              Back to Flight Details
            </Link>
          </div>
        </div>
      </section>

      <AlertBanner type="error" message={errorMessage} />
      <AlertBanner type="warning" message={selectionHint} />

      {!isBookable && (
        <AlertBanner
          type="error"
          message={
            flight.flight_status === 'Cancelled'
              ? 'This flight is cancelled. Seats cannot be reserved.'
              : 'All seats on this flight are currently occupied or reserved.'
          }
        />
      )}

      <div className="seat-layout-grid">
        <section className="seat-cabin-card">
          <div className="seat-legend" aria-label="Seat status legend">
            <span className="seat-legend__item">
              <span className="seat-legend__swatch seat-legend__swatch--available" />
              Available
            </span>
            <span className="seat-legend__item">
              <span className="seat-legend__swatch seat-legend__swatch--selected" />
              Selected
            </span>
            <span className="seat-legend__item">
              <span className="seat-legend__swatch seat-legend__swatch--occupied" />
              Occupied
            </span>
            <span className="seat-legend__item">
              <span className="seat-legend__swatch seat-legend__swatch--extra" />
              Extra Legroom (+{formatCurrency(500)})
            </span>
          </div>

          <div className="cabin-fuselage">
            <div className="cabin-nose" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
              </svg>
              <span>FRONT OF AIRCRAFT</span>
            </div>

            <div className="cabin-col-headers" aria-hidden="true">
              <div className="cabin-group">
                {leftCols.map((col) => (
                  <span key={col} className="cabin-col-label">
                    {col}
                  </span>
                ))}
              </div>
              <span className="cabin-aisle-label">ROW</span>
              <div className="cabin-group">
                {rightCols.map((col) => (
                  <span key={col} className="cabin-col-label">
                    {col}
                  </span>
                ))}
              </div>
            </div>

            <div className="cabin-rows" role="group" aria-label="3-3 aircraft cabin seat map">
              {rows.map((row) => {
                const isExtraRow = Object.values(row.byCol).some(
                  (s) => s?.seat_class === 'Extra Legroom'
                );

                const renderSeatButton = (col) => {
                  const seat = row.byCol[col];
                  if (!seat) {
                    return <span key={col} className="seat-btn-spacer" aria-hidden="true" />;
                  }
                  const isSelected = selectedIdsSet.has(seat.id);
                  const isAvailable = seat.status === 'Available';
                  const isExtra = seat.seat_class === 'Extra Legroom';

                  let stateClass = 'seat-btn--occupied';
                  if (isSelected) {
                    stateClass = 'seat-btn--selected';
                  } else if (isAvailable) {
                    stateClass = isExtra ? 'seat-btn--extra' : 'seat-btn--available';
                  }

                  return (
                    <button
                      key={seat.id}
                      type="button"
                      className={`seat-btn ${stateClass}`}
                      disabled={!isBookable || !isAvailable || submitting}
                      onClick={() => handleSeatToggle(seat)}
                      aria-pressed={isSelected}
                      aria-label={`Seat ${seat.seat_number}, ${seat.seat_class}, ${formatCurrency(
                        seat.total_seat_price
                      )}, ${isSelected ? 'Selected' : seat.status}`}
                      title={
                        isAvailable
                          ? `${seat.seat_number} • ${seat.seat_class} • ${formatCurrency(
                              seat.total_seat_price
                            )}`
                          : `${seat.seat_number} • ${seat.status}`
                      }
                    >
                      <span className="seat-btn__code">{seat.seat_number}</span>
                      {isExtra && isAvailable && !isSelected && (
                        <span className="seat-btn__tag">+500</span>
                      )}
                    </button>
                  );
                };

                return (
                  <div key={row.rowNumber} className="cabin-row-wrap">
                    {isExtraRow && (
                      <div className="cabin-row-banner">
                        Row {row.rowNumber} • Extra Legroom (+{formatCurrency(500)}/seat)
                      </div>
                    )}
                    <div className="cabin-row">
                      <div className="cabin-group">{leftCols.map(renderSeatButton)}</div>
                      <span className="cabin-aisle-num tabular">{row.rowNumber}</span>
                      <div className="cabin-group">{rightCols.map(renderSeatButton)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <aside className="seat-summary-card card">
          <h2 className="card__title">Seat Selection Summary</h2>

          <div className="summary-row">
            <span className="muted">Airline</span>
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
              {flight.departure_airport} → {flight.arrival_airport}
            </span>
          </div>
          <div className="summary-row">
            <span className="muted">Departure</span>
            <span className="tabular">{formatDateTime(flight.departure_datetime)}</span>
          </div>
          <div className="summary-row">
            <span className="muted">Flight Status</span>
            <StatusBadge value={flight.flight_status} />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="seat-passenger-count">
              Passengers (Required Seats)
            </label>
            <div className="seat-stepper">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-label="Decrease passengers"
                disabled={!isBookable || passengerCount <= 1 || submitting}
                onClick={() => handlePassengerChange(passengerCount - 1)}
              >
                −
              </button>
              <input
                id="seat-passenger-count"
                type="number"
                min="1"
                max={maxSelectablePassengers}
                className="form-input"
                value={passengerCount}
                onChange={(e) =>
                  handlePassengerChange(Number.parseInt(e.target.value, 10) || 1)
                }
                disabled={!isBookable || submitting}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-label="Increase passengers"
                disabled={!isBookable || passengerCount >= maxSelectablePassengers || submitting}
                onClick={() => handlePassengerChange(passengerCount + 1)}
              >
                +
              </button>
            </div>
            <span className="muted" style={{ fontSize: '0.8rem' }}>
              Available seats on flight: {flight.available_seats} / {flight.total_seats}
            </span>
          </div>

          <div className="summary-row">
            <span className="muted">Selected Seats</span>
            <strong>
              {selectedSeats.length} / {passengerCount}
            </strong>
          </div>

          <div className="seat-chips-box">
            {selectedSeats.length === 0 ? (
              <span className="muted" style={{ fontSize: '0.86rem' }}>
                Select {passengerCount} available seat(s) from the cabin map.
              </span>
            ) : (
              selectedSeats.map((seat) => (
                <button
                  key={seat.id}
                  type="button"
                  className="seat-chip"
                  onClick={() => handleSeatToggle(seat)}
                  title="Click to remove seat"
                >
                  <span>{seat.seat_number}</span>
                  {Number(seat.extra_price) > 0 && (
                    <span className="seat-chip__extra">+{formatCurrency(seat.extra_price)}</span>
                  )}
                  <span aria-hidden="true">×</span>
                </button>
              ))
            )}
          </div>

          <div className="summary-row">
            <span className="muted">Price per Passenger</span>
            <span className="tabular">{formatCurrency(flight.price)}</span>
          </div>
          <div className="summary-row">
            <span className="muted">
              Base Fare ({passengerCount} × {formatCurrency(flight.price)})
            </span>
            <span className="tabular">{formatCurrency(baseFareTotal)}</span>
          </div>
          <div className="summary-row">
            <span className="muted">Extra Legroom Charges</span>
            <span className="tabular">{formatCurrency(extraLegroomTotal)}</span>
          </div>
          <div className="summary-row">
            <span className="summary-total">Total Amount</span>
            <span className="summary-total tabular">
              {formatCurrency(
                selectedSeats.length === passengerCount ? grandTotal : estimatedPreviewTotal
              )}
            </span>
          </div>

          <p className="muted" style={{ fontSize: '0.8rem', marginTop: '0.5rem', marginBottom: 0 }}>
            Selected seats are held temporarily for 10 minutes during checkout.
          </p>

          <button
            type="button"
            className="btn btn-accent btn-full"
            style={{ marginTop: '0.85rem' }}
            disabled={!canContinue}
            onClick={handleContinueToBooking}
          >
            {submitting
              ? 'Reserving Selected Seats...'
              : canContinue
                ? 'Continue to Booking'
                : `Select ${passengerCount - selectedSeats.length} More Seat(s)`}
          </button>
        </aside>
      </div>
    </div>
  );
}
