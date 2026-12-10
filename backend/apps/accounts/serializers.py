from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import AdminActivityLog, StudentProfile, User


class StudentProfileSerializer(serializers.ModelSerializer):
    year_of_study = serializers.IntegerField(min_value=1, max_value=6, required=False, allow_null=True)

    class Meta:
        model = StudentProfile
        fields = ["department", "year_of_study"]


class UserSerializer(serializers.ModelSerializer):
    profile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "phone", "roll_number", "role", "is_active", "date_joined", "profile"]
        read_only_fields = ["id", "email", "role", "is_active", "date_joined"]

    def get_profile(self, obj) -> dict | None:
        profile = getattr(obj, "student_profile", None)
        return StudentProfileSerializer(profile).data if profile else None


class ProfileUpdateSerializer(serializers.ModelSerializer):
    department = serializers.CharField(max_length=60, required=False, allow_blank=True)
    year_of_study = serializers.IntegerField(min_value=1, max_value=6, required=False, allow_null=True)

    class Meta:
        model = User
        fields = ["first_name", "last_name", "phone", "department", "year_of_study"]

    def update(self, instance, validated_data):
        profile_data = {k: validated_data.pop(k) for k in ("department", "year_of_study") if k in validated_data}
        instance = super().update(instance, validated_data)
        if profile_data and instance.is_student:
            StudentProfile.objects.update_or_create(user=instance, defaults=profile_data)
        return instance


class _PasswordMixin(serializers.Serializer):
    password = serializers.CharField(write_only=True, style={"input_type": "password"})
    password_confirm = serializers.CharField(write_only=True, style={"input_type": "password"})

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs.pop("password_confirm"):
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        validate_password(attrs["password"])
        return attrs


class StudentRegistrationSerializer(_PasswordMixin, serializers.ModelSerializer):
    department = serializers.CharField(max_length=60, required=False, allow_blank=True, write_only=True)
    year_of_study = serializers.IntegerField(min_value=1, max_value=6, required=False, allow_null=True, write_only=True)

    class Meta:
        model = User
        fields = ["email", "password", "password_confirm", "first_name", "last_name", "phone", "roll_number", "department", "year_of_study"]
        extra_kwargs = {"first_name": {"required": True, "allow_blank": False}}

    def validate_roll_number(self, value):
        if value and User.objects.filter(roll_number__iexact=value).exists():
            raise serializers.ValidationError("This roll number is already registered.")
        return value.upper() if value else None

    def create(self, validated_data):
        # Role is never taken from client input: public registration creates students only.
        profile_data = {k: validated_data.pop(k) for k in ("department", "year_of_study") if k in validated_data}
        with transaction.atomic():
            user = User.objects.create_user(role=User.Role.STUDENT, **validated_data)
            StudentProfile.objects.create(user=user, **profile_data)
        return user


class StaffCreateSerializer(_PasswordMixin, serializers.ModelSerializer):
    """Used by a super admin to create canteen admins (or other super admins)."""

    class Meta:
        model = User
        fields = ["email", "password", "password_confirm", "first_name", "last_name", "phone", "role"]

    def validate_role(self, value):
        if value == User.Role.STUDENT:
            raise serializers.ValidationError("Use public registration for students.")
        return value

    def create(self, validated_data):
        role = validated_data.pop("role")
        user = User.objects.create_user(role=role, **validated_data)
        if role == User.Role.SUPER_ADMIN:
            user.is_staff = True
            user.save(update_fields=["is_staff"])
        return user


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)

    def validate_old_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate_new_password(self, value):
        validate_password(value, self.context["request"].user)
        return value


class LoginSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["role"] = user.role
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField()


class AdminActivityLogSerializer(serializers.ModelSerializer):
    actor_email = serializers.EmailField(source="actor.email", read_only=True, default=None)

    class Meta:
        model = AdminActivityLog
        fields = ["id", "actor", "actor_email", "action", "target_type", "target_id", "details", "created_at"]
