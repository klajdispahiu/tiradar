from django.contrib.gis.geos import Point
from django.core.management.base import BaseCommand

from apps.reports.models import Neighborhood, ReportCategory

INITIAL_CATEGORIES = [
    {
        "slug": "road-hazard",
        "name": "Road Hazard",
        "description": "Potholes, damaged asphalt, debris, or dangerous road sections.",
        "icon": "alert-triangle",
        "color": "#EF4444",
        "default_ttl_minutes": 20160,  # 14 days
        "verification_radius_meters": 150,
        "verification_prompt": "There is a reported road hazard near you. Is it still there?",
    },
    {
        "slug": "traffic",
        "name": "Traffic",
        "description": "Heavy congestion, blocked streets, or temporary road closures.",
        "icon": "car",
        "color": "#F97316",
        "default_ttl_minutes": 90,  # 1.5 hours
        "verification_radius_meters": 250,
        "verification_prompt": "Is traffic still congested or blocked here?",
    },
    {
        "slug": "public-transit",
        "name": "Public Transportation",
        "description": "Crowdsourced bus arrivals, delays, or crowded stops.",
        "icon": "bus",
        "color": "#3B82F6",
        "default_ttl_minutes": 15,  # Highly time-sensitive!
        "verification_radius_meters": 75,
        "verification_prompt": "Is this reported bus currently at the station?",
    },
    {
        "slug": "waste-management",
        "name": "Waste Management",
        "description": "Overflowing bins, uncollected garbage, or illegal dumping.",
        "icon": "trash-2",
        "color": "#84CC16",
        "default_ttl_minutes": 2880,  # 2 days
        "verification_radius_meters": 120,
        "verification_prompt": "Is the garbage container here still overflowing?",
    },
    {
        "slug": "infrastructure",
        "name": "Infrastructure",
        "description": "Broken streetlights, damaged sidewalks, or public benches.",
        "icon": "wrench",
        "color": "#8B5CF6",
        "default_ttl_minutes": 20160,  # 14 days
        "verification_radius_meters": 150,
        "verification_prompt": "Is this reported infrastructure problem still unresolved?",
    },
    {
        "slug": "accessibility",
        "name": "Accessibility",
        "description": "Blocked ramps, damaged crosswalks, or obstructed sidewalks.",
        "icon": "accessibility",
        "color": "#EC4899",
        "default_ttl_minutes": 4320,  # 3 days
        "verification_radius_meters": 100,
        "verification_prompt": "Is this pedestrian crossing or sidewalk still obstructed?",
    },
    {
        "slug": "utilities",
        "name": "Utilities",
        "description": "Water leaks, power outages, or exposed cables.",
        "icon": "zap",
        "color": "#EAB308",
        "default_ttl_minutes": 720,  # 12 hours
        "verification_radius_meters": 200,
        "verification_prompt": "Is this reported water or electricity issue still ongoing?",
    },
    {
        "slug": "community-update",
        "name": "Community Update",
        "description": "Local events, street markets, or helpful neighborhood notices.",
        "icon": "megaphone",
        "color": "#14B8A6",
        "default_ttl_minutes": 1440,  # 24 hours
        "verification_radius_meters": 250,
        "verification_prompt": "Is this local community update still active?",
    },
]

# Remember PostGIS coordinate order: Point(longitude, latitude, srid=4326)
TIRANA_NEIGHBORHOODS = [
    ("qendra", "Qendra", 19.8187, 41.3275),
    ("blloku", "Blloku", 19.8147, 41.3200),
    ("komuna-e-parisit", "Komuna e Parisit", 19.8058, 41.3156),
    ("pazari-i-ri", "Pazari i Ri", 19.8256, 41.3292),
    ("21-dhjetori", "21 Dhjetori", 19.8045, 41.3258),
    ("astir", "Astir", 19.7820, 41.3250),
    ("don-bosko", "Don Bosko", 19.8020, 41.3385),
    ("ali-demi", "Ali Demi", 19.8355, 41.3228),
]


class Command(BaseCommand):
    help = "Seed initial Tiradar report categories and Tirana neighborhoods (idempotent)."

    def handle(self, *args, **options):
        cat_created = 0
        for item in INITIAL_CATEGORIES:
            _, created = ReportCategory.objects.update_or_create(
                slug=item["slug"],
                defaults=item,
            )
            cat_created += int(created)

        nb_created = 0
        for slug, name, lon, lat in TIRANA_NEIGHBORHOODS:
            _, created = Neighborhood.objects.update_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "city": "Tirana",
                    "center": Point(lon, lat, srid=4326),
                },
            )
            nb_created += int(created)

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded Tiradar: {len(INITIAL_CATEGORIES)} categories ({cat_created} new), "
                f"{len(TIRANA_NEIGHBORHOODS)} Tirana neighborhoods ({nb_created} new)."
            )
        )