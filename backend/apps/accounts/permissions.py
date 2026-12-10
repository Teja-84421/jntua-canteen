from rest_framework.permissions import SAFE_METHODS, BasePermission


class _RolePermission(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and self.check(user))

    def check(self, user):
        raise NotImplementedError


class IsStudent(_RolePermission):
    def check(self, user):
        return user.is_student


class IsCanteenStaff(_RolePermission):
    """Canteen admin or super admin."""

    def check(self, user):
        return user.is_canteen_staff


class IsSuperAdmin(_RolePermission):
    def check(self, user):
        return user.is_super_admin


class ReadOnlyOrCanteenStaff(BasePermission):
    """Anyone may read; only canteen staff may write."""

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.is_canteen_staff)
