from django.contrib.auth import get_user_model
from rest_framework import generics
from rest_framework.permissions import AllowAny, IsAuthenticated

from apps.accounts.serializers import MeSerializer, RegisterSerializer

User = get_user_model()


class RegisterView(generics.CreateAPIView):
    """Public endpoint to create a new Tiradar account."""

    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]


class MeView(generics.RetrieveUpdateAPIView):
    """
    Returns (GET) or partially updates (PATCH) the currently logged-in user
    and their Tiradar profile settings.
    """

    serializer_class = MeSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        # select_related("profile") fetches User + UserProfile in 1 SQL JOIN instead of 2 queries
        return User.objects.select_related("profile").get(pk=self.request.user.pk)