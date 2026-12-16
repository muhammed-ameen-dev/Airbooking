"""
Tests for registration, approval-gated JWT login, token refresh, admin user approval,
and Celery/fallback activation email dispatch.
"""

from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class AccountsAPITests(APITestCase):
    def setUp(self):
        self.register_url = reverse('auth-register')
        self.login_url = reverse('auth-login')
        self.refresh_url = reverse('auth-token-refresh')
        self.me_url = reverse('auth-me')
        self.pending_users_url = reverse('admin-pending-users')
        self.dashboard_url = reverse('admin-dashboard-stats')

        self.admin = User.objects.create_superuser(
            username='adminuser',
            email='admin@airbooking.local',
            password='AdminPassword123!',
            first_name='Admin',
            last_name='User',
        )

    def test_register_creates_pending_user_and_ignores_privilege_fields(self):
        payload = {
            'full_name': 'Jane Doe',
            'username': 'janedoe',
            'email': 'Jane.Doe@example.com',
            'password': 'StrongPassword123!',
            'confirm_password': 'StrongPassword123!',
            'approval_status': 'Approved',
            'is_staff': True,
        }
        response = self.client.post(self.register_url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        user = User.objects.get(username='janedoe')
        self.assertEqual(user.email, 'jane.doe@example.com')
        self.assertEqual(user.first_name, 'Jane')
        self.assertEqual(user.last_name, 'Doe')
        self.assertEqual(user.approval_status, User.ApprovalStatus.PENDING)
        self.assertFalse(user.is_staff)
        self.assertTrue(user.check_password('StrongPassword123!'))

    def test_register_allows_simple_8_char_password_matching_username_pattern(self):
        payload = {
            'first_name': 'Aarav',
            'last_name': 'Sharma',
            'username': 'aarav123',
            'email': 'aarav@example.com',
            'password': 'aarav123',
            'confirm_password': 'aarav123',
        }
        response = self.client.post(self.register_url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username='aarav123')
        self.assertEqual(user.first_name, 'Aarav')
        self.assertEqual(user.last_name, 'Sharma')
        self.assertEqual(user.approval_status, User.ApprovalStatus.PENDING)

    def test_register_rejects_duplicate_email_and_mismatched_passwords(self):
        User.objects.create_user(
            username='existing',
            email='taken@example.com',
            password='StrongPassword123!',
        )

        dup_email_resp = self.client.post(
            self.register_url,
            {
                'full_name': 'Someone Else',
                'username': 'newuser',
                'email': 'TAKEN@example.com',
                'password': 'StrongPassword123!',
                'confirm_password': 'StrongPassword123!',
            },
            format='json',
        )
        self.assertEqual(dup_email_resp.status_code, status.HTTP_400_BAD_REQUEST)

        mismatch_resp = self.client.post(
            self.register_url,
            {
                'full_name': 'Someone Else',
                'username': 'newuser2',
                'email': 'fresh@example.com',
                'password': 'StrongPassword123!',
                'confirm_password': 'DifferentPassword123!',
            },
            format='json',
        )
        self.assertEqual(mismatch_resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_pending_and_rejected_users_cannot_login(self):
        User.objects.create_user(
            username='pendinguser',
            email='pending@example.com',
            password='StrongPassword123!',
            approval_status=User.ApprovalStatus.PENDING,
        )
        User.objects.create_user(
            username='rejecteduser',
            email='rejected@example.com',
            password='StrongPassword123!',
            approval_status=User.ApprovalStatus.REJECTED,
        )

        pending_resp = self.client.post(
            self.login_url,
            {'identifier': 'pendinguser', 'password': 'StrongPassword123!'},
            format='json',
        )
        self.assertEqual(pending_resp.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn('pending', str(pending_resp.data).lower())

        rejected_resp = self.client.post(
            self.login_url,
            {'identifier': 'rejected@example.com', 'password': 'StrongPassword123!'},
            format='json',
        )
        self.assertEqual(rejected_resp.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn('rejected', str(rejected_resp.data).lower())

        invalid_resp = self.client.post(
            self.login_url,
            {'identifier': 'pendinguser', 'password': 'WrongPassword!'},
            format='json',
        )
        self.assertEqual(invalid_resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_approved_user_jwt_login_refresh_and_me(self):
        User.objects.create_user(
            username='approveduser',
            email='approved@example.com',
            password='StrongPassword123!',
            first_name='Approved',
            last_name='Traveler',
            approval_status=User.ApprovalStatus.APPROVED,
        )

        login_resp = self.client.post(
            self.login_url,
            {'identifier': 'approved@example.com', 'password': 'StrongPassword123!'},
            format='json',
        )
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK)
        self.assertIn('access', login_resp.data)
        self.assertIn('refresh', login_resp.data)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_resp.data['access']}")
        me_resp = self.client.get(self.me_url)
        self.assertEqual(me_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(me_resp.data['username'], 'approveduser')

        refresh_resp = self.client.post(
            self.refresh_url,
            {'refresh': login_resp.data['refresh']},
            format='json',
        )
        self.assertEqual(refresh_resp.status_code, status.HTTP_200_OK)
        self.assertIn('access', refresh_resp.data)

    def test_non_admin_cannot_access_admin_endpoints_or_approve_self(self):
        regular_user = User.objects.create_user(
            username='regularuser',
            email='regular@example.com',
            password='StrongPassword123!',
            approval_status=User.ApprovalStatus.APPROVED,
        )
        self.client.force_authenticate(user=regular_user)

        self.assertEqual(
            self.client.get(self.pending_users_url).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(reverse('admin-approve-user', args=[regular_user.pk])).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(self.dashboard_url).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
    def test_admin_can_list_approve_with_celery_fallback_and_reject_users(self):
        pending1 = User.objects.create_user(
            username='pending1',
            email='pending1@example.com',
            password='StrongPassword123!',
            first_name='Pending',
            last_name='One',
        )
        pending2 = User.objects.create_user(
            username='pending2',
            email='pending2@example.com',
            password='StrongPassword123!',
            first_name='Pending',
            last_name='Two',
        )

        self.client.force_authenticate(user=self.admin)

        list_resp = self.client.get(self.pending_users_url)
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_resp.data), 2)

        # Simulate Redis/Celery broker unavailable -> synchronous fallback sends activation email
        with patch('accounts.tasks.send_activation_email_task.delay', side_effect=ConnectionError('Redis down')):
            approve_resp = self.client.post(reverse('admin-approve-user', args=[pending1.pk]))

        self.assertEqual(approve_resp.status_code, status.HTTP_200_OK)
        pending1.refresh_from_db()
        self.assertEqual(pending1.approval_status, User.ApprovalStatus.APPROVED)
        self.assertEqual(approve_resp.data['notification']['mode'], 'sync_fallback')
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn(pending1.email, mail.outbox[0].to)

        # Reject second user
        reject_resp = self.client.post(reverse('admin-reject-user', args=[pending2.pk]))
        self.assertEqual(reject_resp.status_code, status.HTTP_200_OK)
        pending2.refresh_from_db()
        self.assertEqual(pending2.approval_status, User.ApprovalStatus.REJECTED)

        # Admin cannot approve themselves
        self_approve_resp = self.client.post(reverse('admin-approve-user', args=[self.admin.pk]))
        self.assertEqual(self_approve_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Dashboard stats reflect real DB counts
        stats_resp = self.client.get(self.dashboard_url)
        self.assertEqual(stats_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(stats_resp.data['total_users'], 2)
        self.assertEqual(stats_resp.data['approved_users'], 1)
        self.assertEqual(stats_resp.data['rejected_users'], 1)
        self.assertEqual(stats_resp.data['pending_users'], 0)

        # Admin user list & approval_status filter
        all_users_resp = self.client.get(reverse('admin-user-list'))
        self.assertEqual(all_users_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(all_users_resp.data), 2)

        approved_only_resp = self.client.get(
            reverse('admin-user-list'), {'approval_status': 'Approved'}
        )
        self.assertEqual(approved_only_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(approved_only_resp.data), 1)
        self.assertEqual(approved_only_resp.data[0]['username'], 'pending1')

    @override_settings(
        CELERY_TASK_ALWAYS_EAGER=True,
        EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    )
    def test_celery_eager_mode_and_token_refresh_blocks_rejected_user(self):
        user = User.objects.create_user(
            username='eageruser',
            email='eager@example.com',
            password='StrongPassword123!',
        )
        self.client.force_authenticate(user=self.admin)
        approve_resp = self.client.post(reverse('admin-approve-user', args=[user.pk]))
        self.assertEqual(approve_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(approve_resp.data['notification']['mode'], 'celery_eager')
        self.assertEqual(len(mail.outbox), 1)

        self.client.force_authenticate(user=None)
        login_resp = self.client.post(
            self.login_url,
            {'identifier': 'eageruser', 'password': 'StrongPassword123!'},
            format='json',
        )
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK)
        refresh_token = login_resp.data['refresh']

        # Admin rejects user after login -> refresh must be denied
        self.client.force_authenticate(user=self.admin)
        self.client.post(reverse('admin-reject-user', args=[user.pk]))
        self.client.force_authenticate(user=None)

        refresh_resp = self.client.post(
            self.refresh_url, {'refresh': refresh_token}, format='json'
        )
        self.assertEqual(refresh_resp.status_code, status.HTTP_403_FORBIDDEN)

        # Deactivated user cannot log in
        user.approval_status = User.ApprovalStatus.APPROVED
        user.is_active = False
        user.save()
        inactive_resp = self.client.post(
            self.login_url,
            {'identifier': 'eageruser', 'password': 'StrongPassword123!'},
            format='json',
        )
        self.assertEqual(inactive_resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_register_blocks_common_and_numeric_only_passwords(self):
        for bad_password in ('12345678', 'password'):
            resp = self.client.post(
                self.register_url,
                {
                    'first_name': 'Test',
                    'last_name': 'User',
                    'username': f'user_{bad_password}',
                    'email': f'{bad_password}@example.com',
                    'password': bad_password,
                    'confirm_password': bad_password,
                },
                format='json',
            )
            self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
