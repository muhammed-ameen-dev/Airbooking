"""
Transactional helpers for seat-reservation expiry, seat release, and SQLite contention retry.
"""

from datetime import timedelta
import time

from django.conf import settings
from django.db import OperationalError, transaction
from django.utils import timezone

from flights.models import Flight, FlightSeat

from .models import Booking


def run_with_sqlite_lock_retry(operation, max_attempts: int = 5):
    """Execute a transactional database callback, retrying transient SQLite lock errors."""
    for attempt in range(max_attempts):
        try:
            return operation()
        except OperationalError as exc:
            if 'locked' not in str(exc).lower() or attempt == max_attempts - 1:
                raise
            time.sleep(0.03 * (attempt + 1))
    return None


def release_expired_reservations(flight_id: int | None = None) -> int:
    """
    Release temporary Pending seat reservations whose reserved_until deadline has passed.
    Returns the number of expired bookings released.
    """
    def _release():
        now = timezone.now()
        with transaction.atomic():
            expired_qs = Booking.objects.select_for_update().filter(
                booking_status=Booking.BookingStatus.PENDING,
                payment_status=Booking.PaymentStatus.PENDING,
                reserved_until__isnull=False,
                reserved_until__lt=now,
            )
            if flight_id is not None:
                expired_qs = expired_qs.filter(flight_id=flight_id)

            expired_list = list(expired_qs.values_list('id', 'flight_id'))
            if not expired_list:
                return 0

            expired_ids = [b_id for b_id, _ in expired_list]
            affected_flight_ids = {f_id for _, f_id in expired_list}

            FlightSeat.objects.filter(booking_id__in=expired_ids).update(
                status=FlightSeat.SeatStatus.AVAILABLE,
                booking=None,
                reserved_until=None,
            )

            Booking.objects.filter(id__in=expired_ids).update(
                booking_status=Booking.BookingStatus.CANCELLED,
                payment_status=Booking.PaymentStatus.FAILED,
                reserved_until=None,
                updated_at=now,
            )

            for flight in Flight.objects.filter(id__in=affected_flight_ids):
                flight.sync_available_seats()

            return len(expired_ids)

    return run_with_sqlite_lock_retry(_release)


def get_reservation_deadline():
    minutes = max(1, int(getattr(settings, 'BOOKING_RESERVATION_MINUTES', 10)))
    return timezone.now() + timedelta(minutes=minutes)
