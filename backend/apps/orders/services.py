"""Order business logic. Views stay thin; everything that changes state lives here.

Lock order used everywhere (prevents deadlocks): order -> pickup slot -> inventory rows (by id).
"""
import secrets
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.core.exceptions import BusinessRuleError, ConflictError
from apps.food.models import FoodItem
from apps.inventory import services as inventory
from apps.inventory.models import Inventory
from apps.notifications.models import Notification
from apps.notifications.services import notify, notify_staff
from apps.pickups.models import PickupSlot

from .models import Order, OrderItem

STATUS_MESSAGES = {
    Order.Status.PREPARING: ("Order is being prepared", "Your order {n} is now being prepared."),
    Order.Status.READY: ("Order is ready", "Your order {n} is ready. Show your QR code at the counter."),
    Order.Status.COMPLETED: ("Order collected", "Order {n} was collected. Enjoy your meal!"),
}


def _new_order_number():
    while True:
        number = "JC" + timezone.localdate().strftime("%y%m%d") + secrets.token_hex(2).upper()
        if not Order.objects.filter(order_number=number).exists():
            return number


@transaction.atomic
def place_order(user, slot_id, items, notes=""):
    """items: list of {"food_item": <id>, "quantity": <int>} (already de-duplicated by the serializer)."""
    quantities = {i["food_item"]: i["quantity"] for i in items}

    slot = PickupSlot.objects.select_for_update().filter(pk=slot_id).first()
    if slot is None or not slot.is_active:
        raise BusinessRuleError("Pickup slot is not available.")
    lead = timedelta(minutes=settings.ORDER_MIN_LEAD_MINUTES)
    if slot.starts_at < timezone.now() + lead:
        raise BusinessRuleError(f"Orders must be placed at least {settings.ORDER_MIN_LEAD_MINUTES} minutes before the slot starts.")
    if slot.booked_count >= slot.capacity:
        raise ConflictError("This pickup slot is full.")

    foods = {f.id: f for f in FoodItem.objects.filter(id__in=quantities, is_active=True, category__is_active=True)}
    missing = set(quantities) - set(foods)
    if missing:
        raise BusinessRuleError(f"Some items are unavailable: {sorted(missing)}.")

    invs = inventory.lock_inventories(quantities.keys())
    for food_id, qty in quantities.items():
        available = invs[food_id].quantity if food_id in invs else 0
        if available < qty:
            raise ConflictError(f"Only {available} of '{foods[food_id].name}' left.")

    # Price is always computed here from current database prices.
    total = Decimal("0.00")
    lines = []
    for food_id, qty in quantities.items():
        food = foods[food_id]
        line_total = food.price * qty
        total += line_total
        lines.append(OrderItem(food_item=food, item_name=food.name, unit_price=food.price, quantity=qty, line_total=line_total))

    order = Order.objects.create(
        order_number=_new_order_number(), user=user, pickup_slot=slot, total_amount=total,
        notes=notes, qr_token=secrets.token_urlsafe(32),
    )
    for line in lines:
        line.order = order
    OrderItem.objects.bulk_create(lines)

    inventory.deduct_for_order(order, quantities)
    slot.booked_count += 1
    slot.save(update_fields=["booked_count", "updated_at"])

    notify(user, "Order placed", f"Order {order.order_number} created. Complete payment within {settings.PAYMENT_WINDOW_MINUTES} minutes.", order=order)
    return order


def _release_resources(order, reason):
    slot = PickupSlot.objects.select_for_update().get(pk=order.pickup_slot_id)
    slot.booked_count = max(slot.booked_count - 1, 0)
    slot.save(update_fields=["booked_count", "updated_at"])
    inventory.restock_for_order(order, reason)


