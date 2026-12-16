"""
Serializers for Flight search, details, creation, editing, and status updates.
"""

from decimal import Decimal

from rest_framework import serializers

from .models import Flight, FlightSeat
from .services import get_flight_live_status


class FlightSeatSerializer(serializers.ModelSerializer):
    """Read serializer for individual aircraft seats on a flight."""

    total_seat_price = serializers.SerializerMethodField()

    class Meta:
        model = FlightSeat
        fields = (
            'id',
            'seat_number',
            'row_number',
            'column_letter',
            'seat_class',
            'extra_price',
            'total_seat_price',
            'status',
        )
        read_only_fields = fields

    def get_total_seat_price(self, obj: FlightSeat) -> str:
        total = obj.flight.price + obj.extra_price
        return f'{total:.2f}'


class FlightSerializer(serializers.ModelSerializer):
    """Serializer for listing, creating, and updating flights with full validation."""

    is_bookable = serializers.ReadOnlyField()
    available_seats = serializers.IntegerField(min_value=0, required=False)

    class Meta:
        model = Flight
        fields = (
            'id',
            'airline_name',
            'flight_number',
            'departure_airport',
            'arrival_airport',
            'departure_city',
            'arrival_city',
            'departure_datetime',
            'arrival_datetime',
            'price',
            'total_seats',
            'available_seats',
            'flight_status',
            'is_bookable',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'is_bookable', 'created_at', 'updated_at')

    def validate_flight_number(self, value: str) -> str:
        cleaned = value.strip().upper()
        if not cleaned:
            raise serializers.ValidationError('Flight number is required.')
        return cleaned

    def validate_departure_airport(self, value: str) -> str:
        cleaned = value.strip().upper()
        if not cleaned:
            raise serializers.ValidationError('Departure airport is required.')
        return cleaned

    def validate_arrival_airport(self, value: str) -> str:
        cleaned = value.strip().upper()
        if not cleaned:
            raise serializers.ValidationError('Arrival airport is required.')
        return cleaned

    def validate_price(self, value: Decimal) -> Decimal:
        if value < Decimal('0.00'):
            raise serializers.ValidationError('Ticket price cannot be negative.')
        return value

    def validate_total_seats(self, value: int) -> int:
        if value < 1:
            raise serializers.ValidationError('Total seats must be at least 1.')
        return value

    def validate(self, attrs):
        instance = self.instance

        departure_airport = attrs.get(
            'departure_airport',
            instance.departure_airport if instance else None,
        )
        arrival_airport = attrs.get(
            'arrival_airport',
            instance.arrival_airport if instance else None,
        )
        if departure_airport and arrival_airport and departure_airport == arrival_airport:
            raise serializers.ValidationError(
                {'arrival_airport': 'Arrival airport must differ from departure airport.'}
            )

        departure_dt = attrs.get(
            'departure_datetime',
            instance.departure_datetime if instance else None,
        )
        arrival_dt = attrs.get(
            'arrival_datetime',
            instance.arrival_datetime if instance else None,
        )
        if departure_dt and arrival_dt and arrival_dt <= departure_dt:
            raise serializers.ValidationError(
                {'arrival_datetime': 'Arrival datetime must be after departure datetime.'}
            )

        total_seats = attrs.get('total_seats', instance.total_seats if instance else None)
        if instance is None and 'available_seats' not in attrs:
            attrs['available_seats'] = total_seats

        available_seats = attrs.get(
            'available_seats',
            instance.available_seats if instance else total_seats,
        )
        if available_seats is not None and total_seats is not None and available_seats > total_seats:
            raise serializers.ValidationError(
                {'available_seats': 'Available seats cannot exceed total seats.'}
            )

        flight_number = attrs.get(
            'flight_number',
            instance.flight_number if instance else None,
        )
        if flight_number and departure_dt:
            qs = Flight.objects.filter(
                flight_number=flight_number,
                departure_datetime=departure_dt,
            )
            if instance is not None:
                qs = qs.exclude(pk=instance.pk)
            if qs.exists():
                raise serializers.ValidationError(
                    {'flight_number': 'A flight with this flight number and departure time already exists.'}
                )

        return attrs


class FlightDetailSerializer(FlightSerializer):
    """Detailed flight representation including live-status / database-fallback metadata."""

    live_status = serializers.SerializerMethodField()

    class Meta(FlightSerializer.Meta):
        fields = FlightSerializer.Meta.fields + ('live_status',)

    def get_live_status(self, obj: Flight) -> dict:
        return get_flight_live_status(obj)


class FlightStatusUpdateSerializer(serializers.Serializer):
    """Validates administrator flight-status transitions."""

    flight_status = serializers.ChoiceField(choices=Flight.FlightStatus.choices)
