"""Idempotent demo data for local development. Never deletes anything; refuses to run unless DEBUG is on."""
import datetime
from decimal import Decimal

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from apps.accounts.models import User
from apps.food.models import Category, FoodItem
from apps.inventory.services import adjust_stock
from apps.pickups.models import PickupSlot

DEMO_PASSWORD = "Demo@12345"  # local development only
MENU = {
    "Breakfast": [("Idli (2 pcs)", "30"), ("Masala Dosa", "50"), ("Pongal", "40")],
    "Meals": [("Veg Meals", "70"), ("Curd Rice", "45")],
    "Snacks": [("Samosa", "15"), ("Veg Puff", "20")],
    "Beverages": [("Tea", "10"), ("Coffee", "15")],
}


class Command(BaseCommand):
    help = "Create demo users, menu, stock and tomorrow's pickup slots (safe to re-run)."

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("seed_demo only runs when DJANGO_DEBUG=True.")
        for email, role, name in [
            ("superadmin@jntua.local", User.Role.SUPER_ADMIN, "Super Admin"),
            ("canteen@jntua.local", User.Role.CANTEEN_ADMIN, "Canteen Admin"),
            ("student@jntua.local", User.Role.STUDENT, "Demo Student"),
        ]:
            if not User.objects.filter(email=email).exists():
                if role == User.Role.SUPER_ADMIN:
                    User.objects.create_superuser(email=email, password=DEMO_PASSWORD, first_name=name)
                else:
                    User.objects.create_user(email=email, password=DEMO_PASSWORD, first_name=name, role=role)
        for cat_name, items in MENU.items():
            cat, _ = Category.objects.get_or_create(name=cat_name)
            for name, price in items:
                item, created = FoodItem.objects.get_or_create(category=cat, name=name, defaults={"price": Decimal(price)})
                if created:
                    adjust_stock(item.id, 50, "demo seed")
        tomorrow = timezone.localdate() + datetime.timedelta(days=1)
        for hour in range(9, 17):
            PickupSlot.objects.get_or_create(
                date=tomorrow, start_time=datetime.time(hour, 0),
                defaults={"end_time": datetime.time(hour, 30), "capacity": 10},
            )
        self.stdout.write(self.style.SUCCESS(f"Demo data ready. Demo password for all demo users: {DEMO_PASSWORD}"))
