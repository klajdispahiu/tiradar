from django.contrib.gis import admin

from apps.reports.models import Neighborhood, Report, ReportCategory


@admin.register(ReportCategory)
class ReportCategoryAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "slug",
        "default_ttl_minutes",
        "verification_radius_meters",
        "is_active",
    )
    list_filter = ("is_active",)
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Neighborhood)
class NeighborhoodAdmin(admin.GISModelAdmin):
    list_display = ("name", "city", "slug")
    list_filter = ("city",)
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Report)
class ReportAdmin(admin.GISModelAdmin):
    list_display = (
        "title",
        "category",
        "neighborhood",
        "status",
        "severity",
        "confirmation_count",
        "expires_at",
        "created_at",
    )
    list_filter = ("status", "severity", "category", "neighborhood")
    search_fields = ("title", "description", "address_label")
    readonly_fields = ("created_at", "updated_at")