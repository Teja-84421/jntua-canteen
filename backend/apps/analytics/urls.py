from django.urls import path

from . import views

urlpatterns = [
    path("dashboard/", views.DashboardView.as_view(), name="analytics-dashboard"),
    path("sales/", views.SalesReportView.as_view(), name="analytics-sales"),
    path("top-items/", views.TopItemsView.as_view(), name="analytics-top-items"),
    path("platform/", views.PlatformStatsView.as_view(), name="analytics-platform"),
]
