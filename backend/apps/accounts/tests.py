import pytest
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework.test import APIClient

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
def test_user_can_register_and_profile_is_created(api_client):
    response = api_client.post(
        reverse("auth-register"),
        data={
            "username": "klajdi_tr",
            "email": "Klajdi@Example.com",
            "password": "StrongTiranaPassword2026!",
            "password_confirm": "StrongTiranaPassword2026!",
        },
        format="json",
    )

    assert response.status_code == 201
    user = User.objects.get(username="klajdi_tr")
    # Email should be normalized to lowercase and password must be hashed
    assert user.email == "klajdi@example.com"
    assert user.password != "StrongTiranaPassword2026!"
    assert user.check_password("StrongTiranaPassword2026!")
    # Auto-created by our Milestone 1.3 signal
    assert user.profile.reputation_score == 0
    assert user.profile.notifications_enabled is True


@pytest.mark.django_db
def test_register_rejects_mismatched_passwords_and_duplicate_email(api_client):
    User.objects.create_user(
        username="existing_user",
        email="taken@example.com",
        password="StrongTiranaPassword2026!",
    )

    bad_match = api_client.post(
        reverse("auth-register"),
        data={
            "username": "new_user",
            "email": "new@example.com",
            "password": "StrongTiranaPassword2026!",
            "password_confirm": "DifferentPassword2026!",
        },
        format="json",
    )
    assert bad_match.status_code == 400
    assert "password_confirm" in bad_match.data

    duplicate_email = api_client.post(
        reverse("auth-register"),
        data={
            "username": "another_user",
            "email": "TAKEN@example.com",  # Case-insensitive duplicate
            "password": "StrongTiranaPassword2026!",
            "password_confirm": "StrongTiranaPassword2026!",
        },
        format="json",
    )
    assert duplicate_email.status_code == 400
    assert "email" in duplicate_email.data


@pytest.mark.django_db
def test_jwt_login_refresh_and_protected_me_endpoint(api_client):
    User.objects.create_user(
        username="tirana_citizen",
        email="citizen@tiradar.al",
        password="StrongTiranaPassword2026!",
    )

    # 1. Unauthenticated access to /api/auth/me/ must be rejected
    unauth_response = api_client.get(reverse("auth-me"))
    assert unauth_response.status_code == 401

    # 2. Log in to receive JWT access + refresh tokens
    login_response = api_client.post(
        reverse("auth-login"),
        data={
            "username": "tirana_citizen",
            "password": "StrongTiranaPassword2026!",
        },
        format="json",
    )
    assert login_response.status_code == 200
    access_token = login_response.data["access"]
    refresh_token = login_response.data["refresh"]

    # 3. Refresh token returns a fresh access token
    refresh_response = api_client.post(
        reverse("auth-refresh"),
        data={"refresh": refresh_token},
        format="json",
    )
    assert refresh_response.status_code == 200
    assert "access" in refresh_response.data

    # 4. Authenticated GET /api/auth/me/ returns user + profile
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_token}")
    me_response = api_client.get(reverse("auth-me"))
    assert me_response.status_code == 200
    assert me_response.data["username"] == "tirana_citizen"
    assert me_response.data["profile"]["reputation_score"] == 0


@pytest.mark.django_db
def test_user_can_update_profile_but_cannot_hack_reputation_score(api_client):
    user = User.objects.create_user(
        username="blloku_watcher",
        email="blloku@tiradar.al",
        password="StrongTiranaPassword2026!",
    )
    api_client.force_authenticate(user=user)

    patch_response = api_client.patch(
        reverse("auth-me"),
        data={
            "profile": {
                "display_name": "Blloku Watcher",
                "bio": "Reporting potholes around Rruga Ismail Qemali.",
                "notifications_enabled": False,
                "reputation_score": 99999,  # Attempted exploit!
            }
        },
        format="json",
    )

    assert patch_response.status_code == 200
    user.profile.refresh_from_db()
    assert user.profile.display_name == "Blloku Watcher"
    assert user.profile.notifications_enabled is False
    # Reputation score must remain untouched
    assert user.profile.reputation_score == 0