from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from apps.accounts.models import User, UserProfile


class UserProfileInline(admin.StackedInline):
    model = UserProfile
    can_delete = False
    verbose_name_plural = "Profile"


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ("username", "email", "is_staff", "is_active", "date_joined")
    search_fields = ("username", "email")

    def get_inlines(self, request, obj=None):
        # Only show the profile inline when editing an existing user,
        # because our post_save signal creates the profile automatically on add.
        return [UserProfileInline] if obj else []