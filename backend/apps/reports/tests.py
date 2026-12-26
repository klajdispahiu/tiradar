from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from django.contrib.gis.geos import Point
from django.core.management import call_command
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.reports.models import Report, ReportCategory

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def seeded_tirana(db):
    """Run our seed_tirana command inside the temporary pytest database."""
    call_command("seed_tirana")


@pytest.fixture
def reporter(db):
    return User.objects.create_user(
        username="tirana_reporter",
        email="reporter@tiradar.al",
        password="StrongPassword2026!",
    )


@pytest.fixture
def other_user(db):
    return User.objects.create_user(
        username="other_citizen",
        email="other@tiradar.al",
        password="StrongPassword2026!",
    )


@pytest.mark.django_db
def test_create_report_auto_detects_blloku_and_sets_expiry(api_client, seeded_tirana, reporter):
    # Unauthenticated creation must be rejected
    anon = api_client.post(reverse("report-list"), data={}, format="json")
    assert anon.status_code == 401

    api_client.force_authenticate(user=reporter)
    response = api_client.post(
        reverse("report-list"),
        data={
            "category_slug": "road-hazard",
            "title": "Deep pothole near Wilson Square",
            "description": "Dangerous for bicycles and scooters at night.",
            "latitude": 41.3202,
            "longitude": 19.8145,
            "address_label": "Rruga Ismail Qemali",
            "severity": "HIGH",
            # Attempt to spoof status & confirmations (should be ignored!)
            "status": "CONFIRMED",
            "confirmation_count": 99,
        },
        format="json",
    )

    assert response.status_code == 201
    data = response.data
    assert data["reporter_username"] == "tirana_reporter"
    assert data["category"]["slug"] == "road-hazard"
    assert data["neighborhood"]["slug"] == "blloku"  # Auto-matched by PostGIS!
    assert data["status"] == "ACTIVE"
    assert data["confirmation_count"] == 0
    assert data["is_fresh"] is True


@pytest.mark.django_db
def test_only_original_reporter_can_edit_or_delete_report(
    api_client, seeded_tirana, reporter, other_user
):
    category = ReportCategory.objects.get(slug="road-hazard")
    report = Report.objects.create(
        reporter=reporter,
        category=category,
        title="Broken manhole cover",
        location=Point(19.8187, 41.3275, srid=4326),
    )

    detail_url = reverse("report-detail", args=[report.id])

    # Another regular user cannot edit or delete someone else's report
    api_client.force_authenticate(user=other_user)
    forbidden_patch = api_client.patch(detail_url, data={"title": "Hacked"}, format="json")
    assert forbidden_patch.status_code == 403
    forbidden_delete = api_client.delete(detail_url)
    assert forbidden_delete.status_code == 403

    # Original reporter CAN update their own report
    api_client.force_authenticate(user=reporter)
    allowed_patch = api_client.patch(
        detail_url, data={"title": "Updated: Broken manhole cover"}, format="json"
    )
    assert allowed_patch.status_code == 200
    assert allowed_patch.data["title"] == "Updated: Broken manhole cover"


@pytest.mark.django_db
def test_map_endpoint_filters_by_postgis_radius_and_hides_expired(
    api_client, seeded_tirana, reporter
):
    road_cat = ReportCategory.objects.get(slug="road-hazard")
    bus_cat = ReportCategory.objects.get(slug="public-transit")

    # 1. Fresh pothole in Blloku (~898m from Skanderbeg Square)
    blloku_report = Report.objects.create(
        reporter=reporter,
        category=road_cat,
        title="Pothole in Blloku",
        location=Point(19.8147, 41.3200, srid=4326),
    )

    # 2. Fresh pothole in Astir (~3,070m from Skanderbeg Square — outside 1km!)
    Report.objects.create(
        reporter=reporter,
        category=road_cat,
        title="Roadwork in Astir",
        location=Point(19.7820, 41.3250, srid=4326),
    )

    # 3. Expired bus sighting RIGHT AT Skanderbeg Square (0m away, but expired 20m ago!)
    Report.objects.create(
        reporter=reporter,
        category=bus_cat,
        title="Bus Line 4 arrived",
        location=Point(19.8187, 41.3275, srid=4326),
        expires_at=timezone.now() - timedelta(minutes=20),
    )

    # Query 1,000m around Skanderbeg Square (41.3275, 19.8187)
    response = api_client.get(
        reverse("map-reports"),
        {"lat": 41.3275, "lon": 19.8187, "radius": 1000},
    )

    assert response.status_code == 200
    assert len(response.data) == 1
    pin = response.data[0]
    assert pin["id"] == str(blloku_report.id)
    assert 850 <= pin["distance_meters"] <= 950  # ~897.8m!


@pytest.mark.django_db
def test_map_endpoint_rejects_invalid_coordinates_and_radius(api_client, seeded_tirana):
    url = reverse("map-reports")

    # Missing lon when lat is provided
    assert api_client.get(url, {"lat": 41.3275}).status_code == 400
    # Non-numeric coordinates
    assert api_client.get(url, {"lat": "tirana", "lon": 19.8187}).status_code == 400
    # Out-of-bounds latitude
    assert api_client.get(url, {"lat": 120.0, "lon": 19.8187}).status_code == 400
    # Radius exceeding our 20km cap
    assert api_client.get(url, {"lat": 41.3275, "lon": 19.8187, "radius": 999999}).status_code == 400

@pytest.mark.django_db
def test_only_owner_can_upload_report_photo(
    api_client, seeded_tirana, reporter, other_user, settings, tmp_path
):
    from io import BytesIO
    from django.core.files.uploadedfile import SimpleUploadedFile
    from PIL import Image

    settings.MEDIA_ROOT = tmp_path

    category = ReportCategory.objects.get(slug="road-hazard")
    report = Report.objects.create(
        reporter=reporter,
        category=category,
        title="Cracked pavement",
        location=Point(19.8147, 41.3200, srid=4326),
    )

    def make_test_image():
        buf = BytesIO()
        Image.new("RGB", (12, 12), color="teal").save(buf, format="JPEG")
        return SimpleUploadedFile("test.jpg", buf.getvalue(), content_type="image/jpeg")

    upload_url = reverse("report-upload-photo", args=[report.id])

    # Non-owner must be blocked with 403
    api_client.force_authenticate(user=other_user)
    denied = api_client.post(upload_url, {"image": make_test_image()}, format="multipart")
    assert denied.status_code == 403

    # Original reporter can upload and see the photo inside report detail
    api_client.force_authenticate(user=reporter)
    allowed = api_client.post(upload_url, {"image": make_test_image()}, format="multipart")
    assert allowed.status_code == 201
    assert "url" in allowed.data

    detail = api_client.get(reverse("report-detail", args=[report.id]))
    assert detail.status_code == 200
    assert len(detail.data["photos"]) == 1