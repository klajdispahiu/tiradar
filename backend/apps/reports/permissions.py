from rest_framework import permissions


class IsReporterOrReadOnly(permissions.BasePermission):
    """
    Allow anyone to read civic reports, authenticated users to create them,
    and only the original reporter (or staff moderators) to edit or delete them.
    """

    def has_permission(self, request, view) -> bool:
        if request.method in permissions.SAFE_METHODS:
            return True
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj) -> bool:
        if request.method in permissions.SAFE_METHODS:
            return True
        return obj.reporter_id == request.user.id or request.user.is_staff