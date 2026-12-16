"""
Django Admin configuration for Booking model.
"""

from django.contrib import admin

from .models import Booking


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = (
        'booking_reference',
        'user',
        'flight',
        'number_of_seats',
        'total_amount',
        'payment_status',
        'booking_status',
        'reserved_until',
        'created_at',
    )
    list_filter = ('payment_status', 'booking_status', 'created_at')
    search_fields = (
        'booking_reference',
        'user__username',
        'user__email',
        'flight__flight_number',
    )
    ordering = ('-created_at',)
    readonly_fields = ('booking_reference', 'total_amount', 'created_at', 'updated_at')
