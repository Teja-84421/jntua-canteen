import datetime
from decimal import Decimal
from io import BytesIO

import pytest
from django.core.management import call_command
from django.utils import timezone

from apps.inventory.models import Inventory
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.payments import gateway
from apps.pickups.models import PickupSlot


@pytest.mark.django_db
class TestPlaceOrder:
    def test_backend_calculates_price_and_ignores_client_price(self, student_client, slot, dosa, idli):
        r = student_client.post("/api/v1/orders/", {
            "pickup_slot": slot.id, "total_amount": "1.00", "status": "COMPLETED",
            "items": [{"food_item": dosa.id, "quantity": 2, "unit_price": "1"}, {"food_item": idli.id, "quantity": 1}],
        }, format="json")
        assert r.status_code == 201
        assert Decimal(r.data["total_amount"]) == Decimal("105.50")
        assert r.data["status"] == "PENDING_PAYMENT" and r.data["payment_status"] == "NOT_STARTED"
        assert Inventory.objects.get(food_item=dosa).quantity == 8
        slot.refresh_from_db()
        assert slot.booked_count == 1

    def test_price_snapshot_survives_menu_change(self, place, dosa, student_client):
        oid = place([{"food_item": dosa.id, "quantity": 1}]).data["id"]
        dosa.price = Decimal("99.00")
        dosa.save()
        assert student_client.get(f"/api/v1/orders/{oid}/").data["items"][0]["unit_price"] == "40.00"

    @pytest.mark.parametrize("items", [[], [{"food_item": 1, "quantity": 0}], [{"food_item": 1, "quantity": 11}]])
    def test_invalid_items(self, place, items):
        assert place(items).status_code == 400

    def test_duplicate_items_rejected(self, place, dosa):
        assert place([{"food_item": dosa.id, "quantity": 1}, {"food_item": dosa.id, "quantity": 1}]).status_code == 400

    def test_insufficient_stock_leaves_everything_unchanged(self, place, dosa, idli, slot):
        r = place([{"food_item": dosa.id, "quantity": 2}, {"food_item": idli.id, "quantity": 6}])
        assert r.status_code == 409
        assert Inventory.objects.get(food_item=dosa).quantity == 10  # rolled back
        slot.refresh_from_db()
        assert slot.booked_count == 0 and Order.objects.count() == 0

    def test_inactive_food_rejected(self, place, dosa):
        dosa.is_active = False
        dosa.save()
        assert place([{"food_item": dosa.id, "quantity": 1}]).status_code == 400

    def test_slot_capacity_not_overbooked(self, place, dosa, student2_client):
        item = [{"food_item": dosa.id, "quantity": 1}]
        assert place(item).status_code == 201
        assert place(item, client=student2_client).status_code == 201
        r = place(item)
        assert r.status_code == 409 and "full" in r.data["error"]["message"]

    def test_slot_too_soon_or_past_or_inactive(self, place, dosa, slot):
        item = [{"food_item": dosa.id, "quantity": 1}]
        now = timezone.localtime()
        soon = PickupSlot.objects.create(date=now.date(), start_time=(now + datetime.timedelta(minutes=5)).time(), end_time=datetime.time(23, 59), capacity=5)
        if (now + datetime.timedelta(minutes=5)).date() == now.date():
            assert place(item, slot_id=soon.id).status_code == 400
        slot.is_active = False
        slot.save()
        assert place(item).status_code == 400

    def test_only_students_can_order(self, admin_client, dosa, slot):
        assert admin_client.post("/api/v1/orders/", {"pickup_slot": slot.id, "items": [{"food_item": dosa.id, "quantity": 1}]}, format="json").status_code == 403


@pytest.mark.django_db
class TestOrderAccess:
    def test_isolation(self, place, dosa, student_client, student2_client, admin_client):
        oid = place([{"food_item": dosa.id, "quantity": 1}]).data["id"]
        assert student2_client.get(f"/api/v1/orders/{oid}/").status_code == 404
        assert student2_client.post(f"/api/v1/orders/{oid}/cancel/").status_code == 404
        assert student2_client.get(f"/api/v1/orders/{oid}/qr/").status_code == 404
        assert student2_client.get("/api/v1/orders/").data["count"] == 0
        assert student_client.get("/api/v1/orders/").data["count"] == 1
        assert admin_client.get("/api/v1/orders/").data["count"] == 1
        assert admin_client.get(f"/api/v1/orders/{oid}/").status_code == 200


