"""
Django Admin configuration for Flight model.
"""

from django.contrib import admin

from .models import Flight, FlightSeat


@admin.register(Flight)
class FlightAdmin(admin.ModelAdmin):
    list_display = (
        'flight_number',
        'airline_name',
        'departure_airport',
        'arrival_airport',
        'departure_datetime',
        'arrival_datetime',
        'price',
        'available_seats',
        'total_seats',
        'flight_status',
    )
    list_filter = ('flight_status', 'airline_name', 'departure_airport', 'arrival_airport')
    search_fields = (
        'flight_number',
        'airline_name',
        'departure_airport',
        'arrival_airport',
        'departure_city',
        'arrival_city',
    )
    ordering = ('departure_datetime',)
    readonly_fields = ('created_at', 'updated_at')


@admin.register(FlightSeat)
class FlightSeatAdmin(admin.ModelAdmin):
    list_display = (
        'flight',
        'seat_number',
        'seat_class',
        'extra_price',
        'status',
        'booking',
        'reserved_until',
    )
    list_filter = ('status', 'seat_class', 'flight')
    search_fields = ('seat_number', 'flight__flight_number', 'booking__booking_reference')
    ordering = ('flight', 'row_number', 'column_letter')
