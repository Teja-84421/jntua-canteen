import pytest

from apps.accounts.models import User

from .conftest import PASSWORD

REG = {"email": "New@Example.com", "password": PASSWORD, "password_confirm": PASSWORD, "first_name": "Ravi", "phone": "9876543210", "roll_number": "21001a0502"}


@pytest.mark.django_db
class TestAuth:
    def test_register_creates_student_even_if_role_supplied(self, anon):
        r = anon.post("/api/v1/auth/register/", {**REG, "role": "SUPER_ADMIN"}, format="json")
        assert r.status_code == 201
        u = User.objects.get(email="new@example.com")
        assert u.role == User.Role.STUDENT and not u.is_staff and u.roll_number == "21001A0502"
        assert "password" not in r.data

    def test_register_validation(self, anon):
        assert anon.post("/api/v1/auth/register/", {**REG, "password_confirm": "x"}, format="json").status_code == 400
        assert anon.post("/api/v1/auth/register/", {**REG, "phone": "123"}, format="json").status_code == 400
        assert anon.post("/api/v1/auth/register/", {**REG, "password": "123", "password_confirm": "123"}, format="json").status_code == 400

    def test_duplicate_email_and_roll(self, anon, student):
        r = anon.post("/api/v1/auth/register/", {**REG, "email": student.email}, format="json")
        assert r.status_code == 400 and r.data["error"]["code"] == "validation_error"
        assert anon.post("/api/v1/auth/register/", {**REG, "roll_number": "21001a0501"}, format="json").status_code == 400

    def test_login_refresh_logout(self, anon, student):
        r = anon.post("/api/v1/auth/login/", {"email": student.email, "password": PASSWORD}, format="json")
        assert r.status_code == 200 and r.data["user"]["role"] == "STUDENT"
        access, refresh = r.data["access"], r.data["refresh"]
        anon.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        assert anon.get("/api/v1/auth/me/").data["email"] == student.email
        assert anon.post("/api/v1/auth/logout/", {"refresh": refresh}, format="json").status_code == 204
        assert anon.post("/api/v1/auth/refresh/", {"refresh": refresh}, format="json").status_code == 401

    def test_bad_login_and_inactive(self, anon, student):
        assert anon.post("/api/v1/auth/login/", {"email": student.email, "password": "wrong"}, format="json").status_code == 401
        student.is_active = False
        student.save()
        assert anon.post("/api/v1/auth/login/", {"email": student.email, "password": PASSWORD}, format="json").status_code == 401

    def test_me_requires_auth_and_cannot_change_role(self, anon, student_client, student):
        assert anon.get("/api/v1/auth/me/").status_code == 401
        student_client.patch("/api/v1/auth/me/", {"role": "SUPER_ADMIN", "first_name": "Z"}, format="json")
        student.refresh_from_db()
        assert student.role == "STUDENT" and student.first_name == "Z"


@pytest.mark.django_db
class TestSuperAdmin:
    def test_only_super_admin_manages_users(self, student_client, admin_client, super_client):
        assert student_client.get("/api/v1/admin/users/").status_code == 403
        assert admin_client.get("/api/v1/admin/users/").status_code == 403
        assert super_client.get("/api/v1/admin/users/").status_code == 200

    def test_create_canteen_admin_and_deactivate_with_log(self, super_client, student):
        body = {"email": "c2@example.com", "password": PASSWORD, "password_confirm": PASSWORD, "first_name": "C", "role": "CANTEEN_ADMIN"}
        r = super_client.post("/api/v1/admin/users/", body, format="json")
        assert r.status_code == 201 and r.data["role"] == "CANTEEN_ADMIN"
        assert super_client.post("/api/v1/admin/users/", {**body, "email": "x@e.com", "role": "STUDENT"}, format="json").status_code == 400
        assert super_client.post(f"/api/v1/admin/users/{student.id}/deactivate/").data["is_active"] is False
        assert super_client.post(f"/api/v1/admin/users/{student.id}/activate/").data["is_active"] is True
        actions = [x["action"] for x in super_client.get("/api/v1/admin/activity-logs/").data["results"]]
        assert {"user.create", "user.deactivate", "user.activate"} <= set(actions)

    def test_cannot_deactivate_self(self, super_client, super_admin):
        assert super_client.post(f"/api/v1/admin/users/{super_admin.id}/deactivate/").status_code == 400
