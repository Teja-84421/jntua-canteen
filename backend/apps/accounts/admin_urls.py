from django.urls import path

from . import views

urlpatterns = [
    path("users/", views.UserAdminListCreateView.as_view(), name="admin-users"),
    path("users/<int:pk>/", views.UserAdminDetailView.as_view(), name="admin-user-detail"),
    path("users/<int:pk>/activate/", views.UserSetActiveView.as_view(active=True), name="admin-user-activate"),
    path("users/<int:pk>/deactivate/", views.UserSetActiveView.as_view(active=False), name="admin-user-deactivate"),
    path("activity-logs/", views.ActivityLogListView.as_view(), name="admin-activity-logs"),
]
