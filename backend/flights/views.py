"""
Flight search, detail, and administrator flight-management API views.
"""

from datetime import date
import math

from django.db import transaction
from django.db.models import ProtectedError, Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminStaffUser, IsApprovedUser
from bookings.services import release_expired_reservations

from .models import SEAT_COLUMNS, Flight, FlightSeat, ensure_flight_seats
from .serializers import (
    FlightDetailSerializer,
    FlightSeatSerializer,
    FlightSerializer,
    FlightStatusUpdateSerializer,
)
from .services import get_flight_live_status


class FlightSearchView(generics.ListAPIView):
    """Authenticated flight search with airport, city, date, and availability filters."""

    permission_classes = [IsAuthenticated, IsApprovedUser]
    serializer_class = FlightSerializer

    def get_queryset(self):
        release_expired_reservations()
        queryset = Flight.objects.all().order_by('departure_datetime')
        params = self.request.query_params

        departure_airport = (params.get('departure_airport') or '').strip()
        if departure_airport:
            queryset = queryset.filter(departure_airport__icontains=departure_airport)

        arrival_airport = (params.get('arrival_airport') or '').strip()
        if arrival_airport:
            queryset = queryset.filter(arrival_airport__icontains=arrival_airport)

        departure_city = (params.get('departure_city') or '').strip()
        if departure_city:
            queryset = queryset.filter(departure_city__icontains=departure_city)

        arrival_city = (params.get('arrival_city') or '').strip()
        if arrival_city:
            queryset = queryset.filter(arrival_city__icontains=arrival_city)

        departure = (params.get('departure') or '').strip()
        if departure:
            queryset = queryset.filter(
                Q(departure_airport__icontains=departure) | Q(departure_city__icontains=departure)
            )

        arrival = (params.get('arrival') or '').strip()
        if arrival:
            queryset = queryset.filter(
                Q(arrival_airport__icontains=arrival) | Q(arrival_city__icontains=arrival)
            )

        airline = (params.get('airline') or '').strip()
        if airline:
            queryset = queryset.filter(airline_name__icontains=airline)

        travel_date_raw = (params.get('travel_date') or '').strip()
        if travel_date_raw:
            try:
                parsed_date = date.fromisoformat(travel_date_raw)
            except ValueError as exc:
                raise ValidationError(
                    {'travel_date': 'Invalid date format. Use YYYY-MM-DD.'}
                ) from exc
            queryset = queryset.filter(departure_datetime__date=parsed_date)

        available_only = (params.get('available_only') or '').strip().lower()
        if available_only in ('true', '1', 'yes'):
            queryset = queryset.filter(available_seats__gt=0).exclude(
                flight_status=Flight.FlightStatus.CANCELLED
            )

        min_seats_raw = (params.get('min_seats') or '').strip()
        if min_seats_raw:
            try:
                min_seats = int(min_seats_raw)
            except ValueError as exc:
                raise ValidationError({'min_seats': 'min_seats must be a valid integer.'}) from exc
            if min_seats < 1:
                raise ValidationError({'min_seats': 'min_seats must be at least 1.'})
            queryset = queryset.filter(available_seats__gte=min_seats).exclude(
                flight_status=Flight.FlightStatus.CANCELLED
            )

        flight_status = (params.get('flight_status') or '').strip()
        if flight_status:
            if flight_status not in Flight.FlightStatus.values:
                raise ValidationError({'flight_status': 'Invalid flight status filter.'})
            queryset = queryset.filter(flight_status=flight_status)

        return queryset


class FlightDetailView(generics.RetrieveAPIView):
    """Authenticated flight detail endpoint including live-status / stored-status info."""

    permission_classes = [IsAuthenticated, IsApprovedUser]
    serializer_class = FlightDetailSerializer
    queryset = Flight.objects.all()

    def get_object(self):
        flight = super().get_object()
        release_expired_reservations(flight_id=flight.pk)
        flight.refresh_from_db()
        return flight


class FlightSeatsView(APIView):
    """Authenticated endpoint returning the 3-3 aircraft seat map and availability for a flight."""

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def get(self, request, pk: int):
        flight = get_object_or_404(Flight, pk=pk)
        release_expired_reservations(flight_id=flight.pk)
        ensure_flight_seats(flight)
        flight.refresh_from_db()

        seats = flight.seats.select_related('flight').order_by('row_number', 'column_letter')
        total_rows = math.ceil(flight.total_seats / len(SEAT_COLUMNS))

        return Response(
            {
                'flight': FlightSerializer(flight).data,
                'layout': {
                    'columns_left': ['A', 'B', 'C'],
                    'columns_right': ['D', 'E', 'F'],
                    'seats_per_row': len(SEAT_COLUMNS),
                    'total_rows': total_rows,
                },
                'seats': FlightSeatSerializer(seats, many=True).data,
            },
            status=status.HTTP_200_OK,
        )


