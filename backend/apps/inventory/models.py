from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class Inventory(TimeStampedModel):
    food_item = models.OneToOneField("food.FoodItem", on_delete=models.CASCADE, related_name="inventory")
    quantity = models.PositiveIntegerField(default=0)
    low_stock_threshold = models.PositiveIntegerField(default=5)

    class Meta:
        verbose_name_plural = "inventory"

    @property
    def is_low(self):
        return self.quantity <= self.low_stock_threshold

    def __str__(self):
        return f"{self.food_item} x {self.quantity}"


class StockMovement(models.Model):
    """Append-only ledger of every stock change."""

    food_item = models.ForeignKey("food.FoodItem", on_delete=models.CASCADE, related_name="stock_movements")
    change = models.IntegerField()
    quantity_after = models.PositiveIntegerField()
    reason = models.CharField(max_length=120)
    order = models.ForeignKey("orders.Order", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["food_item", "-created_at"])]
        constraints = [models.CheckConstraint(condition=~models.Q(change=0), name="stock_movement_nonzero")]
