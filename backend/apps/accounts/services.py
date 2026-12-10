from .models import AdminActivityLog


def log_action(actor, action, target_type, target_id="", **details):
    """Record an administrative action in the audit log."""
    return AdminActivityLog.objects.create(
        actor=actor, action=action, target_type=target_type, target_id=str(target_id), details=details
    )
