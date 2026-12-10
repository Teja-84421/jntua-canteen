from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import PickupSlotViewSet, VerifyQRView

router = DefaultRouter()
router.register("slots", PickupSlotViewSet, basename="pickupslot")
urlpatterns = [path("verify-qr/", VerifyQRView.as_view(), name="verify-qr")] + router.urls
