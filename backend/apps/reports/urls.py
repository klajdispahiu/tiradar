from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.reports.views import (
    MapReportListView,
    NeighborhoodViewSet,
    ReportCategoryViewSet,
    ReportViewSet,
)

router = DefaultRouter()
router.register("categories", ReportCategoryViewSet, basename="category")
router.register("neighborhoods", NeighborhoodViewSet, basename="neighborhood")
router.register("reports", ReportViewSet, basename="report")

urlpatterns = [
    path("map/reports/", MapReportListView.as_view(), name="map-reports"),
    path("", include(router.urls)),
]