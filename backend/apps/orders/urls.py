from django.urls import path

from . import views

urlpatterns = [
    path("", views.OrderListCreateView.as_view(), name="orders"),
    path("<int:pk>/", views.OrderDetailView.as_view(), name="order-detail"),
    path("<int:pk>/cancel/", views.OrderCancelView.as_view(), name="order-cancel"),
    path("<int:pk>/status/", views.OrderStatusView.as_view(), name="order-status"),
    path("<int:pk>/qr/", views.OrderQRView.as_view(), name="order-qr"),
]
