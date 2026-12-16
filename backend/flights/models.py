"""
Flight and FlightSeat models and seat-inventory allocation helpers for AirBooking.
"""

from decimal import Decimal
import math

from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models, transaction
from django.db.models import F, Q

SEAT_COLUMNS = ('A', 'B', 'C', 'D', 'E', 'F')
EXTRA_LEGROOM_SURCHARGE = Decimal('500.00')


def _extra_legroom_rows(total_seats: int) -> set[int]:
    """Return 1-indexed cabin rows designated as Extra Legroom for a flight capacity."""
    total_rows = math.ceil(total_seats / len(SEAT_COLUMNS))
    rows = set()
    if total_seats >= 18:
        rows.add(1)
    if total_rows >= 14:
        rows.add(12)
    return rows


class Flight(models.Model):
    """Represents a scheduled commercial flight available for booking."""

    class FlightStatus(models.TextChoices):
        ON_TIME = 'On-time', 'On-time'
        DELAYED = 'Delayed', 'Delayed'
        CANCELLED = 'Cancelled', 'Cancelled'

    airline_name = models.CharField(max_length=120)
    flight_number = models.CharField(max_length=20, db_index=True)
    departure_airport = models.CharField(max_length=100, db_index=True)
    arrival_airport = models.CharField(max_length=100, db_index=True)
    departure_city = models.CharField(max_length=100, db_index=True)
    arrival_city = models.CharField(max_length=100, db_index=True)
    departure_datetime = models.DateTimeField(db_index=True)
    arrival_datetime = models.DateTimeField()
    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    total_seats = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    available_seats = models.PositiveIntegerField(validators=[MinValueValidator(0)])
    flight_status = models.CharField(
        max_length=20,
        choices=FlightStatus.choices,
        default=FlightStatus.ON_TIME,
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['departure_datetime']
        constraints = [
            models.UniqueConstraint(
                fields=['flight_number', 'departure_datetime'],
                name='unique_flight_number_departure',
            ),
            models.CheckConstraint(
                condition=Q(price__gte=Decimal('0.00')),
                name='flight_price_non_negative',
            ),
            models.CheckConstraint(
                condition=Q(total_seats__gte=1),
                name='flight_total_seats_positive',
            ),
            models.CheckConstraint(
                condition=Q(available_seats__gte=0) & Q(available_seats__lte=F('total_seats')),
                name='flight_available_seats_within_total',
            ),
            models.CheckConstraint(
                condition=Q(arrival_datetime__gt=F('departure_datetime')),
                name='flight_arrival_after_departure',
            ),
        ]

    def clean(self):
        super().clean()
        errors = {}

        if self.flight_number:
            self.flight_number = self.flight_number.strip().upper()
        if self.departure_airport:
            self.departure_airport = self.departure_airport.strip().upper()
        if self.arrival_airport:
            self.arrival_airport = self.arrival_airport.strip().upper()

        if self.price is not None and self.price < Decimal('0.00'):
            errors['price'] = 'Ticket price cannot be negative.'

        if self.total_seats is not None and self.total_seats < 1:
            errors['total_seats'] = 'Total seats must be at least 1.'

        if self.available_seats is not None:
            if self.available_seats < 0:
                errors['available_seats'] = 'Available seats cannot be negative.'
            elif self.total_seats is not None and self.available_seats > self.total_seats:
                errors['available_seats'] = 'Available seats cannot exceed total seats.'

        if self.departure_datetime and self.arrival_datetime:
            if self.arrival_datetime <= self.departure_datetime:
                errors['arrival_datetime'] = 'Arrival datetime must be after departure datetime.'

        if self.departure_airport and self.arrival_airport:
            if self.departure_airport == self.arrival_airport:
                errors['arrival_airport'] = 'Arrival airport must differ from departure airport.'

        if errors:
            raise ValidationError(errors)

    @property
    def is_bookable(self) -> bool:
        return (
            self.flight_status != self.FlightStatus.CANCELLED
            and self.available_seats > 0
        )

    def sync_available_seats(self) -> int:
        """Recalculate available_seats from individual FlightSeat inventory when initialized."""
        if not self.seats.exists():
            return self.available_seats
        open_count = self.seats.filter(status=FlightSeat.SeatStatus.AVAILABLE).count()
        if self.available_seats != open_count:
            self.available_seats = open_count
            self.save(update_fields=['available_seats', 'updated_at'])
        return open_count

    def __str__(self) -> str:
        return (
            f'{self.flight_number} ({self.departure_airport} -> {self.arrival_airport}, '
            f'{self.departure_datetime:%Y-%m-%d %H:%M})'
        )


class FlightSeat(models.Model):
    """Represents an individual aircraft seat belonging to a single Flight."""

    class SeatStatus(models.TextChoices):
        AVAILABLE = 'Available', 'Available'
        RESERVED = 'Reserved', 'Reserved'
        OCCUPIED = 'Occupied', 'Occupied'

    class SeatClass(models.TextChoices):
        STANDARD = 'Standard', 'Standard'
        EXTRA_LEGROOM = 'Extra Legroom', 'Extra Legroom'

    flight = models.ForeignKey(
        Flight,
        on_delete=models.CASCADE,
        related_name='seats',
    )
    seat_number = models.CharField(max_length=10)
    row_number = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    column_letter = models.CharField(max_length=2)
    seat_class = models.CharField(
        max_length=20,
        choices=SeatClass.choices,
        default=SeatClass.STANDARD,
    )
    extra_price = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    status = models.CharField(
        max_length=20,
        choices=SeatStatus.choices,
        default=SeatStatus.AVAILABLE,
        db_index=True,
    )
    booking = models.ForeignKey(
        'bookings.Booking',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='allocated_seats',
    )
    reserved_until = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        ordering = ['row_number', 'column_letter']
        constraints = [
            models.UniqueConstraint(
                fields=['flight', 'seat_number'],
                name='unique_flight_seat_number',
            ),
            models.UniqueConstraint(
                fields=['flight', 'row_number', 'column_letter'],
                name='unique_flight_row_col',
            ),
            models.CheckConstraint(
                condition=Q(extra_price__gte=Decimal('0.00')),
                name='flight_seat_extra_price_non_negative',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.flight.flight_number} Seat {self.seat_number} ({self.status})'


def ensure_flight_seats(flight: Flight) -> None:
    """
    Initialize 3-3 (A-C | D-F) seat inventory for a flight if missing, or extend rows if
    total_seats was increased. Preserves existing available_seats ratio on backfill.
    """
    with transaction.atomic():
        existing_count = flight.seats.count()
        extra_rows = _extra_legroom_rows(flight.total_seats)

        if existing_count == 0:
            total = flight.total_seats
            available_target = min(max(flight.available_seats, 0), total)
            occupied_needed = total - available_target

            seats_to_create = []
            for idx in range(total):
                row_num = (idx // len(SEAT_COLUMNS)) + 1
                col_letter = SEAT_COLUMNS[idx % len(SEAT_COLUMNS)]
                is_extra = row_num in extra_rows
                seats_to_create.append(
                    FlightSeat(
                        flight=flight,
                        seat_number=f'{row_num}{col_letter}',
                        row_number=row_num,
                        column_letter=col_letter,
                        seat_class=(
                            FlightSeat.SeatClass.EXTRA_LEGROOM
                            if is_extra
                            else FlightSeat.SeatClass.STANDARD
                        ),
                        extra_price=EXTRA_LEGROOM_SURCHARGE if is_extra else Decimal('0.00'),
                        status=FlightSeat.SeatStatus.AVAILABLE,
                    )
                )

            if occupied_needed > 0:
                # Keep front seats (up to 2) available when >= 6 open seats exist so travelers see both Standard & Extra Legroom options
                keep_front = 2 if available_target >= 6 and (1 in extra_rows) else 0
                occupied_indices = [
                    i for i in range(total) if i >= keep_front
                ][:occupied_needed]
                for i in occupied_indices:
                    seats_to_create[i].status = FlightSeat.SeatStatus.OCCUPIED

            FlightSeat.objects.bulk_create(seats_to_create)
            return

        if existing_count < flight.total_seats:
            existing_numbers = set(flight.seats.values_list('seat_number', flat=True))
            new_seats = []
            for idx in range(flight.total_seats):
                row_num = (idx // len(SEAT_COLUMNS)) + 1
                col_letter = SEAT_COLUMNS[idx % len(SEAT_COLUMNS)]
                seat_num = f'{row_num}{col_letter}'
                if seat_num in existing_numbers:
                    continue
                is_extra = row_num in extra_rows
                new_seats.append(
                    FlightSeat(
                        flight=flight,
                        seat_number=seat_num,
                        row_number=row_num,
                        column_letter=col_letter,
                        seat_class=(
                            FlightSeat.SeatClass.EXTRA_LEGROOM
                            if is_extra
                            else FlightSeat.SeatClass.STANDARD
                        ),
                        extra_price=EXTRA_LEGROOM_SURCHARGE if is_extra else Decimal('0.00'),
                        status=FlightSeat.SeatStatus.AVAILABLE,
                    )
                )
            if new_seats:
                FlightSeat.objects.bulk_create(new_seats)
            flight.sync_available_seats()