@pytest.mark.django_db
class TestPayments:
    def test_bad_signature_rejected_and_order_stays_unpaid(self, place, dosa, student_client):
        oid = place([{"food_item": dosa.id, "quantity": 1}]).data["id"]
        gid = student_client.post("/api/v1/payments/initiate/", {"order": oid}, format="json").data["payment"]["gateway_order_id"]
        r = student_client.post("/api/v1/payments/verify/", {"razorpay_order_id": gid, "razorpay_payment_id": "pay_x", "razorpay_signature": "forged"}, format="json")
        assert r.status_code == 400
        assert Order.objects.get(pk=oid).status == "PENDING_PAYMENT"

    def test_valid_signature_confirms_order_and_is_idempotent(self, place, dosa, student_client):
        oid = place([{"food_item": dosa.id, "quantity": 1}]).data["id"]
        p = student_client.post("/api/v1/payments/initiate/", {"order": oid}, format="json").data
        assert p["amount_paise"] == 4000
        gid = p["payment"]["gateway_order_id"]
        body = {"razorpay_order_id": gid, "razorpay_payment_id": "pay_1", "razorpay_signature": gateway.sign(gid, "pay_1")}
        assert student_client.post("/api/v1/payments/verify/", body, format="json").data["status"] == "SUCCESS"
        assert student_client.post("/api/v1/payments/verify/", body, format="json").status_code == 200
        assert Order.objects.get(pk=oid).status == "CONFIRMED"
        assert Payment.objects.filter(order_id=oid, status="SUCCESS").count() == 1

    def test_other_student_cannot_verify_or_initiate(self, place, dosa, student_client, student2_client):
        oid = place([{"food_item": dosa.id, "quantity": 1}]).data["id"]
        gid = student_client.post("/api/v1/payments/initiate/", {"order": oid}, format="json").data["payment"]["gateway_order_id"]
        assert student2_client.post("/api/v1/payments/initiate/", {"order": oid}, format="json").status_code == 400
        body = {"razorpay_order_id": gid, "razorpay_payment_id": "p", "razorpay_signature": gateway.sign(gid, "p")}
        assert student2_client.post("/api/v1/payments/verify/", body, format="json").status_code == 400

    def test_cannot_pay_cancelled_order(self, place, dosa, student_client):
        oid = place([{"food_item": dosa.id, "quantity": 1}]).data["id"]
        gid = student_client.post("/api/v1/payments/initiate/", {"order": oid}, format="json").data["payment"]["gateway_order_id"]
        student_client.post(f"/api/v1/orders/{oid}/cancel/")
        body = {"razorpay_order_id": gid, "razorpay_payment_id": "p", "razorpay_signature": gateway.sign(gid, "p")}
        assert student_client.post("/api/v1/payments/verify/", body, format="json").status_code == 400
        assert Payment.objects.get(order_id=oid).status == "CREATED"

    def test_payment_listing_permissions(self, paid_order, student_client, admin_client, super_client):
        assert student_client.get("/api/v1/payments/").data["count"] == 1
        assert admin_client.get("/api/v1/payments/").status_code == 403
        assert super_client.get("/api/v1/payments/?status=SUCCESS").data["count"] == 1

    def test_mock_confirm_disabled_when_not_mock(self, settings, place, dosa, student_client):
        settings.PAYMENT_MOCK_MODE = False
        oid = place([{"food_item": dosa.id, "quantity": 1}]).data["id"]
        assert student_client.post("/api/v1/payments/mock-confirm/", {"order": oid}, format="json").status_code == 400


@pytest.mark.django_db
class TestCancellation:
    def test_cancel_unpaid_restores_stock_and_slot(self, place, dosa, slot, student_client):
        oid = place([{"food_item": dosa.id, "quantity": 3}]).data["id"]
        r = student_client.post(f"/api/v1/orders/{oid}/cancel/", {"reason": "changed mind"}, format="json")
        assert r.status_code == 200 and r.data["status"] == "CANCELLED"
        assert Inventory.objects.get(food_item=dosa).quantity == 10
        slot.refresh_from_db()
        assert slot.booked_count == 0
        assert student_client.post(f"/api/v1/orders/{oid}/cancel/").status_code == 409

    def test_cancel_paid_flags_refund(self, paid_order, student_client):
        assert student_client.post(f"/api/v1/orders/{paid_order}/cancel/").status_code == 200
        assert Payment.objects.get(order_id=paid_order).status == "REFUND_PENDING"

    def test_student_cannot_cancel_paid_order_near_pickup(self, paid_order, student_client, slot, settings):
        settings.STUDENT_CANCEL_CUTOFF_MINUTES = 24 * 60
        assert student_client.post(f"/api/v1/orders/{paid_order}/cancel/").status_code == 400

    def test_student_cannot_cancel_once_preparing(self, paid_order, student_client, admin_client):
        admin_client.post(f"/api/v1/orders/{paid_order}/status/", {"status": "PREPARING"}, format="json")
        assert student_client.post(f"/api/v1/orders/{paid_order}/cancel/").status_code == 400
        assert admin_client.post(f"/api/v1/orders/{paid_order}/cancel/").status_code == 200

    def test_expire_unpaid_orders_command(self, place, dosa, student_client):
        oid = place([{"food_item": dosa.id, "quantity": 1}]).data["id"]
        Order.objects.filter(pk=oid).update(created_at=timezone.now() - datetime.timedelta(hours=1))
        call_command("expire_unpaid_orders")
        assert Order.objects.get(pk=oid).status == "CANCELLED"
        assert Inventory.objects.get(food_item=dosa).quantity == 10


