from django.contrib.gis.db.models.functions import Distance
from django.contrib.gis.geos import Point
from django.contrib.gis.measure import D
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response

from apps.reports.models import Neighborhood, Report, ReportCategory
from apps.reports.permissions import IsReporterOrReadOnly
from apps.reports.serializers import (
    MapReportPinSerializer,
    NeighborhoodSerializer,
    ReportCategorySerializer,
    ReportSerializer,
    ReportPhotoSerializer,
)

DEFAULT_RADIUS_METERS = 2000
MIN_RADIUS_METERS = 50
MAX_RADIUS_METERS = 20000


class ReportCategoryViewSet(viewsets.ReadOnlyModelViewSet):
    """Public list & detail of active civic report categories."""

    queryset = ReportCategory.objects.filter(is_active=True)
    serializer_class = ReportCategorySerializer
    permission_classes = [AllowAny]
    lookup_field = "slug"
    pagination_class = None  # Small fixed catalog (~8 items)


class NeighborhoodViewSet(viewsets.ReadOnlyModelViewSet):
    """Public list & detail of Tirana neighborhoods."""

    queryset = Neighborhood.objects.all()
    serializer_class = NeighborhoodSerializer
    permission_classes = [AllowAny]
    lookup_field = "slug"
    pagination_class = None


class ReportViewSet(viewsets.ModelViewSet):
    """
    Full CRUD API for civic reports.
    Supports filtering by ?category=<slug>, ?neighborhood=<slug>, and ?status=<STATUS>.
    """

    serializer_class = ReportSerializer
    permission_classes = [IsReporterOrReadOnly]

    def get_queryset(self):
        queryset = (
            Report.objects.select_related("category", "neighborhood", "reporter")
            .prefetch_related("photos__uploaded_by")
            .exclude(status=Report.Status.PENDING_REVIEW)
        )

        category = self.request.query_params.get("category")
        if category:
            queryset = queryset.filter(category__slug=category)

        neighborhood = self.request.query_params.get("neighborhood")
        if neighborhood:
            queryset = queryset.filter(neighborhood__slug=neighborhood)

        status_param = self.request.query_params.get("status")
        if status_param:
            queryset = queryset.filter(status=status_param.upper())

        return queryset

    def perform_create(self, serializer):
        # Always bind reporter from the verified JWT user, never from request JSON
        serializer.save(reporter=self.request.user)

    @action(
        detail=True,
        methods=["post"],
        url_path="photos",
        parser_classes=[MultiPartParser, FormParser],
    )
    def upload_photo(self, request, pk=None):
        report = self.get_object()
        serializer = ReportPhotoSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save(report=report, uploaded_by=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


@extend_schema(
    summary="Fetch lightweight map pins (supports PostGIS nearby radius search)",
    parameters=[
        OpenApiParameter("lat", OpenApiTypes.FLOAT, description="Center latitude (e.g., 41.3275)"),
        OpenApiParameter("lon", OpenApiTypes.FLOAT, description="Center longitude (e.g., 19.8187)"),
        OpenApiParameter(
            "radius",
            OpenApiTypes.INT,
            description=f"Search radius in meters ({MIN_RADIUS_METERS}–{MAX_RADIUS_METERS}, default {DEFAULT_RADIUS_METERS})",
        ),
        OpenApiParameter("category", OpenApiTypes.STR, description="Filter by category slug (e.g., road-hazard)"),
        OpenApiParameter("include_resolved", OpenApiTypes.BOOL, description="Include recently resolved reports"),
    ],
)
class MapReportListView(generics.ListAPIView):
    """
    Optimized spatial endpoint for Tiradar's interactive map.
    When `lat` and `lon` are supplied, uses PostGIS ST_DWithin (GiST index)
    to return fresh reports within `radius` meters, sorted closest-first.
    """

    serializer_class = MapReportPinSerializer
    permission_classes = [AllowAny]
    pagination_class = None

    def get_queryset(self):
        now = timezone.now()
        include_resolved = (
            self.request.query_params.get("include_resolved", "false").lower() == "true"
        )

        visible_statuses = [
            Report.Status.ACTIVE,
            Report.Status.CONFIRMED,
            Report.Status.DISPUTED,
        ]
        if include_resolved:
            visible_statuses.append(Report.Status.RESOLVED)

        queryset = (
            Report.objects.select_related("category", "neighborhood")
            .filter(status__in=visible_statuses)
        )

        # Hide expired reports automatically (unless viewing resolved history)
        if not include_resolved:
            queryset = queryset.filter(expires_at__gt=now)

        category = self.request.query_params.get("category")
        if category:
            queryset = queryset.filter(category__slug=category)

        lat_raw = self.request.query_params.get("lat")
        lon_raw = self.request.query_params.get("lon")

        if lat_raw is not None or lon_raw is not None:
            if lat_raw is None or lon_raw is None:
                raise ValidationError("Both 'lat' and 'lon' query parameters are required together.")
            try:
                lat = float(lat_raw)
                lon = float(lon_raw)
            except ValueError as exc:
                raise ValidationError("'lat' and 'lon' must be valid numbers.") from exc

            if not (-90.0 <= lat <= 90.0) or not (-180.0 <= lon <= 180.0):
                raise ValidationError("Coordinates out of valid range (lat: -90..90, lon: -180..180).")

            radius_raw = self.request.query_params.get("radius", str(DEFAULT_RADIUS_METERS))
            try:
                radius = int(radius_raw)
            except ValueError as exc:
                raise ValidationError("'radius' must be an integer in meters.") from exc

            if not (MIN_RADIUS_METERS <= radius <= MAX_RADIUS_METERS):
                raise ValidationError(
                    f"'radius' must be between {MIN_RADIUS_METERS} and {MAX_RADIUS_METERS} meters."
                )

            user_point = Point(lon, lat, srid=4326)
            queryset = (
                queryset.filter(location__dwithin=(user_point, D(m=radius)))
                .annotate(distance=Distance("location", user_point))
                .order_by("distance")
            )

        # Safety cap so a single map call can never dump unlimited rows
        return queryset[:200]