from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsCanteenStaff, IsStudent
from apps.accounts.services import log_action
from apps.core.exceptions import BusinessRuleError

from . import services
from .models import Order
from .serializers import OrderCreateSerializer, OrderSerializer, OrderStatusUpdateSerializer


def orders_for(user):
    """Students see only their own orders; canteen staff see all."""
    qs = Order.objects.select_related("user", "pickup_slot").prefetch_related("items", "payments")
    return qs if user.is_canteen_staff else qs.filter(user=user)


class OrderListCreateView(generics.ListCreateAPIView):
    """POST: student places an order. GET: students list their own; staff list all.

    Staff filters: status, date (pickup date), search (order number / email).
    """

    serializer_class = OrderSerializer

    def get_permissions(self):
        return [IsStudent()] if self.request.method == "POST" else super().get_permissions()

    def get_queryset(self):
        qs = orders_for(self.request.user)
        p = self.request.query_params
        if p.get("status"):
            qs = qs.filter(status=p["status"])
        if p.get("date"):
            qs = qs.filter(pickup_slot__date=p["date"])
        if p.get("search"):
            from django.db.models import Q

            qs = qs.filter(Q(order_number__icontains=p["search"]) | Q(user__email__icontains=p["search"]))
        return qs

    def get_serializer_class(self):
        return OrderCreateSerializer if self.request.method == "POST" else OrderSerializer

    def create(self, request, *args, **kwargs):
        s = OrderCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        order = services.place_order(request.user, s.validated_data["pickup_slot"], s.validated_data["items"], s.validated_data["notes"])
        order = orders_for(request.user).get(pk=order.pk)
        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)


class OrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderSerializer

    def get_queryset(self):
        return orders_for(self.request.user)  # other students' orders -> 404


@extend_schema(request=None, responses=OrderSerializer)
class OrderCancelView(APIView):
    def post(self, request, pk):
        order = get_object_or_404(orders_for(request.user), pk=pk)
        reason = str(request.data.get("reason", ""))
        order = services.cancel_order(order.pk, request.user, reason)
        if request.user.is_canteen_staff:
            log_action(request.user, "order.cancel", "Order", order.pk, reason=reason)
        return Response(OrderSerializer(orders_for(request.user).get(pk=order.pk)).data)


@extend_schema(request=OrderStatusUpdateSerializer, responses=OrderSerializer)
class OrderStatusView(APIView):
    permission_classes = [IsCanteenStaff]

    def post(self, request, pk):
        s = OrderStatusUpdateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        order = get_object_or_404(Order, pk=pk)
        order = services.update_order_status(order.pk, s.validated_data["status"], request.user)
        log_action(request.user, "order.status", "Order", order.pk, status=order.status)
        return Response(OrderSerializer(orders_for(request.user).get(pk=order.pk)).data)


@extend_schema(request=None, responses=OpenApiTypes.BINARY)
class OrderQRView(APIView):
    """PNG image of the pickup QR code. Only the order's owner may fetch it."""

    permission_classes = [IsStudent]

    def get(self, request, pk):
        import io

        import qrcode

        order = get_object_or_404(Order, pk=pk, user=request.user)
        if order.status not in (Order.Status.CONFIRMED, Order.Status.PREPARING, Order.Status.READY):
            raise BusinessRuleError("QR code is available only for paid, active orders.")
        buf = io.BytesIO()
        qrcode.make(order.qr_token).save(buf, format="PNG")
        return HttpResponse(buf.getvalue(), content_type="image/png")
