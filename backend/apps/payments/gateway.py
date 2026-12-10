"""Thin wrapper around Razorpay so the rest of the code never touches the SDK.

Mock mode (no keys configured) is for local development only. The signature
scheme is identical to Razorpay's: HMAC-SHA256 of "<order_id>|<payment_id>".
"""
import hashlib
import hmac
import secrets

from django.conf import settings

MOCK_SECRET = "mock-secret-for-local-development"


def _secret():
    return MOCK_SECRET if settings.PAYMENT_MOCK_MODE else settings.RAZORPAY_KEY_SECRET


def key_id():
    return "mock_key" if settings.PAYMENT_MOCK_MODE else settings.RAZORPAY_KEY_ID


def create_gateway_order(amount_paise, receipt):
    if settings.PAYMENT_MOCK_MODE:
        return "order_mock_" + secrets.token_hex(8)
    import razorpay

    client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
    return client.order.create({"amount": amount_paise, "currency": "INR", "receipt": receipt})["id"]


def sign(gateway_order_id, gateway_payment_id):
    return hmac.new(_secret().encode(), f"{gateway_order_id}|{gateway_payment_id}".encode(), hashlib.sha256).hexdigest()


def signature_is_valid(gateway_order_id, gateway_payment_id, signature):
    return hmac.compare_digest(sign(gateway_order_id, gateway_payment_id), signature or "")
