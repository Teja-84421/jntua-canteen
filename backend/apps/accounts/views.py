from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from django.db.models import Q
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from apps.core.exceptions import BusinessRuleError

from .models import AdminActivityLog, User
from .permissions import IsSuperAdmin
from .serializers import (
    AdminActivityLogSerializer,
    ChangePasswordSerializer,
    LoginSerializer,
    LogoutSerializer,
    ProfileUpdateSerializer,
    StaffCreateSerializer,
    StudentRegistrationSerializer,
    UserSerializer,
)
from .services import log_action


class RegisterView(generics.CreateAPIView):
    """Public student registration."""

    serializer_class = StudentRegistrationSerializer
    permission_classes = []
    authentication_classes = []
    throttle_scope = "auth"

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer
    throttle_scope = "auth"


class RefreshView(TokenRefreshView):
    throttle_scope = "auth"


@extend_schema(request=LogoutSerializer, responses=None)
class LogoutView(APIView):
    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            RefreshToken(serializer.validated_data["refresh"]).blacklist()
        except TokenError:
            raise BusinessRuleError("Invalid or expired refresh token.")
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(generics.RetrieveUpdateAPIView):
    http_method_names = ["get", "patch", "head", "options"]

    def get_serializer_class(self):
        return ProfileUpdateSerializer if self.request.method == "PATCH" else UserSerializer

    def get_object(self):
        return User.objects.select_related("student_profile").get(pk=self.request.user.pk)

    def update(self, request, *args, **kwargs):
        serializer = self.get_serializer(self.get_object(), data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        user = User.objects.select_related("student_profile").get(pk=request.user.pk)
        return Response(UserSerializer(user).data)


@extend_schema(request=ChangePasswordSerializer, responses=OpenApiTypes.OBJECT)
class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        return Response({"detail": "Password changed."})


# ---------------- Super admin ----------------
class UserAdminListCreateView(generics.ListCreateAPIView):
    """Super admin: list/search users, create canteen admins."""

    permission_classes = [IsSuperAdmin]

    def get_serializer_class(self):
        return StaffCreateSerializer if self.request.method == "POST" else UserSerializer

    def get_queryset(self):
        qs = User.objects.select_related("student_profile")
        params = self.request.query_params
        if role := params.get("role"):
            qs = qs.filter(role=role)
        if (active := params.get("is_active")) in ("true", "false"):
            qs = qs.filter(is_active=(active == "true"))
        if search := params.get("search"):
            qs = qs.filter(
                Q(email__icontains=search) | Q(first_name__icontains=search) | Q(roll_number__icontains=search)
            )
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        log_action(request.user, "user.create", "User", user.id, role=user.role, email=user.email)
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class UserAdminDetailView(generics.RetrieveAPIView):
    permission_classes = [IsSuperAdmin]
    serializer_class = UserSerializer
    queryset = User.objects.all()


@extend_schema(request=None, responses=UserSerializer)
class UserSetActiveView(APIView):
    permission_classes = [IsSuperAdmin]
    active = True

    def post(self, request, pk):
        user = generics.get_object_or_404(User, pk=pk)
        if user.pk == request.user.pk and not self.active:
            raise BusinessRuleError("You cannot deactivate your own account.")
        user.is_active = self.active
        user.save(update_fields=["is_active"])
        log_action(request.user, "user.activate" if self.active else "user.deactivate", "User", user.id)
        return Response(UserSerializer(user).data)


class ActivityLogListView(generics.ListAPIView):
    permission_classes = [IsSuperAdmin]
    serializer_class = AdminActivityLogSerializer

    def get_queryset(self):
        qs = AdminActivityLog.objects.select_related("actor")
        if action := self.request.query_params.get("action"):
            qs = qs.filter(action=action)
        if actor := self.request.query_params.get("actor"):
            qs = qs.filter(actor_id=actor)
        return qs
