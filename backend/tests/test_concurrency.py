"""Real concurrency tests: many threads, separate DB connections, real PostgreSQL row locks.

They use `transactional_db` (data is really committed) so each thread sees the same database.
"""
import datetime
import threading
from concurrent.futures import ThreadPoolExecutor

import pytest
from django.db import connections
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.food.models import Category, FoodItem
from apps.inventory.models import Inventory, StockMovement
from apps.inventory.services import adjust_stock
from apps.notifications.models import Notification
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.pickups.models import PickupSlot

from .conftest import make_user

pytestmark = pytest.mark.django_db(transaction=True)


def run_parallel(n, fn):
    """Run fn(i) in n threads released at the same moment; returns the list of results."""
    barrier = threading.Barrier(n)

    def worker(i):
        try:
            barrier.wait(timeout=10)
            return fn(i)
        finally:
            connections.close_all()  # each thread owns its own connection

    with ThreadPoolExecutor(max_workers=n) as pool:
        return list(pool.map(worker, range(n)))


def client_for(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def world():
    cat = Category.objects.create(name="Snacks")
    a = FoodItem.objects.create(category=cat, name="A", price="10.00")
    b = FoodItem.objects.create(category=cat, name="B", price="20.00")
    start = timezone.localtime() + datetime.timedelta(days=1)
    slot = PickupSlot.objects.create(date=start.date(), start_time=datetime.time(10), end_time=datetime.time(10, 30), capacity=100)
    students = [make_user(f"s{i}@example.com") for i in range(12)]
    return {"a": a, "b": b, "slot": slot, "students": students}


def order(user, slot, items):
    return client_for(user).post("/api/v1/orders/", {"pickup_slot": slot.id, "items": items}, format="json")


def test_no_overselling_of_last_items(world):
    a, slot = world["a"], world["slot"]
    adjust_stock(a.id, 5, "seed")
    results = run_parallel(12, lambda i: order(world["students"][i], slot, [{"food_item": a.id, "quantity": 1}]).status_code)
    assert sorted(results).count(201) == 5 and results.count(409) == 7
    assert Inventory.objects.get(food_item=a).quantity == 0
    assert Order.objects.count() == 5
    # ledger agrees with the stock level: +5 seed, -1 per order
    assert sum(StockMovement.objects.filter(food_item=a).values_list("change", flat=True)) == 0


def test_no_slot_overbooking(world):
    a, slot = world["a"], world["slot"]
    adjust_stock(a.id, 100, "seed")
    slot.capacity = 3
    slot.save()
    results = run_parallel(12, lambda i: order(world["students"][i], slot, [{"food_item": a.id, "quantity": 1}]).status_code)
    assert results.count(201) == 3 and results.count(409) == 9
    slot.refresh_from_db()
    assert slot.booked_count == 3 == Order.objects.count()
    assert Inventory.objects.get(food_item=a).quantity == 97  # failed orders did not consume stock


def test_opposite_item_order_does_not_deadlock(world):
    a, b, slot = world["a"], world["b"], world["slot"]
    adjust_stock(a.id, 50, "seed")
    adjust_stock(b.id, 50, "seed")

    def go(i):
        items = [{"food_item": a.id, "quantity": 1}, {"food_item": b.id, "quantity": 1}]
        if i % 2:
            items.reverse()  # half the requests list the items in the opposite order
        return order(world["students"][i], slot, items).status_code

    assert run_parallel(12, go) == [201] * 12
    assert Inventory.objects.get(food_item=a).quantity == 38 and Inventory.objects.get(food_item=b).quantity == 38


def test_concurrent_cancel_restores_stock_once(world):
    a, slot, student = world["a"], world["slot"], world["students"][0]
    adjust_stock(a.id, 10, "seed")
    oid = order(student, slot, [{"food_item": a.id, "quantity": 4}]).data["id"]
    results = run_parallel(6, lambda i: client_for(student).post(f"/api/v1/orders/{oid}/cancel/").status_code)
    assert results.count(200) == 1 and results.count(409) == 5
    assert Inventory.objects.get(food_item=a).quantity == 10  # restored exactly once
    slot.refresh_from_db()
    assert slot.booked_count == 0


def _ready_order(world, admin):
    a, slot, student = world["a"], world["slot"], world["students"][0]
    adjust_stock(a.id, 10, "seed")
    oid = order(student, slot, [{"food_item": a.id, "quantity": 1}]).data["id"]
    assert client_for(student).post("/api/v1/payments/mock-confirm/", {"order": oid}, format="json").status_code == 200
    admin_c = client_for(admin)
    for st in ("PREPARING", "READY"):
        assert admin_c.post(f"/api/v1/orders/{oid}/status/", {"status": st}, format="json").status_code == 200
    return oid


def test_qr_code_works_exactly_once_under_concurrent_scans(world):
    admin = make_user("canteen@example.com", User.Role.CANTEEN_ADMIN)
    oid = _ready_order(world, admin)
    token = Order.objects.get(pk=oid).qr_token
    results = run_parallel(8, lambda i: client_for(admin).post("/api/v1/pickups/verify-qr/", {"token": token}, format="json").status_code)
    assert results.count(200) == 1 and results.count(409) == 7
    order_obj = Order.objects.get(pk=oid)
    assert order_obj.status == "COMPLETED" and order_obj.qr_used_at is not None
    assert Notification.objects.filter(order_id=oid, title="Order collected").count() == 1


def test_duplicate_payment_verification_records_one_success(world):
    a, slot, student = world["a"], world["slot"], world["students"][0]
    adjust_stock(a.id, 10, "seed")
    oid = order(student, slot, [{"food_item": a.id, "quantity": 1}]).data["id"]
    gid = client_for(student).post("/api/v1/payments/initiate/", {"order": oid}, format="json").data["payment"]["gateway_order_id"]
    from apps.payments import gateway

    body = {"razorpay_order_id": gid, "razorpay_payment_id": "pay_dup", "razorpay_signature": gateway.sign(gid, "pay_dup")}
    results = run_parallel(8, lambda i: client_for(student).post("/api/v1/payments/verify/", body, format="json").status_code)
    assert results == [200] * 8
    assert Payment.objects.filter(order_id=oid, status="SUCCESS").count() == 1
    assert Payment.objects.filter(order_id=oid).count() == 1
    assert Order.objects.get(pk=oid).status == "CONFIRMED"
    assert Notification.objects.filter(order_id=oid, title="Payment received").count() == 1
