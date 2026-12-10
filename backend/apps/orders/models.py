from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class Order(TimeStampedModel):
    class Status(models.TextChoices):
        PENDING_PAYMENT = "PENDING_PAYMENT", "Pending payment"
        CONFIRMED = "CONFIRMED", "Confirmed (paid)"
        PREPARING = "PREPARING", "Preparing"
        READY = "READY", "Ready for pickup"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    # Allowed status transitions. Anything not listed is rejected.
    TRANSITIONS = {
        Status.PENDING_PAYMENT: {Status.CONFIRMED, Status.CANCELLED},
        Status.CONFIRMED: {Status.PREPARING, Status.CANCELLED},
        Status.PREPARING: {Status.READY, Status.CANCELLED},
        Status.READY: {Status.COMPLETED},
        Status.COMPLETED: set(),
        Status.CANCELLED: set(),
    }
    PAID_STATUSES = (Status.CONFIRMED, Status.PREPARING, Status.READY, Status.COMPLETED)

    order_number = models.CharField(max_length=20, unique=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders")
    pickup_slot = models.ForeignKey("pickups.PickupSlot", on_delete=models.PROTECT, related_name="orders")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING_PAYMENT)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    notes = models.CharField(max_length=255, blank=True)
    qr_token = models.CharField(max_length=64, unique=True, editable=False)
    qr_used_at = models.DateTimeField(null=True, blank=True)
    cancelled_reason = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]  # id tie-break keeps pagination stable
        constraints = [
            models.CheckConstraint(condition=models.Q(total_amount__gte=0), name="order_total_non_negative"),
            # a QR code can only be marked used on a completed order
            models.CheckConstraint(
                condition=models.Q(qr_used_at__isnull=True) | models.Q(status="COMPLETED"), name="order_qr_used_only_when_completed"
            ),
        ]
        indexes = [
            models.Index(fields=["user", "-created_at"]),
            models.Index(fields=["status", "-created_at"]),
            models.Index(fields=["created_at"], name="order_created_at_idx"),
        ]

    def can_transition_to(self, new_status):
        return new_status in self.TRANSITIONS[self.status]

    def __str__(self):
        return self.order_number


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    food_item = models.ForeignKey("food.FoodItem", on_delete=models.PROTECT, related_name="order_items")
    item_name = models.CharField(max_length=120)  # snapshot, so history survives menu edits
    unit_price = models.DecimalField(max_digits=8, decimal_places=2)  # snapshot
    quantity = models.PositiveSmallIntegerField()
    line_total = models.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=models.Q(quantity__gt=0), name="orderitem_quantity_positive"),
            models.CheckConstraint(condition=models.Q(unit_price__gt=0), name="orderitem_price_positive"),
            models.CheckConstraint(condition=models.Q(line_total=models.F("unit_price") * models.F("quantity")), name="orderitem_line_total_correct"),
            models.UniqueConstraint(fields=["order", "food_item"], name="uniq_food_per_order"),
        ]
