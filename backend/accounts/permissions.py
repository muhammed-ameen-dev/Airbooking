"""
Custom DRF permission classes for AirBooking user approval and administrator access.
"""

from rest_framework.permissions import BasePermission


class IsApprovedUser(BasePermission):
    """Allow access only to authenticated users permitted to use the platform."""

    message = 'Your account must be approved by an administrator before accessing this resource.'

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_approved_for_login)


class IsAdminStaffUser(BasePermission):
    """Allow access strictly to active administrator (staff) accounts."""

    message = 'Administrator privileges are required to perform this action.'

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.is_staff)
