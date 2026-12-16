"""
Root URL configuration for AirBooking API and Django Admin.
"""

from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('accounts.urls')),
    path('api/flights/', include('flights.urls')),
    path('api/bookings/', include('bookings.urls')),
    path('api/admin/', include('accounts.admin_urls')),
    path('api/admin/flights/', include('flights.admin_urls')),
    path('api/admin/bookings/', include('bookings.admin_urls')),
]
