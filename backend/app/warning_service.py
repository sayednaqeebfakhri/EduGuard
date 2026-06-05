import logging

from sqlalchemy.orm import Session

from .email_service import send_early_warning_email
from .models import EarlyWarningNotification, Prediction, Student, User

logger = logging.getLogger(__name__)

WARNING_LEVELS = frozenset({"medium", "high"})


def _build_notification_content(student: Student, prediction: Prediction) -> tuple[str, str]:
    level = prediction.risk_level
    score = prediction.risk_score
    if level == "on_track":
        title = "Graduation on track"
        message = (
            f"Your profile shows you are on track to complete your degree (outlook score {score:.0f}%). "
            f"{prediction.explanation}"
        )
    elif level == "high":
        title = "High dropout risk detected"
        message = (
            f"Your latest assessment shows HIGH risk ({score:.0f}%). "
            f"{prediction.explanation} Please review recommendations and seek support promptly."
        )
    elif level == "medium":
        title = "Moderate dropout risk — action advised"
        message = (
            f"Your latest assessment shows MEDIUM risk ({score:.0f}%). "
            f"{prediction.explanation} Address the flagged areas before they escalate."
        )
    else:
        title = "Academic status update"
        message = (
            f"Your latest assessment shows LOW risk ({score:.0f}%). "
            "Keep up your current progress and continue periodic check-ins."
        )
    return title, message


def process_early_warning(
    db: Session,
    student: Student,
    prediction: Prediction,
    previous: Prediction | None,
) -> EarlyWarningNotification | None:
    """Create in-app notification and send email when risk is medium or high."""
    user = db.query(User).filter(User.email == student.email).first()
    if not user:
        logger.debug("No user account for student email %s — skipping early warning.", student.email)
        return None

    title, message = _build_notification_content(student, prediction)

    # Medium/high: always notify. on_track/low: first assessment or level change only (no alarm email).
    should_notify = prediction.risk_level in WARNING_LEVELS
    if not should_notify:
        if previous is None:
            should_notify = True
        elif previous.risk_level != prediction.risk_level:
            should_notify = True

    if not should_notify:
        return None

    notification = EarlyWarningNotification(
        user_id=user.id,
        student_id=student.id,
        prediction_id=prediction.id,
        risk_level=prediction.risk_level,
        title=title,
        message=message,
        email_sent=False,
    )
    db.add(notification)
    db.flush()

    if prediction.risk_level in WARNING_LEVELS:
        sent = send_early_warning_email(
            to_email=student.email,
            student_name=student.full_name,
            risk_level=prediction.risk_level,
            risk_score=prediction.risk_score,
            explanation=prediction.explanation,
            recommendations=list(prediction.recommendations or []),
        )
        notification.email_sent = sent

    return notification
