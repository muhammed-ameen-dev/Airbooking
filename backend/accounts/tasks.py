"""
Celery background tasks for account activation email notifications.
"""

import logging
import socket
from urllib.parse import urlparse

from celery import shared_task
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=3)
def send_activation_email_task(self, user_id: int) -> str:
    """Send an account activation email after administrator approval."""
    User = get_user_model()
    user = User.objects.filter(pk=user_id).first()
    if user is None:
        return f'User {user_id} not found; activation email skipped.'

    subject = 'Your AirBooking Account Has Been Approved'
    message = (
        f'Hello {user.full_name},\n\n'
        f'Your AirBooking account ({user.username}) has been approved by an administrator.\n'
        'You can now log in to search flights, book tickets, and manage your trips.\n\n'
        'Thank you,\n'
        'AirBooking Team'
    )
    send_mail(
        subject=subject,
        message=message,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=False,
    )
    return f'Activation email sent to {user.email}'


def _is_broker_reachable(broker_url: str, timeout: float = 0.5) -> bool:
    """Quickly verify TCP reachability of the configured Redis broker."""
    parsed = urlparse(broker_url)
    if parsed.scheme not in ('redis', 'rediss'):
        return True
    host = parsed.hostname or '127.0.0.1'
    port = parsed.port or 6379
    with socket.create_connection((host, port), timeout=timeout):
        return True


def dispatch_activation_email(user_id: int) -> dict:
    """
    Queue the activation email via Celery when Redis is available.
    Falls back to synchronous execution in development if the broker is unreachable.
    """
    eager = getattr(settings, 'CELERY_TASK_ALWAYS_EAGER', False)
    try:
        if not eager:
            _is_broker_reachable(getattr(settings, 'CELERY_BROKER_URL', 'redis://127.0.0.1:6379/0'))
        send_activation_email_task.delay(user_id)
        mode = 'celery_eager' if eager else 'celery'
        return {
            'queued': True,
            'mode': mode,
            'detail': 'Account activation email queued via Celery.',
        }
    except Exception as exc:
        logger.warning(
            'Celery broker unavailable (%s); running activation email task synchronously as development fallback.',
            exc,
        )
        send_activation_email_task.apply(args=[user_id])
        return {
            'queued': False,
            'mode': 'sync_fallback',
            'detail': 'Redis/Celery broker unavailable; activation email sent synchronously via development fallback.',
        }