@pytest.mark.django_db
class TestStatusAndQR:
    def url(self, oid):
        return f"/api/v1/orders/{oid}/status/"

    def test_valid_flow_and_invalid_transitions(self, paid_order, admin_client, student_client):
        s = lambda st: admin_client.post(self.url(paid_order), {"status": st}, format="json").status_code
        assert s("READY") == 400           # cannot skip PREPARING
        assert s("COMPLETED") == 400       # only by QR
        assert s("CONFIRMED") == 400
        assert s("PREPARING") == 200
        assert s("PREPARING") == 400
        assert s("READY") == 200
        assert s("CANCELLED") == 400       # ready orders can't be cancelled
        assert student_client.post(self.url(paid_order), {"status": "PREPARING"}, format="json").status_code == 403

    def test_cannot_start_preparing_unpaid_order(self, place, dosa, admin_client):
        oid = place([{"food_item": dosa.id, "quantity": 1}]).data["id"]
        assert admin_client.post(self.url(oid), {"status": "PREPARING"}, format="json").status_code == 400

    def test_qr_image_and_single_use_pickup(self, paid_order, student_client, admin_client, student2_client):
        from PIL import Image

        r = student_client.get(f"/api/v1/orders/{paid_order}/qr/")
        assert r.status_code == 200 and r["Content-Type"] == "image/png"
        Image.open(BytesIO(r.content)).verify()
        token = Order.objects.get(pk=paid_order).qr_token
        assert len(token) >= 40

        verify = lambda c, t=token: c.post("/api/v1/pickups/verify-qr/", {"token": t}, format="json")
        assert verify(admin_client).status_code == 400          # not READY yet
        admin_client.post(self.url(paid_order), {"status": "PREPARING"}, format="json")
        admin_client.post(self.url(paid_order), {"status": "READY"}, format="json")
        assert verify(student_client).status_code == 403        # students can't verify
        assert verify(admin_client, "bogus").status_code == 400
        ok = verify(admin_client)
        assert ok.status_code == 200 and ok.data["status"] == "COMPLETED" and ok.data["qr_used_at"]
        dup = verify(admin_client)
        assert dup.status_code == 409 and dup.data["error"]["code"] == "conflict"

    def test_qr_not_available_for_unpaid(self, place, dosa, student_client):
        oid = place([{"food_item": dosa.id, "quantity": 1}]).data["id"]
        assert student_client.get(f"/api/v1/orders/{oid}/qr/").status_code == 400

    def test_notifications_created(self, admin_client, paid_order, student_client):  # admin must exist before payment
        admin_client.post(self.url(paid_order), {"status": "PREPARING"}, format="json")
        titles = [n["title"] for n in student_client.get("/api/v1/notifications/").data["results"]]
        assert {"Order placed", "Payment received", "Order is being prepared"} <= set(titles)
        assert student_client.get("/api/v1/notifications/unread-count/").data["unread"] == 3
        nid = student_client.get("/api/v1/notifications/").data["results"][0]["id"]
        assert student_client.post(f"/api/v1/notifications/{nid}/read/").data["is_read"] is True
        assert student_client.post("/api/v1/notifications/read-all/").data["marked_read"] == 2
        assert admin_client.get("/api/v1/notifications/").data["count"] == 1  # "New order"


@pytest.mark.django_db
class TestAnalytics:
    def test_dashboard_sales_top_items_platform(self, paid_order, place, dosa, student_client, admin_client, super_client):
        unpaid = place([{"food_item": dosa.id, "quantity": 1}]).data["id"]  # must not count as revenue
        d = admin_client.get("/api/v1/analytics/dashboard/").data
        assert Decimal(d["revenue_today"]) == Decimal("80.00") and d["orders_today"] == 2 and d["pending_payment"] == 1
        for period in ("daily", "weekly", "monthly"):
            s = admin_client.get(f"/api/v1/analytics/sales/?period={period}").data
            assert s["totals"]["orders"] == 1 and Decimal(s["totals"]["revenue"]) == Decimal("80.00") and len(s["series"]) == 1
        assert admin_client.get("/api/v1/analytics/sales/?period=hourly").status_code == 400
        assert admin_client.get("/api/v1/analytics/sales/?start=2030-01-02&end=2030-01-01").status_code == 400
        top = admin_client.get("/api/v1/analytics/top-items/").data
        assert top[0]["name"] == "Masala Dosa" and top[0]["quantity_sold"] == 2
        assert student_client.get("/api/v1/analytics/dashboard/").status_code == 403
        assert admin_client.get("/api/v1/analytics/platform/").status_code == 403
        p = super_client.get("/api/v1/analytics/platform/").data
        assert p["total_orders"] == 2 and p["orders_by_status"]["CONFIRMED"] == 1


@pytest.mark.django_db
def test_swagger_schema_generates(anon):
    assert anon.get("/api/schema/").status_code == 200
    assert anon.get("/api/docs/").status_code == 200
