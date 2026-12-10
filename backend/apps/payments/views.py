from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from django.conf import settings
from rest_framework import generics, status
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsStudent

from . import gateway, services
from .models import Payment
from .serializers import PaymentInitiateSerializer, PaymentSerializer, PaymentVerifySerializer


class StudentOrSuperAdmin(BasePermission):
    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and (u.is_student or u.is_super_admin))


@extend_schema(request=PaymentInitiateSerializer, responses=OpenApiTypes.OBJECT)
class PaymentInitiateView(APIView):
    """Step 1: create a gateway order for an unpaid order. Amount comes from the DB, not the client."""

    permission_classes = [IsStudent]

    def post(self, request):
        s = PaymentInitiateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        payment = services.initiate_payment(s.validated_data["order"], request.user)
        return Response({
            "payment": PaymentSerializer(payment).data,
            "gateway_key_id": gateway.key_id(),
            "amount_paise": int(payment.amount * 100),
            "mock_mode": settings.PAYMENT_MOCK_MODE,
        }, status=status.HTTP_201_CREATED)


@extend_schema(request=PaymentVerifySerializer, responses=PaymentSerializer)
class PaymentVerifyView(APIView):
    """Step 2: after checkout, send Razorpay's three values; the server verifies the signature."""

    permission_classes = [IsStudent]

    def post(self, request):
        s = PaymentVerifySerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        payment = services.verify_payment(request.user, d["razorpay_order_id"], d["razorpay_payment_id"], d["razorpay_signature"])
        return Response(PaymentSerializer(payment).data)


@extend_schema(request=PaymentInitiateSerializer, responses=PaymentSerializer)
class MockConfirmView(APIView):
    """Development only (PAYMENT_MOCK_MODE=True): simulate a successful payment."""

    permission_classes = [IsStudent]

    def post(self, request):
        s = PaymentInitiateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        return Response(PaymentSerializer(services.mock_confirm(request.user, s.validated_data["order"])).data)


class PaymentListView(generics.ListAPIView):
    """Students: own payments. Super admin: all payments (?status=, ?order=)."""

    permission_classes = [StudentOrSuperAdmin]
    serializer_class = PaymentSerializer

    def get_queryset(self):
        qs = Payment.objects.select_related("order").order_by("-created_at")
        if not self.request.user.is_super_admin:
            qs = qs.filter(order__user=self.request.user)
        if st := self.request.query_params.get("status"):
            qs = qs.filter(status=st)
        if order := self.request.query_params.get("order"):
            qs = qs.filter(order_id=order)
        return qs
