from django.urls import path

from . import views

urlpatterns = [
    path("", views.PaymentListView.as_view(), name="payments"),
    path("initiate/", views.PaymentInitiateView.as_view(), name="payment-initiate"),
    path("verify/", views.PaymentVerifyView.as_view(), name="payment-verify"),
    path("mock-confirm/", views.MockConfirmView.as_view(), name="payment-mock-confirm"),
]
