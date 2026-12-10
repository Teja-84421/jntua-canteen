from django.db import models

from apps.core.models import TimeStampedModel


class Payment(TimeStampedModel):
    class Status(models.TextChoices):
        CREATED = "CREATED", "Created"
        SUCCESS = "SUCCESS", "Success"
        FAILED = "FAILED", "Failed"
        REFUND_PENDING = "REFUND_PENDING", "Refund pending"

    order = models.ForeignKey("orders.Order", on_delete=models.PROTECT, related_name="payments")
    gateway_order_id = models.CharField(max_length=64, unique=True)  # Razorpay order id
    gateway_payment_id = models.CharField(max_length=64, blank=True)
    gateway_signature = models.CharField(max_length=128, blank=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=3, default="INR")
    status = models.CharField(max_length=15, choices=Status.choices, default=Status.CREATED)

    class Meta:
        ordering = ["id"]
        constraints = [
            # At most one successful payment per order.
            models.UniqueConstraint(fields=["order"], condition=models.Q(status="SUCCESS"), name="one_success_payment_per_order"),
            models.CheckConstraint(condition=models.Q(amount__gt=0), name="payment_amount_positive"),
            # the same gateway transaction can never be recorded twice
            models.UniqueConstraint(
                fields=["gateway_payment_id"], condition=~models.Q(gateway_payment_id=""), name="uniq_gateway_payment_id"
            ),
        ]
        indexes = [models.Index(fields=["status", "-created_at"])]
