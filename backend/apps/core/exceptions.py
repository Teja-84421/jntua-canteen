"""Domain exceptions and a single error format for the whole API.

Every error response looks like:
    {"error": {"code": "...", "message": "...", "details": {...}}}
"""
from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.views import exception_handler


class BusinessRuleError(APIException):
    """A request that is well-formed but breaks a business rule (HTTP 400)."""

    status_code = status.HTTP_400_BAD_REQUEST
    default_code = "business_rule_violation"
    default_detail = "This action is not allowed."


class ConflictError(BusinessRuleError):
    """The request conflicts with current state, e.g. QR already used (HTTP 409)."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "conflict"


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return None
    data = response.data
    code = getattr(exc, "default_code", "error")
    if isinstance(data, dict) and set(data.keys()) == {"detail"}:
        message, details = str(data["detail"]), None
        code = getattr(data["detail"], "code", code)
    elif isinstance(exc, APIException) and response.status_code == 400:
        message, details, code = "Validation failed.", data, "validation_error"
    else:
        message, details = str(exc), data
    response.data = {"error": {"code": code, "message": message, "details": details}}
    return response
