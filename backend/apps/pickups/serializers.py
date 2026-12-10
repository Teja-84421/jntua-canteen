from django.utils import timezone
from rest_framework import serializers

from .models import PickupSlot


class PickupSlotSerializer(serializers.ModelSerializer):
    available_capacity = serializers.IntegerField(read_only=True)

    class Meta:
        model = PickupSlot
        fields = ["id", "date", "start_time", "end_time", "capacity", "booked_count", "available_capacity", "is_active"]
        read_only_fields = ["booked_count"]

    def validate(self, attrs):
        inst = self.instance
        date = attrs.get("date", inst.date if inst else None)
        start = attrs.get("start_time", inst.start_time if inst else None)
        end = attrs.get("end_time", inst.end_time if inst else None)
        if start and end and end <= start:
            raise serializers.ValidationError("end_time must be after start_time.")
        if inst is None and date and date < timezone.localdate():
            raise serializers.ValidationError({"date": "Cannot create a slot in the past."})
        if inst is not None and "capacity" in attrs and attrs["capacity"] < inst.booked_count:
            raise serializers.ValidationError({"capacity": f"Capacity cannot be below existing bookings ({inst.booked_count})."})
        return attrs


class QRVerifySerializer(serializers.Serializer):
    token = serializers.CharField(max_length=128)
