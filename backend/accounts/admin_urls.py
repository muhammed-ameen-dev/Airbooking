"""
Administrator user management & dashboard URL routes mounted at /api/admin/.
"""

from django.urls import path

from .views import (
    AdminApproveUserView,
    AdminDashboardStatsView,
    AdminPendingUsersView,
    AdminRejectUserView,
    AdminUserListView,
)

urlpatterns = [
    path('dashboard/', AdminDashboardStatsView.as_view(), name='admin-dashboard-stats'),
    path('users/', AdminUserListView.as_view(), name='admin-user-list'),
    path('users/pending/', AdminPendingUsersView.as_view(), name='admin-pending-users'),
    path('users/<int:pk>/approve/', AdminApproveUserView.as_view(), name='admin-approve-user'),
    path('users/<int:pk>/reject/', AdminRejectUserView.as_view(), name='admin-reject-user'),
]
