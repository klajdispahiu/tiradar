import uuid
from datetime import timedelta

from django.conf import settings
from django.contrib.gis.db import models
from django.utils import timezone


class ReportCategory(models.Model):
    """
    Data-driven policy table for civic report types.
    Controls freshness rules, proximity radii, and Waze-style verification prompts
    without hardcoding category logic across the codebase.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=80, unique=True)
    description = models.TextField(blank=True)

    # Visual styling hints for the mobile map
    icon = models.CharField(max_length=50, default="map-pin")
    color = models.CharField(max_length=7, default="#EF4444")  # Hex color

    # Category-specific freshness & verification policies
    default_ttl_minutes = models.PositiveIntegerField(
        default=1440,
        help_text="How long a report stays fresh without a new confirmation (e.g., 15 for bus, 20160 for pothole).",
    )
    verification_radius_meters = models.PositiveIntegerField(
        default=150,
        help_text="Max distance in meters for nearby users to be eligible to verify this category.",
    )
    verification_prompt = models.CharField(
        max_length=160,
        default="Is this reported issue still there?",
        help_text="Prompt shown in interactive confirmation cards and push notifications.",
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "Report categories"

    def __str__(self) -> str:
        return self.name


class Neighborhood(models.Model):
    """
    Named areas of Tirana (e.g., Blloku, Komuna e Parisit) used for local feeds,
    area subscriptions, and fallback notification targeting.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=100, unique=True)
    city = models.CharField(max_length=80, default="Tirana")

    # Center point (SRID 4326 GPS coordinates, meter-based geography)
    center = models.PointField(srid=4326, geography=True)
    # Optional polygon boundary for exact point-in-neighborhood lookups later
    boundary = models.PolygonField(srid=4326, geography=True, null=True, blank=True)

    class Meta:
        ordering = ["city", "name"]
        constraints = [
            models.UniqueConstraint(fields=["city", "name"], name="unique_city_neighborhood")
        ]

    def __str__(self) -> str:
        return f"{self.name}, {self.city}"


class Report(models.Model):
    """
    Core spatial civic report on Tiradar's map.
    """

    class Status(models.TextChoices):
        PENDING_REVIEW = "PENDING_REVIEW", "Pending Review"
        ACTIVE = "ACTIVE", "Active"
        CONFIRMED = "CONFIRMED", "Confirmed"
        DISPUTED = "DISPUTED", "Disputed"
        RESOLVED = "RESOLVED", "Resolved"
        EXPIRED = "EXPIRED", "Expired"

    class Severity(models.TextChoices):
        LOW = "LOW", "Low"
        MEDIUM = "MEDIUM", "Medium"
        HIGH = "HIGH", "High"
        CRITICAL = "CRITICAL", "Critical"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="reports",
    )
    category = models.ForeignKey(
        ReportCategory,
        on_delete=models.PROTECT,
        related_name="reports",
    )
    neighborhood = models.ForeignKey(
        Neighborhood,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reports",
    )

    title = models.CharField(max_length=140)
    description = models.TextField(blank=True)

    # Spatial location with automatic PostGIS GiST index
    location = models.PointField(srid=4326, geography=True)
    address_label = models.CharField(
        max_length=255,
        blank=True,
        help_text="Human-readable landmark or street name (e.g., Rruga Ismail Qemali).",
    )

    severity = models.CharField(
        max_length=16,
        choices=Severity.choices,
        default=Severity.MEDIUM,
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )

    # Verification summary counters (full audit history added in Phase 5)
    confirmation_count = models.PositiveIntegerField(default=0)
    dispute_count = models.PositiveIntegerField(default=0)
    confidence_score = models.FloatField(default=0.5)

    # Transparency: distinguish crowdsourced sightings from any official feeds
    is_crowdsourced = models.BooleanField(default=True)

    expires_at = models.DateTimeField(db_index=True)
    last_confirmed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "expires_at"]),
            models.Index(fields=["category", "status"]),
            models.Index(fields=["-created_at"]),
        ]

    def save(self, *args, **kwargs):
        # Automatically compute initial expiry from the category's freshness policy
        if self.expires_at is None and self.category_id:
            self.expires_at = timezone.now() + timedelta(
                minutes=self.category.default_ttl_minutes
            )
        super().save(*args, **kwargs)

    @property
    def is_fresh(self) -> bool:
        return (
            self.status in (self.Status.ACTIVE, self.Status.CONFIRMED)
            and timezone.now() < self.expires_at
        )

    @property
    def latitude(self) -> float:
        return self.location.y

    @property
    def longitude(self) -> float:
        return self.location.x

    def __str__(self) -> str:
        return f"[{self.status}] {self.title}"

class ReportPhoto(models.Model):
    """Photo evidence attached to a civic report."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    report = models.ForeignKey(
        Report,
        on_delete=models.CASCADE,
        related_name="photos",
    )
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="uploaded_report_photos",
    )
    image = models.ImageField(upload_to="reports/%Y/%m/")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self) -> str:
        return f"Photo {self.id} for {self.report_id}"