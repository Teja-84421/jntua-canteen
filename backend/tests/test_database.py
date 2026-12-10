"""Stage 2: database-level guarantees, verified against real PostgreSQL."""
import datetime
from decimal import Decimal

import pytest
from django.core.management import call_command
from django.db import IntegrityError, connection, transaction
from django.db.models import F
from django.utils import timezone

from apps.accounts.models import StudentProfile, User
from apps.food.models import FoodItem
from apps.inventory.models import Inventory
from apps.orders.models import Order, OrderItem
from apps.payments.models import Payment
from apps.pickups.models import PickupSlot

from .conftest import PASSWORD, make_user

pytestmark = pytest.mark.django_db


def violates(fn):
    """True if running fn() inside its own savepoint raises a DB IntegrityError."""
    try:
        with transaction.atomic():
            fn()
    except IntegrityError:
        return True
    return False


class TestConnection:
    def test_running_on_postgresql(self):
        assert connection.vendor == "postgresql"
        with connection.cursor() as c:
            c.execute("SELECT 1")
            assert c.fetchone() == (1,)

    def test_no_pending_model_changes(self):
        call_command("makemigrations", "--check", "--dry-run")


class TestConstraints:
    def test_food_price_and_prep_time(self, category):
        assert violates(lambda: FoodItem.objects.create(category=category, name="Free", price=Decimal("0")))
        assert violates(lambda: FoodItem.objects.create(category=category, name="Neg", price=Decimal("-1")))
        assert violates(lambda: FoodItem.objects.create(category=category, name="X", price=Decimal("5"), preparation_minutes=0))

    def test_duplicate_food_name_in_category(self, category, dosa):
        assert violates(lambda: FoodItem.objects.create(category=category, name="Masala Dosa", price=Decimal("1")))

    def test_inventory_cannot_go_negative(self, dosa):
        assert violates(lambda: Inventory.objects.filter(food_item=dosa).update(quantity=F("quantity") - 11))
        assert Inventory.objects.get(food_item=dosa).quantity == 10

    def test_slot_constraints(self, slot):
        assert violates(lambda: PickupSlot.objects.filter(pk=slot.pk).update(booked_count=slot.capacity + 1))
        assert violates(lambda: PickupSlot.objects.filter(pk=slot.pk).update(end_time=slot.start_time))
        assert violates(lambda: PickupSlot.objects.create(date=slot.date, start_time=slot.start_time, end_time=datetime.time(23, 59), capacity=3))
        assert violates(lambda: PickupSlot.objects.create(date=slot.date, start_time=datetime.time(1), end_time=datetime.time(2), capacity=0))

    def test_user_uniqueness(self, student):
        assert violates(lambda: User.objects.create_user(email=student.email, password=PASSWORD))
        assert violates(lambda: User.objects.create_user(email="other@x.com", password=PASSWORD, roll_number=student.roll_number))
        User.objects.create_user(email="a@x.com", password=PASSWORD)  # several users without roll numbers are fine
        User.objects.create_user(email="b@x.com", password=PASSWORD)

    def test_student_year_range(self, student):
        assert violates(lambda: StudentProfile.objects.create(user=student, year_of_study=7))
        StudentProfile.objects.create(user=student, year_of_study=3)
        assert violates(lambda: StudentProfile.objects.create(user=student))  # one profile per user

    def test_order_integrity(self, paid_order, dosa):
        order = Order.objects.get(pk=paid_order)
        assert violates(lambda: Order.objects.filter(pk=order.pk).update(total_amount=Decimal("-1")))
        assert violates(lambda: Order.objects.filter(pk=order.pk).update(qr_used_at=timezone.now()))  # not COMPLETED
        item = order.items.get()
        assert violates(lambda: OrderItem.objects.filter(pk=item.pk).update(line_total=Decimal("1.00")))  # != price x qty
        assert violates(lambda: OrderItem.objects.filter(pk=item.pk).update(quantity=0))
        assert violates(lambda: OrderItem.objects.create(order=order, food_item=dosa, item_name="d", unit_price=Decimal("40"), quantity=1, line_total=Decimal("40")))

    def test_qr_token_unique(self, paid_order, place, dosa, student2_client):
        other = place([{"food_item": dosa.id, "quantity": 1}], client=student2_client).data["id"]
        token = Order.objects.get(pk=paid_order).qr_token
        assert violates(lambda: Order.objects.filter(pk=other).update(qr_token=token))

    def test_payment_integrity(self, paid_order, place, dosa):
        pay = Payment.objects.get(order_id=paid_order)
        order = pay.order
        assert violates(lambda: Payment.objects.create(order=order, gateway_order_id=pay.gateway_order_id, amount=Decimal("1")))
        assert violates(lambda: Payment.objects.create(order=order, gateway_order_id="order_x", amount=Decimal("0")))
        # same gateway transaction cannot be stored twice
        assert violates(lambda: Payment.objects.create(order=order, gateway_order_id="order_y", gateway_payment_id=pay.gateway_payment_id, amount=Decimal("1"), status="FAILED"))
        # only one SUCCESS payment per order
        assert violates(lambda: Payment.objects.create(order=order, gateway_order_id="order_z", gateway_payment_id="pay_z", amount=Decimal("1"), status="SUCCESS"))
        # several unfinished (blank payment id) records are allowed
        Payment.objects.create(order=order, gateway_order_id="order_a", amount=Decimal("1"))
        Payment.objects.create(order=order, gateway_order_id="order_b", amount=Decimal("1"))


