"""
Object-level permissions ensuring users only access their own bookings.
"""

from rest_framework.permissions import BasePermission


class IsBookingOwner(BasePermission):
    """Allow access only to the user who owns the booking."""

    message = 'You do not have permission to access another user\'s booking.'

    def has_object_permission(self, request, view, obj):
        return bool(request.user and request.user.is_authenticated and obj.user_id == request.user.id)
