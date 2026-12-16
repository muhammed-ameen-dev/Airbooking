"""
Serializers for flight seat selection, booking creation, simulated payment, My Trips, and admin monitoring.
"""

from rest_framework import serializers

from flights.models import Flight, FlightSeat

from .models import Booking


class BookingFlightSummarySerializer(serializers.ModelSerializer):
    """Nested flight details shown inside booking records."""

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
            'available_seats',
            'flight_status',
        )
        read_only_fields = fields


class BookingSeatDetailSerializer(serializers.ModelSerializer):
    """Compact representation of a seat attached to a booking."""

    class Meta:
        model = FlightSeat
        fields = ('id', 'seat_number', 'seat_class', 'extra_price', 'status')
        read_only_fields = fields


class BookingSerializer(serializers.ModelSerializer):
    """Read serializer for authenticated user's bookings."""

    flight = BookingFlightSummarySerializer(read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    passenger_name = serializers.CharField(source='user.full_name', read_only=True)
    selected_seats = serializers.ReadOnlyField()
    seat_details = BookingSeatDetailSerializer(source='allocated_seats', many=True, read_only=True)
    simulated_payment = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = (
            'id',
            'booking_reference',
            'username',
            'passenger_name',
            'flight',
            'number_of_seats',
            'selected_seats',
            'seat_details',
            'total_amount',
            'payment_status',
            'booking_status',
            'reserved_until',
            'simulated_payment',
            'created_at',
            'updated_at',
        )
        read_only_fields = fields

    def get_simulated_payment(self, obj: Booking) -> bool:
        return True


class BookingCreateSerializer(serializers.Serializer):
    """
    Validates individual seat-selection booking requests.
    Server computes total_amount and creates a temporary Pending reservation until simulated payment.
    """

    flight = serializers.IntegerField(required=False, min_value=1)
    flight_id = serializers.IntegerField(required=False, min_value=1)
    seat_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        allow_empty=False,
    )
    seat_numbers = serializers.ListField(
        child=serializers.CharField(max_length=10),
        required=False,
        allow_empty=False,
    )
    number_of_seats = serializers.IntegerField(min_value=1, required=False)
    passenger_count = serializers.IntegerField(min_value=1, required=False)

    def validate(self, attrs):
        flight_pk = attrs.get('flight') or attrs.get('flight_id')
        if not flight_pk:
            raise serializers.ValidationError({'flight': 'A valid flight ID is required.'})
        attrs['resolved_flight_id'] = flight_pk

        raw_ids = attrs.get('seat_ids') or []
        raw_numbers = [num.strip().upper() for num in (attrs.get('seat_numbers') or []) if num.strip()]

        if not raw_ids and not raw_numbers:
            raise serializers.ValidationError(
                {'seats': 'Please select individual seat(s) from the aircraft seat map.'}
            )

        if raw_ids and raw_numbers:
            raise serializers.ValidationError(
                {'seats': 'Provide either seat_ids or seat_numbers, not both.'}
            )

        if raw_ids:
            if len(set(raw_ids)) != len(raw_ids):
                raise serializers.ValidationError({'seat_ids': 'Duplicate seats cannot be selected.'})
            requested_count = len(raw_ids)
        else:
            if len(set(raw_numbers)) != len(raw_numbers):
                raise serializers.ValidationError({'seat_numbers': 'Duplicate seats cannot be selected.'})
            requested_count = len(raw_numbers)

        declared_count = attrs.get('number_of_seats') or attrs.get('passenger_count')
        if declared_count is not None and declared_count != requested_count:
            raise serializers.ValidationError(
                {
                    'number_of_seats': (
                        f'Selected seat count ({requested_count}) must match passenger count ({declared_count}).'
                    )
                }
            )

        attrs['resolved_seat_ids'] = raw_ids
        attrs['resolved_seat_numbers'] = raw_numbers
        attrs['resolved_passenger_count'] = requested_count
        return attrs


class SimulatedPaymentSerializer(serializers.Serializer):
    """Accepts optional simulation outcome without letting the client set payment_status."""

    simulate_outcome = serializers.ChoiceField(
        choices=('success', 'fail'),
        default='success',
        required=False,
    )


class AdminBookingSerializer(BookingSerializer):
    """Extended booking serializer for administrator monitoring."""

    user_email = serializers.EmailField(source='user.email', read_only=True)

    class Meta(BookingSerializer.Meta):
        fields = BookingSerializer.Meta.fields + ('user_email',)
