"""
Booking reservation, two-step simulated payment, cancellation, My Trips, and admin views.
"""

from decimal import Decimal

from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminStaffUser, IsApprovedUser
from flights.models import Flight, FlightSeat, ensure_flight_seats

from .models import Booking
from .permissions import IsBookingOwner
from .serializers import (
    AdminBookingSerializer,
    BookingCreateSerializer,
    BookingSerializer,
    SimulatedPaymentSerializer,
)
from .services import (
    get_reservation_deadline,
    release_expired_reservations,
    run_with_sqlite_lock_retry,
)


class BookingListCreateView(APIView):
    """
    GET  /api/bookings/ -> List authenticated user's own bookings (My Trips).
    POST /api/bookings/ -> Atomically reserve individual seats in Pending state until simulated payment.
    """

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def get(self, request):
        release_expired_reservations()
        bookings = (
            Booking.objects.filter(user=request.user)
            .select_related('flight', 'user')
            .prefetch_related('allocated_seats')
            .order_by('-created_at')
        )
        serializer = BookingSerializer(bookings, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = BookingCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        flight_id = serializer.validated_data['resolved_flight_id']
        seat_ids = serializer.validated_data['resolved_seat_ids']
        seat_numbers = serializer.validated_data['resolved_seat_numbers']
        passenger_count = serializer.validated_data['resolved_passenger_count']

        booking = run_with_sqlite_lock_retry(
            lambda: self._reserve_seats_atomically(
                user=request.user,
                flight_id=flight_id,
                seat_ids=seat_ids,
                seat_numbers=seat_numbers,
                passenger_count=passenger_count,
            )
        )
        if booking is None:
            return Response(
                {'flight': 'Selected flight was not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        return Response(
            {
                'message': (
                    'Seats reserved temporarily. Complete simulated payment before the hold expires '
                    'to confirm your booking.'
                ),
                'booking': BookingSerializer(booking).data,
            },
            status=status.HTTP_201_CREATED,
        )

    @staticmethod
    def _reserve_seats_atomically(*, user, flight_id: int, seat_ids: list[int], seat_numbers: list[str], passenger_count: int):
        release_expired_reservations(flight_id=flight_id)

        with transaction.atomic():
            flight = Flight.objects.select_for_update().filter(pk=flight_id).first()
            if flight is None:
                return None

            if flight.flight_status == Flight.FlightStatus.CANCELLED:
                raise ValidationError(
                    {'flight': 'Cannot book seats on a cancelled flight.'}
                )

            ensure_flight_seats(flight)

            seat_query = FlightSeat.objects.select_for_update().filter(flight=flight)
            if seat_ids:
                locked_seats = list(seat_query.filter(pk__in=seat_ids))
                if len(locked_seats) != len(seat_ids):
                    raise ValidationError(
                        {'seat_ids': 'One or more selected seats do not belong to this flight.'}
                    )
            else:
                locked_seats = list(seat_query.filter(seat_number__in=seat_numbers))
                if len(locked_seats) != len(seat_numbers):
                    found = {s.seat_number for s in locked_seats}
                    missing = [n for n in seat_numbers if n not in found]
                    raise ValidationError(
                        {'seat_numbers': f'Invalid seat selection for this flight: {", ".join(missing)}.'}
                    )

            unavailable = [
                f'{s.seat_number} ({s.status})'
                for s in locked_seats
                if s.status != FlightSeat.SeatStatus.AVAILABLE
            ]
            if unavailable:
                raise ValidationError(
                    {'seats': f'Selected seat(s) are no longer available: {", ".join(unavailable)}.'}
                )

            server_total = sum(
                (flight.price + seat.extra_price for seat in locked_seats),
                Decimal('0.00'),
            )
            deadline = get_reservation_deadline()

            booking = Booking.objects.create(
                user=user,
                flight=flight,
                number_of_seats=passenger_count,
                total_amount=server_total,
                payment_status=Booking.PaymentStatus.PENDING,
                booking_status=Booking.BookingStatus.PENDING,
                reserved_until=deadline,
            )

            FlightSeat.objects.filter(pk__in=[s.pk for s in locked_seats]).update(
                status=FlightSeat.SeatStatus.RESERVED,
                booking=booking,
                reserved_until=deadline,
            )
            flight.sync_available_seats()

            return (
                Booking.objects.select_related('flight', 'user')
                .prefetch_related('allocated_seats')
                .get(pk=booking.pk)
            )


class BookingPaymentView(APIView):
    """
    POST /api/bookings/{id}/payment/ -> Complete or simulate failure of a Pending reservation.
    Backend exclusively controls payment_status and converts Reserved seats to Occupied or releases them.
    """

    permission_classes = [IsAuthenticated, IsApprovedUser, IsBookingOwner]

    def post(self, request, pk: int):
        payment_serializer = SimulatedPaymentSerializer(data=request.data)
        payment_serializer.is_valid(raise_exception=True)
        simulate_outcome = payment_serializer.validated_data.get('simulate_outcome', 'success')

        release_expired_reservations()

        def _process():
            with transaction.atomic():
                booking = get_object_or_404(
                    Booking.objects.select_for_update()
                    .select_related('flight', 'user')
                    .prefetch_related('allocated_seats'),
                    pk=pk,
                )
                self.check_object_permissions(request, booking)

                if (
                    booking.payment_status == Booking.PaymentStatus.PAID
                    or booking.booking_status == Booking.BookingStatus.CONFIRMED
                ):
                    return (
                        status.HTTP_400_BAD_REQUEST,
                        {'detail': 'Simulated payment has already been completed for this booking.'},
                    )

                if (
                    booking.booking_status == Booking.BookingStatus.CANCELLED
                    or booking.payment_status == Booking.PaymentStatus.FAILED
                ):
                    return (
                        status.HTTP_400_BAD_REQUEST,
                        {
                            'detail': 'This booking reservation has expired or been cancelled. Please select seats again.',
                            'booking': BookingSerializer(booking).data,
                        },
                    )

                flight = Flight.objects.select_for_update().get(pk=booking.flight_id)
                seats_qs = FlightSeat.objects.select_for_update().filter(booking=booking)

                if flight.flight_status == Flight.FlightStatus.CANCELLED or simulate_outcome == 'fail':
                    seats_qs.update(
                        status=FlightSeat.SeatStatus.AVAILABLE,
                        booking=None,
                        reserved_until=None,
                    )
                    booking.payment_status = Booking.PaymentStatus.FAILED
                    booking.booking_status = Booking.BookingStatus.CANCELLED
                    booking.reserved_until = None
                    booking.save(update_fields=['payment_status', 'booking_status', 'reserved_until', 'updated_at'])
                    flight.sync_available_seats()
                    booking.refresh_from_db()
                    reason = (
                        'Flight was cancelled; reserved seats have been released.'
                        if flight.flight_status == Flight.FlightStatus.CANCELLED
                        else 'Simulated payment failed. Reserved seats have been released.'
                    )
                    return (
                        status.HTTP_400_BAD_REQUEST,
                        {
                            'detail': reason,
                            'booking': BookingSerializer(booking).data,
                        },
                    )

                seats_list = list(seats_qs)
                if len(seats_list) != booking.number_of_seats:
                    return (
                        status.HTTP_400_BAD_REQUEST,
                        {'detail': 'Seat reservation integrity mismatch. Please restart seat selection.'},
                    )

                seats_qs.update(
                    status=FlightSeat.SeatStatus.OCCUPIED,
                    reserved_until=None,
                )
                booking.payment_status = Booking.PaymentStatus.PAID
                booking.booking_status = Booking.BookingStatus.CONFIRMED
                booking.reserved_until = None
                booking.save(update_fields=['payment_status', 'booking_status', 'reserved_until', 'updated_at'])
                flight.sync_available_seats()

                refreshed = (
                    Booking.objects.select_related('flight', 'user')
                    .prefetch_related('allocated_seats')
                    .get(pk=booking.pk)
                )
                return (
                    status.HTTP_200_OK,
                    {
                        'message': 'Booking confirmed. Simulated payment completed successfully.',
                        'booking': BookingSerializer(refreshed).data,
                    },
                )

        http_status, payload = run_with_sqlite_lock_retry(_process)
        return Response(payload, status=http_status)


class BookingDetailView(APIView):
    """GET /api/bookings/{id}/ -> Retrieve a specific booking owned by the authenticated user."""

    permission_classes = [IsAuthenticated, IsApprovedUser, IsBookingOwner]

    def get(self, request, pk: int):
        release_expired_reservations()
        booking = get_object_or_404(
            Booking.objects.select_related('flight', 'user').prefetch_related('allocated_seats'),
            pk=pk,
        )
        self.check_object_permissions(request, booking)
        return Response(BookingSerializer(booking).data, status=status.HTTP_200_OK)


class BookingCancelView(APIView):
    """POST /api/bookings/{id}/cancel/ -> Cancel own booking and release seats back to Available."""

    permission_classes = [IsAuthenticated, IsApprovedUser, IsBookingOwner]

    def post(self, request, pk: int):
        release_expired_reservations()

        def _cancel():
            with transaction.atomic():
                booking = get_object_or_404(
                    Booking.objects.select_for_update()
                    .select_related('flight', 'user')
                    .prefetch_related('allocated_seats'),
                    pk=pk,
                )
                self.check_object_permissions(request, booking)

                if booking.booking_status == Booking.BookingStatus.CANCELLED:
                    return (
                        status.HTTP_400_BAD_REQUEST,
                        {'detail': 'This booking is already cancelled.'},
                    )

                flight = Flight.objects.select_for_update().get(pk=booking.flight_id)
                seat_qs = FlightSeat.objects.select_for_update().filter(booking=booking)
                if seat_qs.exists():
                    seat_qs.update(
                        status=FlightSeat.SeatStatus.AVAILABLE,
                        booking=None,
                        reserved_until=None,
                    )
                    flight.sync_available_seats()
                else:
                    restored = min(flight.total_seats, flight.available_seats + booking.number_of_seats)
                    flight.available_seats = restored
                    flight.save(update_fields=['available_seats', 'updated_at'])

                booking.booking_status = Booking.BookingStatus.CANCELLED
                if booking.payment_status == Booking.PaymentStatus.PENDING:
                    booking.payment_status = Booking.PaymentStatus.FAILED
                booking.reserved_until = None
                booking.save(update_fields=['booking_status', 'payment_status', 'reserved_until', 'updated_at'])

                refreshed = (
                    Booking.objects.select_related('flight', 'user')
                    .prefetch_related('allocated_seats')
                    .get(pk=booking.pk)
                )
                return (
                    status.HTTP_200_OK,
                    {
                        'message': f'Booking {booking.booking_reference} has been cancelled and seats released.',
                        'booking': BookingSerializer(refreshed).data,
                    },
                )

        http_status, payload = run_with_sqlite_lock_retry(_cancel)
        return Response(payload, status=http_status)


class AdminBookingListView(generics.ListAPIView):
    """Admin-only list of all platform bookings for monitoring and oversight."""

    permission_classes = [IsAuthenticated, IsAdminStaffUser]
    serializer_class = AdminBookingSerializer

    def get_queryset(self):
        release_expired_reservations()
        queryset = (
            Booking.objects.select_related('user', 'flight')
            .prefetch_related('allocated_seats')
            .order_by('-created_at')
        )
        params = self.request.query_params

        booking_status = (params.get('booking_status') or '').strip()
        if booking_status in Booking.BookingStatus.values:
            queryset = queryset.filter(booking_status=booking_status)

        payment_status = (params.get('payment_status') or '').strip()
        if payment_status in Booking.PaymentStatus.values:
            queryset = queryset.filter(payment_status=payment_status)

        search = (params.get('search') or '').strip()
        if search:
            queryset = queryset.filter(
                Q(booking_reference__icontains=search)
                | Q(user__username__icontains=search)
                | Q(user__email__icontains=search)
                | Q(flight__flight_number__icontains=search)
            )

        return queryset
