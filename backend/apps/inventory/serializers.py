from rest_framework import serializers

from .models import Inventory, StockMovement


class InventorySerializer(serializers.ModelSerializer):
    food_item_id = serializers.IntegerField(read_only=True)
    food_item_name = serializers.CharField(source="food_item.name", read_only=True)
    category_name = serializers.CharField(source="food_item.category.name", read_only=True)
    is_low = serializers.BooleanField(read_only=True)

    class Meta:
        model = Inventory
        fields = ["food_item_id", "food_item_name", "category_name", "quantity", "low_stock_threshold", "is_low", "updated_at"]


class StockAdjustSerializer(serializers.Serializer):
    change = serializers.IntegerField(help_text="Positive to add stock, negative to remove.")
    reason = serializers.CharField(max_length=120, default="manual adjustment")
    low_stock_threshold = serializers.IntegerField(min_value=0, required=False)


class StockMovementSerializer(serializers.ModelSerializer):
    food_item_name = serializers.CharField(source="food_item.name", read_only=True)

    class Meta:
        model = StockMovement
        fields = ["id", "food_item", "food_item_name", "change", "quantity_after", "reason", "order", "created_by", "created_at"]
