from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import ReadOnlyOrCanteenStaff
from apps.accounts.services import log_action

from .models import Announcement, Notification
from .serializers import AnnouncementSerializer, NotificationSerializer


class NotificationListView(generics.ListAPIView):
    """The current user's notifications. ?unread=true filters to unread."""

    serializer_class = NotificationSerializer

    def get_queryset(self):
        qs = Notification.objects.filter(user=self.request.user)
        if self.request.query_params.get("unread") == "true":
            qs = qs.filter(is_read=False)
        return qs


@extend_schema(request=None, responses=NotificationSerializer)
class MarkReadView(APIView):
    def post(self, request, pk):
        n = get_object_or_404(Notification, pk=pk, user=request.user)
        n.is_read = True
        n.save(update_fields=["is_read"])
        return Response(NotificationSerializer(n).data)


@extend_schema(request=None, responses=OpenApiTypes.OBJECT)
class MarkAllReadView(APIView):
    def post(self, request):
        updated = Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({"marked_read": updated})


@extend_schema(request=None, responses=OpenApiTypes.OBJECT)
class UnreadCountView(APIView):
    def get(self, request):
        return Response({"unread": Notification.objects.filter(user=request.user, is_read=False).count()})


class AnnouncementViewSet(viewsets.ModelViewSet):
    """Students/anyone logged in read active announcements; canteen staff manage them."""

    serializer_class = AnnouncementSerializer
    permission_classes = [ReadOnlyOrCanteenStaff]

    def get_queryset(self):
        qs = Announcement.objects.all()
        if not (self.request.user.is_authenticated and self.request.user.is_canteen_staff):
            qs = qs.filter(is_active=True).filter(Q(expires_at__isnull=True) | Q(expires_at__gt=timezone.now()))
        return qs

    def perform_create(self, serializer):
        a = serializer.save(created_by=self.request.user)
        log_action(self.request.user, "announcement.create", "Announcement", a.pk)

    def perform_update(self, serializer):
        a = serializer.save()
        log_action(self.request.user, "announcement.update", "Announcement", a.pk)

    def destroy(self, request, *args, **kwargs):
        a = self.get_object()
        a.is_active = False
        a.save(update_fields=["is_active"])
        log_action(request.user, "announcement.deactivate", "Announcement", a.pk)
        return Response(status=status.HTTP_204_NO_CONTENT)
