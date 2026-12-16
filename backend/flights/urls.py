"""
Flight URL routes mounted at /api/flights/.
"""

from django.urls import path

from .views import FlightDetailView, FlightSearchView, FlightSeatsView, FlightStatusView

urlpatterns = [
    path('search/', FlightSearchView.as_view(), name='flight-search'),
    path('<int:pk>/', FlightDetailView.as_view(), name='flight-detail'),
    path('<int:pk>/seats/', FlightSeatsView.as_view(), name='flight-seats'),
    path('<int:pk>/status/', FlightStatusView.as_view(), name='flight-status'),
]
