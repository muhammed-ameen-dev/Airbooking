"""
Booking URL routes mounted at /api/bookings/.
"""

from django.urls import path

from .views import (
    BookingCancelView,
    BookingDetailView,
    BookingListCreateView,
    BookingPaymentView,
)

urlpatterns = [
    path('', BookingListCreateView.as_view(), name='booking-list-create'),
    path('<int:pk>/', BookingDetailView.as_view(), name='booking-detail'),
    path('<int:pk>/payment/', BookingPaymentView.as_view(), name='booking-payment'),
    path('<int:pk>/cancel/', BookingCancelView.as_view(), name='booking-cancel'),
]
