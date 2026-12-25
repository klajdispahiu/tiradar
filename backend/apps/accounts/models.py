import uuid
from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """
    Custom Tiradar user model.
    Uses a UUID primary key (prevents sequential ID scraping) and requires a
    unique email while keeping `username` as the user's public community handle.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)

    def __str__(self) -> str:
        return self.username


class UserProfile(models.Model):
    """
    Community-facing profile and notification preferences for a Tiradar user.
    Separated from authentication fields on User to keep concerns clean.
    """

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    display_name = models.CharField(max_length=80, blank=True)
    bio = models.TextField(max_length=300, blank=True)

    # Used later in Phase 5 to weight community verification reliability
    reputation_score = models.IntegerField(default=0)

    # Notification preferences (prevents notification fatigue)
    notifications_enabled = models.BooleanField(default=True)
    quiet_hours_start = models.TimeField(null=True, blank=True)
    quiet_hours_end = models.TimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"Profile({self.user.username})"