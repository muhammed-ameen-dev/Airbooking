"""
Administrator flight management URL routes mounted at /api/admin/flights/.
"""

from django.urls import path

from .views import (
    AdminFlightDetailView,
    AdminFlightListCreateView,
    AdminFlightStatusUpdateView,
)

urlpatterns = [
    path('', AdminFlightListCreateView.as_view(), name='admin-flight-list-create'),
    path('<int:pk>/', AdminFlightDetailView.as_view(), name='admin-flight-detail'),
    path('<int:pk>/status/', AdminFlightStatusUpdateView.as_view(), name='admin-flight-status'),
]
