"""
Administrator booking monitoring URL routes mounted at /api/admin/bookings/.
"""

from django.urls import path

from .views import AdminBookingListView

urlpatterns = [
    path('', AdminBookingListView.as_view(), name='admin-booking-list'),
]
