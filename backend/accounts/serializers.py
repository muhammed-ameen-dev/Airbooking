"""
Serializers for registration, JWT login, token refresh, and admin user management.
"""

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db.models import Q
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()


class UserSummarySerializer(serializers.ModelSerializer):
    """Read-only representation of a User without sensitive fields."""

    full_name = serializers.ReadOnlyField()

    class Meta:
        model = User
        fields = (
            'id',
            'username',
            'first_name',
            'last_name',
            'full_name',
            'email',
            'approval_status',
            'is_staff',
            'is_active',
            'date_joined',
        )
        read_only_fields = fields


class RegisterSerializer(serializers.Serializer):
    """Validates new user registrations and assigns Pending approval status."""

    full_name = serializers.CharField(max_length=300, required=False, allow_blank=True)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, required=False)

    def validate_username(self, value: str) -> str:
        username = value.strip()
        if not username:
            raise serializers.ValidationError('Username is required.')
        if User.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError('A user with this username already exists.')
        return username

    def validate_email(self, value: str) -> str:
        email = User.objects.normalize_email(value).lower()
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError('A user with this email address already exists.')
        return email

    def validate(self, attrs):
        full_name = (attrs.get('full_name') or '').strip()
        first_name = (attrs.get('first_name') or '').strip()
        last_name = (attrs.get('last_name') or '').strip()

        if full_name and not (first_name or last_name):
            parts = full_name.split(None, 1)
            first_name = parts[0]
            last_name = parts[1] if len(parts) > 1 else ''
        elif not full_name and not first_name:
            raise serializers.ValidationError(
                {'full_name': 'Full name (or first name) is required.'}
            )

        attrs['first_name'] = first_name
        attrs['last_name'] = last_name

        password = attrs.get('password')
        confirm_password = attrs.get('confirm_password')
        if confirm_password is not None and password != confirm_password:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})

        candidate = User(
            username=attrs['username'],
            email=attrs['email'],
            first_name=first_name,
            last_name=last_name,
        )
        validate_password(password, user=candidate)
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data['first_name'],
            last_name=validated_data['last_name'],
            approval_status=User.ApprovalStatus.PENDING,
        )


class LoginSerializer(serializers.Serializer):
    """Authenticates by username or email and enforces administrator approval."""

    identifier = serializers.CharField(required=False, allow_blank=True)
    username_or_email = serializers.CharField(required=False, allow_blank=True)
    username = serializers.CharField(required=False, allow_blank=True)
    email = serializers.CharField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        raw_identifier = (
            attrs.get('identifier')
            or attrs.get('username_or_email')
            or attrs.get('username')
            or attrs.get('email')
            or ''
        ).strip()
        password = attrs.get('password') or ''

        if not raw_identifier:
            raise serializers.ValidationError({'identifier': 'Email or username is required.'})
        if not password:
            raise serializers.ValidationError({'password': 'Password is required.'})

        user = User.objects.filter(
            Q(username__iexact=raw_identifier) | Q(email__iexact=raw_identifier)
        ).first()

        if user is None or not user.check_password(password):
            raise AuthenticationFailed('Invalid username/email or password.')

        if not user.is_active:
            raise PermissionDenied('This account has been deactivated.')

        if not (user.is_staff or user.is_superuser):
            if user.approval_status == User.ApprovalStatus.PENDING:
                raise PermissionDenied(
                    'Your account is pending administrator approval. Please wait until an administrator approves your registration.'
                )
            if user.approval_status == User.ApprovalStatus.REJECTED:
                raise PermissionDenied(
                    'Your registration was rejected by an administrator.'
                )
            if user.approval_status != User.ApprovalStatus.APPROVED:
                raise PermissionDenied('Your account is not approved for login.')

        refresh = RefreshToken.for_user(user)
        return {
            'refresh': str(refresh),
            'access': str(refresh.access_token),
            'user': UserSummarySerializer(user).data,
        }


class ApprovedTokenRefreshSerializer(TokenRefreshSerializer):
    """Ensures refreshed tokens still belong to an active, approved user."""

    def validate(self, attrs):
        refresh = self.token_class(attrs['refresh'])
        user_id = refresh.payload.get('user_id')
        user = User.objects.filter(pk=user_id).first()
        if user is None or not user.is_approved_for_login:
            raise PermissionDenied('Account is no longer active or approved.')
        return super().validate(attrs)
