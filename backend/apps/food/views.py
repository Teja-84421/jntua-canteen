from django.db.models import Count, Q
from rest_framework import filters, status, viewsets
from rest_framework.response import Response

from apps.accounts.permissions import ReadOnlyOrCanteenStaff
from apps.accounts.services import log_action

from .models import Category, FoodItem
from .serializers import CategorySerializer, FoodItemSerializer


def _is_staff(request):
    return bool(request.user and request.user.is_authenticated and request.user.is_canteen_staff)


class _AuditedViewSet(viewsets.ModelViewSet):
    audit_name = ""
    permission_classes = [ReadOnlyOrCanteenStaff]

    def perform_create(self, serializer):
        obj = serializer.save()
        log_action(self.request.user, f"{self.audit_name}.create", self.audit_name, obj.pk)

    def perform_update(self, serializer):
        obj = serializer.save()
        log_action(self.request.user, f"{self.audit_name}.update", self.audit_name, obj.pk, fields=list(serializer.validated_data))

    def destroy(self, request, *args, **kwargs):
        """Soft delete: items are deactivated so existing orders keep their history."""
        obj = self.get_object()
        obj.is_active = False
        obj.save(update_fields=["is_active"])
        log_action(request.user, f"{self.audit_name}.deactivate", self.audit_name, obj.pk)
        return Response(status=status.HTTP_204_NO_CONTENT)


class CategoryViewSet(_AuditedViewSet):
    serializer_class = CategorySerializer
    audit_name = "Category"
    pagination_class = None

    def get_queryset(self):
        qs = Category.objects.annotate(active_item_count=Count("items", filter=Q(items__is_active=True)))
        return qs if _is_staff(self.request) else qs.filter(is_active=True)


class FoodItemViewSet(_AuditedViewSet):
    """Menu. Public read; canteen staff write. Students only see active items.

    Query params: search, category, is_vegetarian, min_price, max_price,
    available (true = in stock), ordering (price, -price, name).
    """

    serializer_class = FoodItemSerializer
    audit_name = "FoodItem"
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "description", "category__name"]
    ordering_fields = ["price", "name", "created_at"]

    def get_queryset(self):
        qs = FoodItem.objects.select_related("category", "inventory")
        if not _is_staff(self.request):
            qs = qs.filter(is_active=True, category__is_active=True)
        p = self.request.query_params
        if p.get("category"):
            qs = qs.filter(category_id=p["category"])
        if p.get("is_vegetarian") in ("true", "false"):
            qs = qs.filter(is_vegetarian=p["is_vegetarian"] == "true")
        if p.get("min_price"):
            qs = qs.filter(price__gte=p["min_price"])
        if p.get("max_price"):
            qs = qs.filter(price__lte=p["max_price"])
        if p.get("available") == "true":
            qs = qs.filter(inventory__quantity__gt=0)
        return qs
