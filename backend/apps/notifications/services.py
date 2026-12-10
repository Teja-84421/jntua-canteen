from django.contrib.auth import get_user_model

from .models import Notification


def notify(user, title, message, kind=Notification.Kind.ORDER, order=None):
    return Notification.objects.create(user=user, title=title, message=message, kind=kind, order=order)


def notify_staff(title, message, kind=Notification.Kind.ORDER, order=None):
    User = get_user_model()
    staff = User.objects.filter(is_active=True, role=User.Role.CANTEEN_ADMIN)
    Notification.objects.bulk_create(Notification(user=u, title=title, message=message, kind=kind, order=order) for u in staff)
