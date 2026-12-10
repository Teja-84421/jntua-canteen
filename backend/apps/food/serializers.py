from django.db.models import Count, Q
from rest_framework import serializers

from .models import Category, FoodItem


class CategorySerializer(serializers.ModelSerializer):
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ["id", "name", "description", "is_active", "item_count"]

    def get_item_count(self, obj) -> int:
        # the view annotates `active_item_count`; fall back to a query for other callers
        if hasattr(obj, "active_item_count"):
            return obj.active_item_count
        return obj.items.filter(is_active=True).count()


class FoodItemSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    available_quantity = serializers.SerializerMethodField()
    is_available = serializers.SerializerMethodField()
    initial_stock = serializers.IntegerField(write_only=True, required=False, min_value=0)

    class Meta:
        model = FoodItem
        fields = [
            "id", "category", "category_name", "name", "description", "price", "image",
            "is_vegetarian", "preparation_minutes", "is_active",
            "available_quantity", "is_available", "initial_stock",
        ]

    def get_available_quantity(self, obj) -> int:
        inv = getattr(obj, "inventory", None)
        return inv.quantity if inv else 0

    def get_is_available(self, obj) -> bool:
        return obj.is_active and self.get_available_quantity(obj) > 0

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError("Price must be greater than zero.")
        return value

    def validate_category(self, value):
        if not value.is_active:
            raise serializers.ValidationError("Category is not active.")
        return value

    def create(self, validated_data):
        initial_stock = validated_data.pop("initial_stock", 0)
        item = super().create(validated_data)
        if initial_stock:
            from apps.inventory.services import adjust_stock

            adjust_stock(item.id, initial_stock, reason="initial stock", actor=self.context["request"].user)
            # re-fetch so the response shows the stock we just added (not a cached empty inventory row)
            item = FoodItem.objects.select_related("category", "inventory").get(pk=item.pk)
        return item

    def update(self, instance, validated_data):
        validated_data.pop("initial_stock", None)  # stock changes go through the inventory API
        return super().update(instance, validated_data)