class FlightStatusView(APIView):
    """Authenticated endpoint returning real-time AirLabs/OpenSky flight status with DB fallback."""

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def get(self, request, pk: int):
        flight = get_object_or_404(Flight, pk=pk)
        return Response(
            {
                'flight_id': flight.id,
                'flight_number': flight.flight_number,
                'airline_name': flight.airline_name,
                'departure_airport': flight.departure_airport,
                'arrival_airport': flight.arrival_airport,
                'stored_status': flight.flight_status,
                'live_status': get_flight_live_status(flight),
            },
            status=status.HTTP_200_OK,
        )


class AdminFlightListCreateView(generics.ListCreateAPIView):
    """Admin-only endpoint to list all flights and create new flights."""

    permission_classes = [IsAuthenticated, IsAdminStaffUser]
    serializer_class = FlightSerializer

    def get_queryset(self):
        release_expired_reservations()
        queryset = Flight.objects.all().order_by('departure_datetime')
        params = self.request.query_params
        flight_status = (self.request.query_params.get('flight_status') or '').strip()
        if flight_status in Flight.FlightStatus.values:
            queryset = queryset.filter(flight_status=flight_status)
        search = (self.request.query_params.get('search') or '').strip()
        if search:
            queryset = queryset.filter(
                Q(flight_number__icontains=search)
                | Q(airline_name__icontains=search)
                | Q(departure_airport__icontains=search)
                | Q(arrival_airport__icontains=search)
                | Q(departure_city__icontains=search)
                | Q(arrival_city__icontains=search)
            )
        return queryset

    def perform_create(self, serializer):
        flight = serializer.save()
        ensure_flight_seats(flight)


class AdminFlightDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Admin-only endpoint to retrieve, update, or delete an existing flight."""

    permission_classes = [IsAuthenticated, IsAdminStaffUser]
    serializer_class = FlightSerializer
    queryset = Flight.objects.all()

    def perform_update(self, serializer):
        with transaction.atomic():
            flight = serializer.save()
            ensure_flight_seats(flight)

            seat_qs = flight.seats.order_by('-row_number', '-column_letter')
            current_total = seat_qs.count()
            if current_total > flight.total_seats:
                to_remove = current_total - flight.total_seats
                removable_ids = list(
                    seat_qs.filter(status=FlightSeat.SeatStatus.AVAILABLE).values_list('id', flat=True)[:to_remove]
                )
                if len(removable_ids) < to_remove:
                    raise ValidationError(
                        {'total_seats': 'Cannot reduce total_seats below already reserved or occupied seats.'}
                    )
                FlightSeat.objects.filter(id__in=removable_ids).delete()

            if 'available_seats' in serializer.validated_data and not flight.bookings.exists():
                target_avail = min(max(serializer.validated_data['available_seats'], 0), flight.total_seats)
                seats_ordered = list(flight.seats.order_by('row_number', 'column_letter'))
                occupied_needed = len(seats_ordered) - target_avail
                for idx, seat in enumerate(seats_ordered):
                    desired = (
                        FlightSeat.SeatStatus.OCCUPIED
                        if idx < occupied_needed
                        else FlightSeat.SeatStatus.AVAILABLE
                    )
                    if seat.status != desired and seat.booking_id is None:
                        seat.status = desired
                        seat.save(update_fields=['status'])

            flight.sync_available_seats()

    def destroy(self, request, *args, **kwargs):
        flight = self.get_object()
        try:
            flight.delete()
        except ProtectedError:
            return Response(
                {
                    'detail': (
                        'Cannot delete a flight that has existing bookings. '
                        'Update its status to Cancelled instead.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminFlightStatusUpdateView(APIView):
    """Admin-only endpoint to update a flight's status (On-time, Delayed, Cancelled)."""

    permission_classes = [IsAuthenticated, IsAdminStaffUser]

    def put(self, request, pk: int):
        return self._update_status(request, pk)

    def patch(self, request, pk: int):
        return self._update_status(request, pk)

    def _update_status(self, request, pk: int):
        flight = get_object_or_404(Flight, pk=pk)
        serializer = FlightStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        flight.flight_status = serializer.validated_data['flight_status']
        flight.save(update_fields=['flight_status', 'updated_at'])

        return Response(
            {
                'message': f'Flight {flight.flight_number} status updated to {flight.flight_status}.',
                'flight': FlightSerializer(flight).data,
            },
            status=status.HTTP_200_OK,
        )