@transaction.atomic
def cancel_order(order_id, actor, reason=""):
    order = Order.objects.select_for_update().get(pk=order_id)
    is_owner_student = actor is not None and actor.is_student
    if order.status == Order.Status.CANCELLED:
        raise ConflictError("Order is already cancelled.")

    if is_owner_student:
        if order.user_id != actor.id:
            raise BusinessRuleError("Not allowed.")  # views hide other users' orders; defence in depth
        allowed = {Order.Status.PENDING_PAYMENT, Order.Status.CONFIRMED}
        if order.status not in allowed:
            raise BusinessRuleError("This order can no longer be cancelled.")
        cutoff = timedelta(minutes=settings.STUDENT_CANCEL_CUTOFF_MINUTES)
        if order.status == Order.Status.CONFIRMED and order.pickup_slot.starts_at - timezone.now() < cutoff:
            raise BusinessRuleError(f"Paid orders can only be cancelled up to {settings.STUDENT_CANCEL_CUTOFF_MINUTES} minutes before pickup.")
    elif not order.can_transition_to(Order.Status.CANCELLED):
        raise BusinessRuleError(f"A {order.get_status_display().lower()} order cannot be cancelled.")

    was_paid = order.status in Order.PAID_STATUSES
    order.status = Order.Status.CANCELLED
    order.cancelled_reason = reason[:255]
    order.save(update_fields=["status", "cancelled_reason", "updated_at"])
    _release_resources(order, "cancelled")

    if was_paid:
        from apps.payments.services import flag_refund

        flag_refund(order)
    notify(order.user, "Order cancelled", f"Order {order.order_number} was cancelled." + (" A refund will be processed." if was_paid else ""), order=order)
    return order


@transaction.atomic
def mark_order_paid(order_id):
    """Called only by the payments service after server-side verification."""
    order = Order.objects.select_for_update().get(pk=order_id)
    if order.status == Order.Status.CONFIRMED:
        return order  # idempotent
    if order.status != Order.Status.PENDING_PAYMENT:
        raise BusinessRuleError("Order is not awaiting payment.")
    order.status = Order.Status.CONFIRMED
    order.save(update_fields=["status", "updated_at"])
    notify(order.user, "Payment received", f"Payment for order {order.order_number} succeeded.", Notification.Kind.PAYMENT, order=order)
    notify_staff("New order", f"Order {order.order_number} is confirmed for {order.pickup_slot}.", order=order)
    return order


@transaction.atomic
def update_order_status(order_id, new_status, actor):
    order = Order.objects.select_for_update().get(pk=order_id)
    if new_status == Order.Status.CANCELLED:
        return cancel_order(order_id, actor, reason="Cancelled by canteen")
    if new_status in (Order.Status.COMPLETED, Order.Status.CONFIRMED):
        raise BusinessRuleError("COMPLETED is set only by scanning the pickup QR code; CONFIRMED only by verified payment.")
    if not order.can_transition_to(new_status):
        raise BusinessRuleError(f"Cannot change status from {order.status} to {new_status}.")
    order.status = new_status
    order.save(update_fields=["status", "updated_at"])
    title, msg = STATUS_MESSAGES[new_status]
    notify(order.user, title, msg.format(n=order.order_number), order=order)
    return order


@transaction.atomic
def verify_pickup_qr(token, actor):
    # select_for_update serialises concurrent scans of the same QR code.
    order = Order.objects.select_for_update().select_related("user").filter(qr_token=token).first()
    if order is None:
        raise BusinessRuleError("Invalid QR code.")
    if order.qr_used_at is not None or order.status == Order.Status.COMPLETED:
        raise ConflictError("This QR code has already been used.")
    if order.status == Order.Status.CANCELLED:
        raise BusinessRuleError("This order was cancelled.")
    if order.status != Order.Status.READY:
        raise BusinessRuleError(f"Order is not ready for pickup (status: {order.status}).")
    order.status = Order.Status.COMPLETED
    order.qr_used_at = timezone.now()
    order.save(update_fields=["status", "qr_used_at", "updated_at"])
    title, msg = STATUS_MESSAGES[Order.Status.COMPLETED]
    notify(order.user, title, msg.format(n=order.order_number), order=order)
    return order


def expire_unpaid_orders():
    """Cancel orders still unpaid after PAYMENT_WINDOW_MINUTES; returns how many were cancelled."""
    cutoff = timezone.now() - timedelta(minutes=settings.PAYMENT_WINDOW_MINUTES)
    ids = list(Order.objects.filter(status=Order.Status.PENDING_PAYMENT, created_at__lt=cutoff).values_list("id", flat=True))
    count = 0
    for order_id in ids:
        try:
            cancel_order(order_id, actor=None, reason="Payment not completed in time")
            count += 1
        except BusinessRuleError:
            continue
    return count
