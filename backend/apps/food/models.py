from django.db import models

from apps.core.models import TimeStampedModel


class Category(TimeStampedModel):
    name = models.CharField(max_length=60, unique=True)
    description = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "categories"

    def __str__(self):
        return self.name


class FoodItem(TimeStampedModel):
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="items")
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    price = models.DecimalField(max_digits=8, decimal_places=2)
    image = models.ImageField(upload_to="food/", blank=True, null=True)
    is_vegetarian = models.BooleanField(default=True)
    preparation_minutes = models.PositiveSmallIntegerField(default=10)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ["category__name", "name"]
        constraints = [
            models.UniqueConstraint(fields=["category", "name"], name="uniq_food_name_per_category"),
            models.CheckConstraint(condition=models.Q(preparation_minutes__gt=0), name="food_prep_minutes_positive"),
            models.CheckConstraint(condition=models.Q(price__gt=0), name="food_price_positive"),
        ]
        indexes = [models.Index(fields=["category", "is_active"], name="food_category_active_idx")]

    def __str__(self):
        return self.name
