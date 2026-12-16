"""
Authentication URL routes mounted at /api/auth/.
"""

from django.urls import path

from .views import ApprovedTokenRefreshView, CurrentUserView, LoginView, RegisterView

urlpatterns = [
    path('register/', RegisterView.as_view(), name='auth-register'),
    path('login/', LoginView.as_view(), name='auth-login'),
    path('token/refresh/', ApprovedTokenRefreshView.as_view(), name='auth-token-refresh'),
    path('me/', CurrentUserView.as_view(), name='auth-me'),
]
