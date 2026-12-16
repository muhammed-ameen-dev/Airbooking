"""
Django Admin configuration for the custom User model.
"""

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = (
        'username',
        'email',
        'first_name',
        'last_name',
        'approval_status',
        'is_staff',
        'is_active',
        'date_joined',
    )
    list_filter = ('approval_status', 'is_staff', 'is_superuser', 'is_active', 'date_joined')
    search_fields = ('username', 'email', 'first_name', 'last_name')
    ordering = ('-date_joined',)

    fieldsets = BaseUserAdmin.fieldsets + (
        ('Approval Workflow', {'fields': ('approval_status',)}),
    )
    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        (
            'Profile & Approval',
            {
                'classes': ('wide',),
                'fields': ('first_name', 'last_name', 'email', 'approval_status'),
            },
        ),
    )
