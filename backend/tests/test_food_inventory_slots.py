import datetime

import pytest
from django.utils import timezone


@pytest.mark.django_db
class TestFood:
    def test_public_menu_hides_inactive_and_filters(self, anon, dosa, idli, category):
        idli.is_active = False
        idli.save()
        r = anon.get("/api/v1/food/items/")
        assert r.status_code == 200 and [i["name"] for i in r.data["results"]] == ["Masala Dosa"]
        assert anon.get("/api/v1/food/items/?search=dosa").data["count"] == 1
        assert anon.get("/api/v1/food/items/?max_price=10").data["count"] == 0
        assert anon.get(f"/api/v1/food/items/?category={category.id}&available=true").data["count"] == 1
        assert r.data["results"][0]["available_quantity"] == 10

    def test_only_staff_can_write(self, student_client, anon, admin_client, category):
        body = {"category": category.id, "name": "Vada", "price": "15.00", "initial_stock": 20}
        assert anon.post("/api/v1/food/items/", body, format="json").status_code == 401
        assert student_client.post("/api/v1/food/items/", body, format="json").status_code == 403
        r = admin_client.post("/api/v1/food/items/", body, format="json")
        assert r.status_code == 201 and r.data["available_quantity"] == 20

    def test_invalid_price_and_soft_delete(self, admin_client, category, dosa, anon):
        assert admin_client.post("/api/v1/food/items/", {"category": category.id, "name": "Bad", "price": "-5"}, format="json").status_code == 400
        assert admin_client.delete(f"/api/v1/food/items/{dosa.id}/").status_code == 204
        dosa.refresh_from_db()
        assert dosa.is_active is False
        assert anon.get(f"/api/v1/food/items/{dosa.id}/").status_code == 404

    def test_categories(self, admin_client, anon):
        assert admin_client.post("/api/v1/food/categories/", {"name": "Drinks"}, format="json").status_code == 201
        assert admin_client.post("/api/v1/food/categories/", {"name": "Drinks"}, format="json").status_code == 400
        assert anon.get("/api/v1/food/categories/").status_code == 200


@pytest.mark.django_db
class TestInventory:
    def test_adjust_and_ledger(self, admin_client, student_client, dosa):
        url = f"/api/v1/inventory/{dosa.id}/adjust/"
        assert student_client.post(url, {"change": 5}, format="json").status_code == 403
        r = admin_client.post(url, {"change": -4, "reason": "spoiled"}, format="json")
        assert r.status_code == 200 and r.data["quantity"] == 6
        assert admin_client.post(url, {"change": -100}, format="json").status_code == 400
        assert admin_client.post(url, {"change": 0}, format="json").status_code == 400
        assert admin_client.get(f"/api/v1/inventory/movements/?food_item={dosa.id}").data["count"] == 2
        assert admin_client.get("/api/v1/inventory/?low_stock=true").status_code == 200


@pytest.mark.django_db
class TestSlots:
    def test_students_see_only_bookable(self, student_client, admin_client, slot):
        today = timezone.localdate()
        admin_client.post("/api/v1/pickups/slots/", {"date": str(today + datetime.timedelta(days=1)), "start_time": "10:00", "end_time": "10:30", "capacity": 5}, format="json")
        inactive = admin_client.post("/api/v1/pickups/slots/", {"date": str(today + datetime.timedelta(days=2)), "start_time": "10:00", "end_time": "10:30", "capacity": 5, "is_active": False}, format="json")
        assert inactive.status_code == 201
        ids = [s["id"] for s in student_client.get("/api/v1/pickups/slots/").data]
        assert slot.id in ids and inactive.data["id"] not in ids

    def test_slot_validation(self, admin_client, student_client):
        y = str(timezone.localdate() - datetime.timedelta(days=1))
        t = str(timezone.localdate() + datetime.timedelta(days=1))
        assert admin_client.post("/api/v1/pickups/slots/", {"date": y, "start_time": "10:00", "end_time": "11:00", "capacity": 5}, format="json").status_code == 400
        assert admin_client.post("/api/v1/pickups/slots/", {"date": t, "start_time": "11:00", "end_time": "10:00", "capacity": 5}, format="json").status_code == 400
        assert student_client.post("/api/v1/pickups/slots/", {"date": t, "start_time": "10:00", "end_time": "11:00", "capacity": 5}, format="json").status_code == 403
        ok = {"date": t, "start_time": "10:00", "end_time": "11:00", "capacity": 5}
        assert admin_client.post("/api/v1/pickups/slots/", ok, format="json").status_code == 201
        assert admin_client.post("/api/v1/pickups/slots/", ok, format="json").status_code == 400  # duplicate start

    def test_cannot_delete_slot_with_orders_or_shrink_below_bookings(self, admin_client, place, dosa, slot):
        assert place([{"food_item": dosa.id, "quantity": 1}]).status_code == 201
        assert admin_client.delete(f"/api/v1/pickups/slots/{slot.id}/").status_code == 409
        slot.capacity = 2
        assert admin_client.patch(f"/api/v1/pickups/slots/{slot.id}/", {"capacity": 0}, format="json").status_code == 400
