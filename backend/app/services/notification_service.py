import smtplib
from email.message import EmailMessage
from typing import Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.logging import logger
from app.models.notification import ActivityLog, Notification
from app.models.user import StudentProfile

settings = get_settings()


def send_email_if_configured(to_email: str, subject: str, body: str) -> bool:
    if not settings.SMTP_HOST or not settings.SMTP_USER or not settings.SMTP_PASSWORD:
        logger.info("SMTP not configured; email to %s skipped (%s)", to_email, subject)
        return False
    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = settings.SMTP_FROM_EMAIL
        msg["To"] = to_email
        msg.set_content(body)
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception as exc:
        logger.warning("Failed to send SMTP email to %s: %s", to_email, exc)
        return False


def create_notification(
    db: Session,
    user_id: str,
    category: str,
    title: str,
    message: str,
    link: str = "",
    to_email: Optional[str] = None,
) -> Notification:
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    prefs = profile.notification_prefs if profile else {}

    email_sent = False
    if to_email and prefs.get("email_jobs", True):
        email_sent = send_email_if_configured(to_email, f"[JobSphere AI] {title}", message)

    notif = Notification(
        user_id=user_id,
        category=category,
        title=title,
        message=message,
        link=link,
        is_read=False,
        email_sent=email_sent,
    )
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return notif


def log_activity(db: Session, user_id: Optional[str], action: str, details: str = "") -> None:
    entry = ActivityLog(user_id=user_id, action=action, details=details)
    db.add(entry)
    db.commit()

