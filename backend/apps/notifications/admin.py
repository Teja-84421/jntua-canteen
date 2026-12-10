from django.contrib import admin

from .models import Notification

admin.site.register(Notification)
from .models import Announcement  # noqa: E402

admin.site.register(Announcement)
