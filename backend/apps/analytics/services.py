from datetime import datetime, time, timedelta

from django.contrib.auth import get_user_model
from django.db.models import Count, DecimalField, F, Sum, Value
from django.db.models.functions import Coalesce, TruncDate, TruncMonth, TruncWeek
from django.utils import timezone

from apps.orders.models import Order, OrderItem
from apps.payments.models import Payment

def day_bounds(start, end):
    """[start 00:00, end+1 00:00) in the project time zone, so created_at index range scans can be used
    (a `created_at__date` filter casts every row and cannot use the index)."""
    tz = timezone.get_current_timezone()
    first = timezone.make_aware(datetime.combine(start, time.min), tz)
    last = timezone.make_aware(datetime.combine(end + timedelta(days=1), time.min), tz)
    return first, last


ZERO = Value(0, output_field=DecimalField())
TRUNC = {"daily": TruncDate, "weekly": TruncWeek, "monthly": TruncMonth}


def paid_orders():
    """Revenue-generating orders: paid and not cancelled."""
    return Order.objects.filter(status__in=Order.PAID_STATUSES)


def dashboard():
    today = timezone.localdate()
    first, last = day_bounds(today, today)
    todays = paid_orders().filter(created_at__gte=first, created_at__lt=last)
    day = Order.objects.filter(created_at__gte=first, created_at__lt=last)
    return {
        "date": today,
        "orders_today": day.count(),
        "revenue_today": todays.aggregate(v=Coalesce(Sum("total_amount"), ZERO))["v"],
        "pending_payment": Order.objects.filter(status=Order.Status.PENDING_PAYMENT).count(),
        "to_prepare": Order.objects.filter(status__in=[Order.Status.CONFIRMED, Order.Status.PREPARING]).count(),
        "ready_for_pickup": Order.objects.filter(status=Order.Status.READY).count(),
        "completed_today": day.filter(status=Order.Status.COMPLETED).count(),
    }


def sales_report(period, start, end):
    first, last = day_bounds(start, end)
    qs = paid_orders().filter(created_at__gte=first, created_at__lt=last)
    rows = (
        qs.annotate(bucket=TRUNC[period]("created_at"))
        .values("bucket")
        .annotate(orders=Count("id"), revenue=Coalesce(Sum("total_amount"), ZERO))
        .order_by("bucket")
    )
    totals = qs.aggregate(orders=Count("id"), revenue=Coalesce(Sum("total_amount"), ZERO))
    return {"period": period, "start": start, "end": end, "totals": totals, "series": list(rows)}


def top_items(start, end, limit=10):
    first, last = day_bounds(start, end)
    return list(
        OrderItem.objects.filter(order__status__in=Order.PAID_STATUSES, order__created_at__gte=first, order__created_at__lt=last)
        .values("food_item_id", name=F("item_name"))
        .annotate(quantity_sold=Sum("quantity"), revenue=Sum("line_total"))
        .order_by("-quantity_sold")[:limit]
    )


def platform_stats():
    User = get_user_model()
    return {
        "students": User.objects.filter(role=User.Role.STUDENT).count(),
        "canteen_admins": User.objects.filter(role=User.Role.CANTEEN_ADMIN).count(),
        "inactive_users": User.objects.filter(is_active=False).count(),
        "total_orders": Order.objects.count(),
        "orders_by_status": dict(Order.objects.values_list("status").annotate(c=Count("id")).order_by()),
        "total_revenue": paid_orders().aggregate(v=Coalesce(Sum("total_amount"), ZERO))["v"],
        "payments_by_status": dict(Payment.objects.values_list("status").annotate(c=Count("id")).order_by()),
        "last_7_days_orders": Order.objects.filter(created_at__gte=timezone.now() - timedelta(days=7)).count(),
    }
