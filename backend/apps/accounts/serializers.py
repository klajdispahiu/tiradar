from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from apps.accounts.models import UserProfile

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    """Validates new user signups and safely hashes the password."""

    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ("id", "username", "email", "password", "password_confirm")
        read_only_fields = ("id",)

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return normalized

    def validate_username(self, value: str) -> str:
        cleaned = value.strip()
        if User.objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError("This username is already taken.")
        return cleaned

    def validate(self, attrs: dict) -> dict:
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError(
                {"password_confirm": "Passwords do not match."}
            )
        # Run Django's built-in password strength validators
        validate_password(attrs["password"])
        return attrs

    def create(self, validated_data: dict):
        validated_data.pop("password_confirm")
        # create_user() hashes the password; never use User.objects.create() here!
        return User.objects.create_user(
            username=validated_data["username"],
            email=validated_data["email"],
            password=validated_data["password"],
        )


class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = (
            "display_name",
            "bio",
            "reputation_score",
            "notifications_enabled",
            "quiet_hours_start",
            "quiet_hours_end",
        )
        # Users must never be able to edit their own verification trust score
        read_only_fields = ("reputation_score",)


class MeSerializer(serializers.ModelSerializer):
    """Returns the authenticated user along with their nested profile."""

    profile = UserProfileSerializer()

    class Meta:
        model = User
        fields = ("id", "username", "email", "date_joined", "profile")
        read_only_fields = ("id", "username", "email", "date_joined")

    def update(self, instance, validated_data: dict):
        profile_data = validated_data.pop("profile", None)
        if profile_data is not None:
            profile = instance.profile
            for attr, value in profile_data.items():
                setattr(profile, attr, value)
            profile.save()
        return instance