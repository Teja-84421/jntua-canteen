from django.db.models.signals import post_save
from django.dispatch import receiver

from apps.food.models import FoodItem

from .models import Inventory


@receiver(post_save, sender=FoodItem)
def create_inventory(sender, instance, created, **kwargs):
    if created:
        Inventory.objects.get_or_create(food_item=instance)
