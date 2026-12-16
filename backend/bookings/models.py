"""
Booking model, reference generation, and server-side validation for AirBooking.
"""

import secrets
from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q

from flights.models import Flight

# Unambiguous uppercase alphanumeric alphabet for human-readable booking references
_REFERENCE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'


def generate_booking_reference() -> str:
    """Generate a unique human-readable booking reference such as AB-7K9M3P2Q."""
    for _ in range(10):
        suffix = ''.join(secrets.choice(_REFERENCE_ALPHABET) for _ in range(8))
        candidate = f'AB-{suffix}'
        if not Booking.objects.filter(booking_reference=candidate).exists():
            return candidate
    raise RuntimeError('Unable to generate a unique booking reference.')


class Booking(models.Model):
    """Represents a user's seat reservation and simulated payment for a flight."""

    class PaymentStatus(models.TextChoices):
        PENDING = 'Pending', 'Pending'
        PAID = 'Paid', 'Paid'
        FAILED = 'Failed', 'Failed'

    class BookingStatus(models.TextChoices):
        PENDING = 'Pending', 'Pending'
        CONFIRMED = 'Confirmed', 'Confirmed'
        CANCELLED = 'Cancelled', 'Cancelled'

    booking_reference = models.CharField(
        max_length=20,
        unique=True,
        editable=False,
        db_index=True,
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='bookings',
    )
    flight = models.ForeignKey(
        Flight,
        on_delete=models.PROTECT,
        related_name='bookings',
    )
    number_of_seats = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    total_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    payment_status = models.CharField(
        max_length=20,
        choices=PaymentStatus.choices,
        default=PaymentStatus.PENDING,
        db_index=True,
    )
    booking_status = models.CharField(
        max_length=20,
        choices=BookingStatus.choices,
        default=BookingStatus.CONFIRMED,
        db_index=True,
    )
    reserved_until = models.DateTimeField(null=True, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.CheckConstraint(
                condition=Q(number_of_seats__gte=1),
                name='booking_seats_positive',
            ),
            models.CheckConstraint(
                condition=Q(total_amount__gte=Decimal('0.00')),
                name='booking_total_amount_non_negative',
            ),
        ]

    def clean(self):
        super().clean()
        errors = {}

        if self.number_of_seats is not None and self.number_of_seats < 1:
            errors['number_of_seats'] = 'At least 1 seat must be booked.'

        if self.total_amount is not None and self.total_amount < Decimal('0.00'):
            errors['total_amount'] = 'Total amount cannot be negative.'

        if self._state.adding and self.flight_id:
            if self.flight.flight_status == Flight.FlightStatus.CANCELLED:
                errors['flight'] = 'Cannot create a booking for a cancelled flight.'
            elif self.number_of_seats and self.number_of_seats > self.flight.available_seats:
                errors['number_of_seats'] = 'Requested seats exceed available seats.'

        if errors:
            raise ValidationError(errors)

    def save(self, *args, **kwargs):
        if not self.booking_reference:
            self.booking_reference = generate_booking_reference()

        # Compute server-side booking total from flight price when not explicitly set by seat allocator
        if (
            (self.total_amount is None or (self._state.adding and self.total_amount == Decimal('0.00')))
            and self.flight_id
            and self.number_of_seats
        ):
            self.total_amount = self.flight.price * Decimal(self.number_of_seats)

        super().save(*args, **kwargs)

    @property
    def selected_seats(self) -> list[str]:
        return list(
            self.allocated_seats.order_by('row_number', 'column_letter').values_list(
                'seat_number', flat=True
            )
        )

    def __str__(self) -> str:
        return f'{self.booking_reference} - {self.user} ({self.flight.flight_number})'
