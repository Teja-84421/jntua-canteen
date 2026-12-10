from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from datetime import timedelta

from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsCanteenStaff, IsSuperAdmin
from apps.core.exceptions import BusinessRuleError

from . import services


def _range(request, default_days):
    today = timezone.localdate()
    start = parse_date(request.query_params.get("start", "") or "") or today - timedelta(days=default_days)
    end = parse_date(request.query_params.get("end", "") or "") or today
    if start > end:
        raise BusinessRuleError("start must not be after end.")
    return start, end


@extend_schema(request=None, responses=OpenApiTypes.OBJECT)
class DashboardView(APIView):
    permission_classes = [IsCanteenStaff]

    def get(self, request):
        return Response(services.dashboard())


@extend_schema(request=None, responses=OpenApiTypes.OBJECT)
class SalesReportView(APIView):
    """?period=daily|weekly|monthly&start=YYYY-MM-DD&end=YYYY-MM-DD"""

    permission_classes = [IsCanteenStaff]

    def get(self, request):
        period = request.query_params.get("period", "daily")
        if period not in services.TRUNC:
            raise BusinessRuleError("period must be daily, weekly or monthly.")
        default_days = {"daily": 7, "weekly": 56, "monthly": 365}[period]
        start, end = _range(request, default_days)
        return Response(services.sales_report(period, start, end))


@extend_schema(request=None, responses=OpenApiTypes.OBJECT)
class TopItemsView(APIView):
    permission_classes = [IsCanteenStaff]

    def get(self, request):
        start, end = _range(request, 30)
        return Response(services.top_items(start, end))


@extend_schema(request=None, responses=OpenApiTypes.OBJECT)
class PlatformStatsView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        return Response(services.platform_stats())
