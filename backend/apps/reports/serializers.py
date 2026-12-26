from django.contrib.gis.db.models.functions import Distance
from django.contrib.gis.geos import Point
from django.contrib.gis.measure import D
from rest_framework import serializers

from apps.reports.models import Neighborhood, Report, ReportCategory, ReportPhoto

MAX_PHOTO_SIZE_BYTES = 8 * 1024 * 1024  # 8 MB


class ReportPhotoSerializer(serializers.ModelSerializer):
    url = serializers.ImageField(source="image", read_only=True)
    uploaded_by_username = serializers.CharField(
        source="uploaded_by.username", read_only=True, default=None
    )

    class Meta:
        model = ReportPhoto
        fields = ("id", "url", "image", "uploaded_by_username", "created_at")
        read_only_fields = ("id", "url", "uploaded_by_username", "created_at")
        extra_kwargs = {"image": {"write_only": True}}

    def validate_image(self, image):
        if image.size > MAX_PHOTO_SIZE_BYTES:
            raise serializers.ValidationError("Image must be 8 MB or smaller.")
        return image


class ReportCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ReportCategory
        fields = (
            "id",
            "name",
            "slug",
            "description",
            "icon",
            "color",
            "default_ttl_minutes",
            "verification_radius_meters",
            "verification_prompt",
        )


class NeighborhoodSerializer(serializers.ModelSerializer):
    latitude = serializers.FloatField(source="center.y", read_only=True)
    longitude = serializers.FloatField(source="center.x", read_only=True)

    class Meta:
        model = Neighborhood
        fields = ("id", "name", "slug", "city", "latitude", "longitude")


class ReportSerializer(serializers.ModelSerializer):
    """
    Full serializer for creating, viewing, and updating civic reports.
    Accepts explicit latitude/longitude and converts them safely into a PostGIS Point.
    """

    reporter_username = serializers.CharField(source="reporter.username", read_only=True)
    category = ReportCategorySerializer(read_only=True)
    category_slug = serializers.SlugRelatedField(
        source="category",
        slug_field="slug",
        queryset=ReportCategory.objects.filter(is_active=True),
        write_only=True,
    )
    neighborhood = NeighborhoodSerializer(read_only=True)
    neighborhood_slug = serializers.SlugRelatedField(
        source="neighborhood",
        slug_field="slug",
        queryset=Neighborhood.objects.all(),
        write_only=True,
        required=False,
        allow_null=True,
    )
    photos = ReportPhotoSerializer(many=True, read_only=True)

    latitude = serializers.FloatField(min_value=-90.0, max_value=90.0)
    longitude = serializers.FloatField(min_value=-180.0, max_value=180.0)
    is_fresh = serializers.BooleanField(read_only=True)

    class Meta:
        model = Report
        fields = (
            "id",
            "reporter_username",
            "category",
            "category_slug",
            "neighborhood",
            "neighborhood_slug",
            "title",
            "description",
            "latitude",
            "longitude",
            "address_label",
            "severity",
            "status",
            "confirmation_count",
            "dispute_count",
            "confidence_score",
            "is_crowdsourced",
            "is_fresh",
            "expires_at",
            "last_confirmed_at",
            "photos",
            "created_at",
            "updated_at",
        )
        # Prevent clients from forging verification stats, expiry, or official status
        read_only_fields = (
            "id",
            "reporter_username",
            "status",
            "confirmation_count",
            "dispute_count",
            "confidence_score",
            "is_crowdsourced",
            "is_fresh",
            "expires_at",
            "last_confirmed_at",
            "photos",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs: dict) -> dict:
        has_lat = "latitude" in attrs
        has_lon = "longitude" in attrs
        if has_lat != has_lon:
            raise serializers.ValidationError(
                "Both latitude and longitude must be provided together."
            )
        return attrs

    def _find_nearest_neighborhood(self, point: Point):
        """Auto-match a Tirana neighborhood within 3km if none was explicitly chosen."""
        return (
            Neighborhood.objects.filter(center__dwithin=(point, D(m=3000)))
            .annotate(dist=Distance("center", point))
            .order_by("dist")
            .first()
        )

    def create(self, validated_data: dict) -> Report:
        lat = validated_data.pop("latitude")
        lon = validated_data.pop("longitude")
        # PostGIS Point order is always (longitude, latitude)
        point = Point(lon, lat, srid=4326)
        validated_data["location"] = point

        if validated_data.get("neighborhood") is None:
            validated_data["neighborhood"] = self._find_nearest_neighborhood(point)

        return super().create(validated_data)

    def update(self, instance: Report, validated_data: dict) -> Report:
        lat = validated_data.pop("latitude", None)
        lon = validated_data.pop("longitude", None)
        if lat is not None and lon is not None:
            validated_data["location"] = Point(lon, lat, srid=4326)
        return super().update(instance, validated_data)


class MapReportPinSerializer(serializers.ModelSerializer):
    """
    Lightweight payload designed for rendering fast map markers in React Native.
    Omits long descriptions and includes PostGIS distance_meters when queried by location.
    """

    category_slug = serializers.CharField(source="category.slug", read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True)
    category_icon = serializers.CharField(source="category.icon", read_only=True)
    category_color = serializers.CharField(source="category.color", read_only=True)
    neighborhood_name = serializers.CharField(
        source="neighborhood.name", read_only=True, default=None
    )
    latitude = serializers.FloatField(read_only=True)
    longitude = serializers.FloatField(read_only=True)
    is_fresh = serializers.BooleanField(read_only=True)
    distance_meters = serializers.SerializerMethodField()

    class Meta:
        model = Report
        fields = (
            "id",
            "title",
            "category_slug",
            "category_name",
            "category_icon",
            "category_color",
            "neighborhood_name",
            "latitude",
            "longitude",
            "severity",
            "status",
            "confirmation_count",
            "confidence_score",
            "is_fresh",
            "distance_meters",
            "created_at",
            "expires_at",
        )

    def get_distance_meters(self, obj: Report) -> float | None:
        distance = getattr(obj, "distance", None)
        return round(distance.m, 1) if distance is not None else None