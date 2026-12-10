from django.conf import settings
from rest_framework import serializers

from .models import Order, OrderItem


class OrderItemInputSerializer(serializers.Serializer):
    food_item = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1)

    def validate_quantity(self, value):
        if value > settings.MAX_QUANTITY_PER_ITEM:
            raise serializers.ValidationError(f"Maximum {settings.MAX_QUANTITY_PER_ITEM} per item.")
        return value


class OrderCreateSerializer(serializers.Serializer):
    """Note: no price, total or status fields are accepted from the client."""

    pickup_slot = serializers.IntegerField()
    items = OrderItemInputSerializer(many=True, allow_empty=False)
    notes = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")

    def validate_items(self, items):
        ids = [i["food_item"] for i in items]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError("Each food item may appear only once.")
        return items


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = ["food_item", "item_name", "unit_price", "quantity", "line_total"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    pickup_date = serializers.DateField(source="pickup_slot.date", read_only=True)
    pickup_start = serializers.TimeField(source="pickup_slot.start_time", read_only=True)
    pickup_end = serializers.TimeField(source="pickup_slot.end_time", read_only=True)
    customer_email = serializers.EmailField(source="user.email", read_only=True)
    customer_name = serializers.CharField(source="user.first_name", read_only=True)
    payment_status = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Order
        fields = [
            "id", "order_number", "status", "status_display", "payment_status", "total_amount", "notes",
            "pickup_slot", "pickup_date", "pickup_start", "pickup_end",
            "customer_email", "customer_name", "items", "qr_used_at", "cancelled_reason", "created_at", "updated_at",
        ]
        read_only_fields = fields

    def get_payment_status(self, obj) -> str:
        payments = list(obj.payments.all())  # prefetched in views
        return payments[-1].status if payments else "NOT_STARTED"


class OrderStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.Status.choices)
