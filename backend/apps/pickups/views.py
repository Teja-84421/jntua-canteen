from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from django.db.models import ProtectedError
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsCanteenStaff, ReadOnlyOrCanteenStaff
from apps.accounts.services import log_action
from apps.core.exceptions import ConflictError

from .models import PickupSlot
from .serializers import PickupSlotSerializer, QRVerifySerializer


class PickupSlotViewSet(viewsets.ModelViewSet):
    """Students see bookable slots (active, upcoming, not full); staff manage all.

    Query params: date (YYYY-MM-DD).
    """

    serializer_class = PickupSlotSerializer
    permission_classes = [ReadOnlyOrCanteenStaff]
    pagination_class = None

    def get_queryset(self):
        qs = PickupSlot.objects.all()
        user = self.request.user
        if not (user.is_authenticated and user.is_canteen_staff):
            now = timezone.localtime()
            qs = qs.filter(is_active=True, date__gte=now.date()).exclude(date=now.date(), start_time__lte=now.time())
        if date := self.request.query_params.get("date"):
            qs = qs.filter(date=date)
        return qs

    def perform_create(self, serializer):
        slot = serializer.save()
        log_action(self.request.user, "slot.create", "PickupSlot", slot.pk, date=str(slot.date))

    def perform_update(self, serializer):
        slot = serializer.save()
        log_action(self.request.user, "slot.update", "PickupSlot", slot.pk)

    def destroy(self, request, *args, **kwargs):
        slot = self.get_object()
        try:
            slot.delete()
        except ProtectedError:
            raise ConflictError("This slot has orders. Deactivate it instead (set is_active=false).")
        log_action(request.user, "slot.delete", "PickupSlot", kwargs.get("pk"))
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema(request=QRVerifySerializer, responses=OpenApiTypes.OBJECT)
class VerifyQRView(APIView):
    """Canteen staff scan a student's QR code; completes the order exactly once."""

    permission_classes = [IsCanteenStaff]

    def post(self, request):
        s = QRVerifySerializer(data=request.data)
        s.is_valid(raise_exception=True)
        from apps.orders.serializers import OrderSerializer
        from apps.orders.services import verify_pickup_qr

        order = verify_pickup_qr(s.validated_data["token"], request.user)
        log_action(request.user, "order.pickup_verified", "Order", order.pk, order_number=order.order_number)
        return Response(OrderSerializer(order).data)