class TestRoleRestrictions:
    REG = {"email": "x@example.com", "password": PASSWORD, "password_confirm": PASSWORD, "first_name": "X"}

    def test_registration_cannot_assign_roles(self, anon):
        for role in ("CANTEEN_ADMIN", "SUPER_ADMIN"):
            r = anon.post("/api/v1/auth/register/", {**self.REG, "email": f"{role}@x.com", "role": role, "is_staff": True, "is_superuser": True}, format="json")
            assert r.status_code == 201
            u = User.objects.get(email=f"{role}@x.com".lower())
            assert (u.role, u.is_staff, u.is_superuser) == ("STUDENT", False, False)

    def test_profile_created_and_editable(self, anon, student_client):
        assert anon.post("/api/v1/auth/register/", {**self.REG, "department": "CSE", "year_of_study": 3}, format="json").status_code == 201
        assert User.objects.get(email="x@example.com").student_profile.department == "CSE"
        r = student_client.patch("/api/v1/auth/me/", {"department": "ECE", "year_of_study": 2, "role": "SUPER_ADMIN"}, format="json")
        assert r.status_code == 200 and r.data["profile"] == {"department": "ECE", "year_of_study": 2} and r.data["role"] == "STUDENT"
        assert student_client.patch("/api/v1/auth/me/", {"year_of_study": 9}, format="json").status_code == 400

    def test_student_cannot_touch_admin_endpoints(self, student_client):
        for url in ("/api/v1/admin/users/", "/api/v1/inventory/", "/api/v1/analytics/dashboard/", "/api/v1/payments/initiate/"):
            assert student_client.get(url).status_code in (403, 405)


class TestSnapshots:
    def test_history_unchanged_after_menu_edit_and_deactivation(self, place, dosa, student_client):
        oid = place([{"food_item": dosa.id, "quantity": 3}]).data["id"]
        dosa.name, dosa.price, dosa.is_active = "Renamed", Decimal("999.00"), False
        dosa.save()
        o = student_client.get(f"/api/v1/orders/{oid}/").data
        assert o["items"][0]["item_name"] == "Masala Dosa" and o["items"][0]["unit_price"] == "40.00"
        assert o["total_amount"] == "120.00"


class TestAnnouncements:
    def test_visibility_and_permissions(self, student_client, admin_client, anon):
        body = {"title": "Closed Friday", "message": "Canteen is closed on Friday."}
        assert student_client.post("/api/v1/notifications/announcements/", body, format="json").status_code == 403
        a = admin_client.post("/api/v1/notifications/announcements/", body, format="json")
        assert a.status_code == 201
        expired = admin_client.post("/api/v1/notifications/announcements/", {**body, "title": "Old", "expires_at": (timezone.now() - datetime.timedelta(hours=1)).isoformat()}, format="json")
        assert expired.status_code == 201
        titles = [x["title"] for x in student_client.get("/api/v1/notifications/announcements/").data["results"]]
        assert titles == ["Closed Friday"]
        assert admin_client.get("/api/v1/notifications/announcements/").data["count"] == 2
        assert admin_client.delete(f"/api/v1/notifications/announcements/{a.data['id']}/").status_code == 204
        assert student_client.get("/api/v1/notifications/announcements/").data["count"] == 0


class TestQueryCounts:
    """Guards against N+1 queries: counts must not grow with the number of rows."""

    def test_order_history_is_constant(self, student, student_client, dosa, idli, slot, django_assert_max_num_queries):
        slot.capacity = 50
        slot.save()
        dosa_stock = Inventory.objects.get(food_item=dosa)
        dosa_stock.quantity = 100
        dosa_stock.save()
        for _ in range(8):
            r = student_client.post("/api/v1/orders/", {"pickup_slot": slot.id, "items": [{"food_item": dosa.id, "quantity": 1}, {"food_item": idli.id, "quantity": 0 + 1}]}, format="json")
            assert r.status_code in (201, 409)
        assert Order.objects.count() >= 4
        with django_assert_max_num_queries(5):
            assert student_client.get("/api/v1/orders/").status_code == 200

    def test_food_categories_inventory_payments(self, admin_client, super_client, paid_order, django_assert_max_num_queries):
        with django_assert_max_num_queries(3):
            admin_client.get("/api/v1/food/items/")
        with django_assert_max_num_queries(2):
            admin_client.get("/api/v1/food/categories/")
        with django_assert_max_num_queries(3):
            admin_client.get("/api/v1/inventory/")
        with django_assert_max_num_queries(3):
            super_client.get("/api/v1/payments/")
