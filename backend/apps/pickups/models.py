import datetime

from django.db import models
from django.utils import timezone

from apps.core.models import TimeStampedModel


class PickupSlot(TimeStampedModel):
    date = models.DateField(db_index=True)
    start_time = models.TimeField()
    end_time = models.TimeField()
    capacity = models.PositiveSmallIntegerField(help_text="Maximum number of orders for this slot.")
    booked_count = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["date", "start_time"]
        constraints = [
            models.UniqueConstraint(fields=["date", "start_time"], name="uniq_slot_date_start"),
            models.CheckConstraint(condition=models.Q(end_time__gt=models.F("start_time")), name="slot_end_after_start"),
            models.CheckConstraint(condition=models.Q(booked_count__lte=models.F("capacity")), name="slot_not_overbooked"),
            models.CheckConstraint(condition=models.Q(capacity__gt=0), name="slot_capacity_positive"),
        ]

    @property
    def starts_at(self):
        return timezone.make_aware(datetime.datetime.combine(self.date, self.start_time))

    @property
    def available_capacity(self):
        return self.capacity - self.booked_count

    def __str__(self):
        return f"{self.date} {self.start_time:%H:%M}-{self.end_time:%H:%M}"
