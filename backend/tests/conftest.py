import datetime
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.food.models import Category, FoodItem
from apps.inventory.services import adjust_stock
from apps.pickups.models import PickupSlot

PASSWORD = "Str0ng!Pass#99"


def make_user(email, role=User.Role.STUDENT, **kw):
    return User.objects.create_user(email=email, password=PASSWORD, role=role, first_name=kw.pop("first_name", "Test"), **kw)


def client_for(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def student(db):
    return make_user("student@example.com", roll_number="21001A0501")


@pytest.fixture
def student2(db):
    return make_user("student2@example.com")


@pytest.fixture
def canteen_admin(db):
    return make_user("canteen@example.com", User.Role.CANTEEN_ADMIN)


@pytest.fixture
def super_admin(db):
    return User.objects.create_superuser(email="super@example.com", password=PASSWORD, first_name="Super")


@pytest.fixture
def anon():
    return APIClient()


@pytest.fixture
def student_client(student):
    return client_for(student)


@pytest.fixture
def student2_client(student2):
    return client_for(student2)


@pytest.fixture
def admin_client(canteen_admin):
    return client_for(canteen_admin)


@pytest.fixture
def super_client(super_admin):
    return client_for(super_admin)


@pytest.fixture
def category(db):
    return Category.objects.create(name="Snacks")


@pytest.fixture
def dosa(category):
    item = FoodItem.objects.create(category=category, name="Masala Dosa", price=Decimal("40.00"))
    adjust_stock(item.id, 10, "seed")
    return item


@pytest.fixture
def idli(category):
    item = FoodItem.objects.create(category=category, name="Idli", price=Decimal("25.50"), is_vegetarian=True)
    adjust_stock(item.id, 5, "seed")
    return item


@pytest.fixture
def slot(db):
    start = (timezone.localtime() + datetime.timedelta(hours=2)).replace(second=0, microsecond=0)
    # keep the slot on a single day even close to midnight
    if start.date() != timezone.localdate():
        start = start.replace(hour=23, minute=0)
        return PickupSlot.objects.create(date=start.date() + datetime.timedelta(days=1), start_time=datetime.time(12), end_time=datetime.time(12, 30), capacity=2)
    return PickupSlot.objects.create(date=start.date(), start_time=start.time(), end_time=(start + datetime.timedelta(minutes=30)).time(), capacity=2)


@pytest.fixture
def place(student_client, slot):
    def _place(items, client=None, slot_id=None):
        return (client or student_client).post("/api/v1/orders/", {"pickup_slot": slot_id or slot.id, "items": items}, format="json")

    return _place


@pytest.fixture
def paid_order(place, student_client, dosa):
    oid = place([{"food_item": dosa.id, "quantity": 2}]).data["id"]
    assert student_client.post("/api/v1/payments/mock-confirm/", {"order": oid}, format="json").status_code == 200
    return oid
