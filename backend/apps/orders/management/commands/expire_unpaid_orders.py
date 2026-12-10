from django.core.management.base import BaseCommand

from apps.orders.services import expire_unpaid_orders


class Command(BaseCommand):
    help = "Cancel orders that were not paid within PAYMENT_WINDOW_MINUTES (run every few minutes via cron)."

    def handle(self, *args, **options):
        self.stdout.write(f"Cancelled {expire_unpaid_orders()} unpaid order(s).")
