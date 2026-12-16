"""
Authentication, profile, and administrator user-approval API views.
"""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenRefreshView

from bookings.models import Booking
from bookings.services import release_expired_reservations
from flights.models import Flight

from .permissions import IsAdminStaffUser, IsApprovedUser
from .serializers import (
    ApprovedTokenRefreshSerializer,
    LoginSerializer,
    RegisterSerializer,
    UserSummarySerializer,
)
from .tasks import dispatch_activation_email

User = get_user_model()


class RegisterView(APIView):
    """Public endpoint to register a new user with Pending approval status."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            {
                'message': (
                    'Registration successful. Your account is pending administrator approval '
                    'and cannot be used to log in until approved.'
                ),
                'user': UserSummarySerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    """Public endpoint issuing JWT tokens only to active, approved users or admins."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data, status=status.HTTP_200_OK)


class ApprovedTokenRefreshView(TokenRefreshView):
    """Refreshes JWT access tokens while verifying the user remains approved."""

    permission_classes = [AllowAny]
    serializer_class = ApprovedTokenRefreshSerializer


class CurrentUserView(APIView):
    """Returns the currently authenticated user's profile."""

    permission_classes = [IsAuthenticated, IsApprovedUser]

    def get(self, request):
        return Response(UserSummarySerializer(request.user).data, status=status.HTTP_200_OK)


class AdminPendingUsersView(generics.ListAPIView):
    """Admin-only list of users awaiting registration approval."""

    permission_classes = [IsAuthenticated, IsAdminStaffUser]
    serializer_class = UserSummarySerializer

    def get_queryset(self):
        return User.objects.filter(
            is_staff=False,
            is_superuser=False,
            approval_status=User.ApprovalStatus.PENDING,
        ).order_by('-date_joined')


class AdminUserListView(generics.ListAPIView):
    """Admin-only list of non-staff registered users with optional status filtering."""

    permission_classes = [IsAuthenticated, IsAdminStaffUser]
    serializer_class = UserSummarySerializer

    def get_queryset(self):
        queryset = User.objects.filter(is_staff=False, is_superuser=False).order_by('-date_joined')
        approval_status = self.request.query_params.get('approval_status')
        if approval_status in User.ApprovalStatus.values:
            queryset = queryset.filter(approval_status=approval_status)
        return queryset


class AdminApproveUserView(APIView):
    """Admin-only endpoint to approve a pending/rejected user and send activation email."""

    permission_classes = [IsAuthenticated, IsAdminStaffUser]

    def post(self, request, pk: int):
        target_user = get_object_or_404(User, pk=pk)

        if target_user.pk == request.user.pk:
            return Response(
                {'detail': 'Administrators cannot approve their own accounts.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if target_user.is_staff or target_user.is_superuser:
            return Response(
                {'detail': 'Administrator accounts are managed separately from user approval.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if target_user.approval_status == User.ApprovalStatus.APPROVED:
            return Response(
                {
                    'message': f'User {target_user.username} is already approved.',
                    'user': UserSummarySerializer(target_user).data,
                },
                status=status.HTTP_200_OK,
            )

        target_user.approval_status = User.ApprovalStatus.APPROVED
        target_user.save(update_fields=['approval_status'])

        notification = dispatch_activation_email(target_user.pk)

        return Response(
            {
                'message': f'User {target_user.username} has been approved.',
                'user': UserSummarySerializer(target_user).data,
                'notification': notification,
            },
            status=status.HTTP_200_OK,
        )


class AdminRejectUserView(APIView):
    """Admin-only endpoint to reject a user registration."""

    permission_classes = [IsAuthenticated, IsAdminStaffUser]

    def post(self, request, pk: int):
        target_user = get_object_or_404(User, pk=pk)

        if target_user.pk == request.user.pk:
            return Response(
                {'detail': 'Administrators cannot reject their own accounts.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if target_user.is_staff or target_user.is_superuser:
            return Response(
                {'detail': 'Administrator accounts cannot be rejected via user approval.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        target_user.approval_status = User.ApprovalStatus.REJECTED
        target_user.save(update_fields=['approval_status'])

        return Response(
            {
                'message': f'User {target_user.username} has been rejected.',
                'user': UserSummarySerializer(target_user).data,
            },
            status=status.HTTP_200_OK,
        )


class AdminDashboardStatsView(APIView):
    """Admin-only real-time database statistics for the administrator dashboard."""

    permission_classes = [IsAuthenticated, IsAdminStaffUser]

    def get(self, request):
        release_expired_reservations()
        regular_users = User.objects.filter(is_staff=False, is_superuser=False)
        revenue_agg = Booking.objects.filter(
            payment_status=Booking.PaymentStatus.PAID,
            booking_status=Booking.BookingStatus.CONFIRMED,
        ).aggregate(total=Sum('total_amount'))

        total_revenue = revenue_agg['total'] if revenue_agg['total'] is not None else Decimal('0.00')

        return Response(
            {
                'total_users': regular_users.count(),
                'pending_users': regular_users.filter(
                    approval_status=User.ApprovalStatus.PENDING
                ).count(),
                'approved_users': regular_users.filter(
                    approval_status=User.ApprovalStatus.APPROVED
                ).count(),
                'rejected_users': regular_users.filter(
                    approval_status=User.ApprovalStatus.REJECTED
                ).count(),
                'total_flights': Flight.objects.count(),
                'total_bookings': Booking.objects.count(),
                'confirmed_bookings': Booking.objects.filter(
                    booking_status=Booking.BookingStatus.CONFIRMED
                ).count(),
                'cancelled_bookings': Booking.objects.filter(
                    booking_status=Booking.BookingStatus.CANCELLED
                ).count(),
                'total_revenue': f'{total_revenue:.2f}',
            },
            status=status.HTTP_200_OK,
        )
