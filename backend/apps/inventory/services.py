"""Stock changes. Every function must run inside transaction.atomic() and
locks inventory rows with SELECT ... FOR UPDATE (a no-op on SQLite, real
row-level locking on PostgreSQL)."""
from django.db import transaction

from apps.core.exceptions import BusinessRuleError

from .models import Inventory, StockMovement


def lock_inventories(food_ids):
    """Lock rows in ascending id order so concurrent orders cannot deadlock."""
    rows = Inventory.objects.select_for_update().filter(food_item_id__in=food_ids).order_by("food_item_id")
    return {inv.food_item_id: inv for inv in rows}


def _record(inv, change, reason, order=None, actor=None):
    StockMovement.objects.create(
        food_item_id=inv.food_item_id, change=change, quantity_after=inv.quantity, reason=reason, order=order, created_by=actor
    )


def deduct_for_order(order, quantities):
    """quantities: {food_item_id: qty}. Caller has already validated availability under lock."""
    invs = lock_inventories(quantities.keys())
    for food_id, qty in sorted(quantities.items()):
        inv = invs[food_id]
        if inv.quantity < qty:  # defensive re-check
            raise BusinessRuleError(f"Insufficient stock for item {food_id}.")
        inv.quantity -= qty
        inv.save(update_fields=["quantity", "updated_at"])
        _record(inv, -qty, f"order {order.order_number}", order=order)


def restock_for_order(order, reason):
    quantities = {i.food_item_id: i.quantity for i in order.items.all()}
    invs = lock_inventories(quantities.keys())
    for food_id, qty in sorted(quantities.items()):
        inv = invs[food_id]
        inv.quantity += qty
        inv.save(update_fields=["quantity", "updated_at"])
        _record(inv, qty, f"{reason} {order.order_number}", order=order)


@transaction.atomic
def adjust_stock(food_item_id, change, reason, actor=None):
    inv = lock_inventories([food_item_id]).get(food_item_id)
    if inv is None:
        inv = Inventory.objects.create(food_item_id=food_item_id)
    if change == 0:
        raise BusinessRuleError("Change must not be zero.")
    if inv.quantity + change < 0:
        raise BusinessRuleError("Stock cannot go below zero.")
    inv.quantity += change
    inv.save(update_fields=["quantity", "updated_at"])
    _record(inv, change, reason, actor=actor)
    return inv
