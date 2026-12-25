from django.db import connection
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView


class HealthCheckView(APIView):
    """
    Lightweight readiness probe that verifies Django can communicate
    with PostgreSQL and that PostGIS is active.
    """

    permission_classes = [AllowAny]

    @extend_schema(
        summary="API & PostGIS health check",
        responses={200: dict, 503: dict},
    )
    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT PostGIS_Version();")
                postgis_version = cursor.fetchone()[0]
        except Exception:
            return Response(
                {"status": "unhealthy", "database": "unreachable"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "status": "ok",
                "service": "tiradar-api",
                "database": "connected",
                "postgis_version": postgis_version,
            },
            status=status.HTTP_200_OK,
        )