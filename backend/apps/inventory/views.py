from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from django.shortcuts import get_object_or_404
from rest_framework import generics
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsCanteenStaff
from apps.accounts.services import log_action
from apps.food.models import FoodItem

from .models import Inventory, StockMovement
from .serializers import InventorySerializer, StockAdjustSerializer, StockMovementSerializer
from .services import adjust_stock


class InventoryListView(generics.ListAPIView):
    permission_classes = [IsCanteenStaff]
    serializer_class = InventorySerializer

    def get_queryset(self):
        qs = Inventory.objects.select_related("food_item__category").order_by("food_item__name")
        if self.request.query_params.get("low_stock") == "true":
            from django.db.models import F

            qs = qs.filter(quantity__lte=F("low_stock_threshold"))
        return qs


@extend_schema(request=StockAdjustSerializer, responses=InventorySerializer)
class StockAdjustView(APIView):
    permission_classes = [IsCanteenStaff]

    def post(self, request, food_item_id):
        get_object_or_404(FoodItem, pk=food_item_id)
        s = StockAdjustSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        inv = adjust_stock(food_item_id, d["change"], d["reason"], actor=request.user)
        if "low_stock_threshold" in d:
            inv.low_stock_threshold = d["low_stock_threshold"]
            inv.save(update_fields=["low_stock_threshold", "updated_at"])
        log_action(request.user, "inventory.adjust", "FoodItem", food_item_id, change=d["change"], reason=d["reason"])
        inv.refresh_from_db()
        return Response(InventorySerializer(inv).data)


class StockMovementListView(generics.ListAPIView):
    permission_classes = [IsCanteenStaff]
    serializer_class = StockMovementSerializer

    def get_queryset(self):
        qs = StockMovement.objects.select_related("food_item")
        if food := self.request.query_params.get("food_item"):
            qs = qs.filter(food_item_id=food)
        return qs
