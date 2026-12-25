from .base import *  # noqa: F401, F403

DEBUG = True

# Allow mobile simulator / Expo Go on your local Wi-Fi network during development
ALLOWED_HOSTS = ["*"]
CORS_ALLOW_ALL_ORIGINS = True

# Allow unauthenticated access to Swagger UI during local development
SPECTACULAR_SETTINGS = {
    **SPECTACULAR_SETTINGS,  # noqa: F405
    "SERVE_PERMISSIONS": ["rest_framework.permissions.AllowAny"],
}

SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"