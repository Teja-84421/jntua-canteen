import secrets
from decimal import Decimal

from django.conf import settings
from django.db import transaction

from apps.core.exceptions import BusinessRuleError, ConflictError
from apps.orders.models import Order
from apps.orders.services import mark_order_paid

from . import gateway
from .models import Payment


@transaction.atomic
def initiate_payment(order_id, user):
    order = Order.objects.select_for_update().filter(pk=order_id, user=user).first()
    if order is None:
        raise BusinessRuleError("Order not found.")
    if order.status != Order.Status.PENDING_PAYMENT:
        raise BusinessRuleError("This order is not awaiting payment.")
    payment = order.payments.filter(status=Payment.Status.CREATED).first()
    if payment is None:
        paise = int((order.total_amount * Decimal(100)).to_integral_value())
        payment = Payment.objects.create(
            order=order, amount=order.total_amount,
            gateway_order_id=gateway.create_gateway_order(paise, order.order_number),
        )
    return payment


@transaction.atomic
def verify_payment(user, gateway_order_id, gateway_payment_id, signature):
    """The ONLY way an order becomes paid. The client's claim is never trusted: we recompute the signature."""
    payment = Payment.objects.select_for_update().select_related("order").filter(gateway_order_id=gateway_order_id, order__user=user).first()
    if payment is None:
        raise BusinessRuleError("Payment not found.")
    if payment.status == Payment.Status.SUCCESS:
        return payment  # idempotent
    if payment.status != Payment.Status.CREATED:
        raise ConflictError("This payment can no longer be verified.")
    if not gateway.signature_is_valid(gateway_order_id, gateway_payment_id, signature):
        raise BusinessRuleError("Payment signature verification failed.")
    mark_order_paid(payment.order_id)  # raises if the order was cancelled/expired meanwhile
    payment.gateway_payment_id = gateway_payment_id
    payment.gateway_signature = signature
    payment.status = Payment.Status.SUCCESS
    payment.save(update_fields=["gateway_payment_id", "gateway_signature", "status", "updated_at"])
    return payment


def mock_confirm(user, order_id):
    """Dev-only: simulate a successful gateway payment end to end (still goes through verify_payment)."""
    if not settings.PAYMENT_MOCK_MODE:
        raise BusinessRuleError("Mock payments are disabled.")
    payment = initiate_payment(order_id, user)
    payment_id = "pay_mock_" + secrets.token_hex(8)
    return verify_payment(user, payment.gateway_order_id, payment_id, gateway.sign(payment.gateway_order_id, payment_id))


def flag_refund(order):
    """Payment for a cancelled order is marked REFUND_PENDING. Issuing the actual gateway refund is a later step."""
    order.payments.filter(status=Payment.Status.SUCCESS).update(status=Payment.Status.REFUND_PENDING)
