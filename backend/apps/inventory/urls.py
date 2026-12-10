from django.urls import path

from . import views

urlpatterns = [
    path("", views.InventoryListView.as_view(), name="inventory-list"),
    path("movements/", views.StockMovementListView.as_view(), name="stock-movements"),
    path("<int:food_item_id>/adjust/", views.StockAdjustView.as_view(), name="stock-adjust"),
]
