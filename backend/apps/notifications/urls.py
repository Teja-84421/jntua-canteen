from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("announcements", views.AnnouncementViewSet, basename="announcement")

urlpatterns = [
    path("", views.NotificationListView.as_view(), name="notifications"),
    path("unread-count/", views.UnreadCountView.as_view(), name="notifications-unread"),
    path("read-all/", views.MarkAllReadView.as_view(), name="notifications-read-all"),
    path("<int:pk>/read/", views.MarkReadView.as_view(), name="notification-read"),
] + router.urls
