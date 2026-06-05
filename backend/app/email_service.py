import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from .config import settings

logger = logging.getLogger(__name__)

RISK_COLORS = {
    "high": "#dc2626",
    "medium": "#d97706",
    "low": "#059669",
}


def _build_html_email(
    student_name: str,
    risk_level: str,
    risk_score: float,
    explanation: str,
    recommendations: list[str],
) -> str:
    level = risk_level.upper()
    accent = RISK_COLORS.get(risk_level, "#0d9488")
    rec_items = "".join(f"<li style='margin-bottom:8px;color:#334155;'>{item}</li>" for item in recommendations[:5])
    if not rec_items:
        rec_items = "<li style='color:#334155;'>Continue monitoring your academic progress regularly.</li>"

    return f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:32px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(15,23,42,0.08);">
        <tr>
          <td style="background:#101620;padding:28px 32px;">
            <h1 style="margin:0;color:#2dd4bf;font-size:22px;font-weight:700;">EduGuard</h1>
            <p style="margin:8px 0 0;color:#94a3b8;font-size:13px;">Early Warning System</p>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;">
            <p style="margin:0 0 8px;color:#64748b;font-size:13px;text-transform:uppercase;letter-spacing:0.05em;">Academic risk alert</p>
            <h2 style="margin:0 0 16px;color:#0f172a;font-size:20px;">Hello {student_name},</h2>
            <p style="margin:0 0 24px;color:#475569;font-size:15px;line-height:1.6;">
              Our dropout-risk analysis has flagged your profile for attention. Please review the details below and take recommended steps early.
            </p>
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:24px;">
              <tr>
                <td style="padding:20px 24px;">
                  <p style="margin:0 0 4px;color:#64748b;font-size:12px;">Risk level</p>
                  <p style="margin:0;color:{accent};font-size:24px;font-weight:700;">{level}</p>
                  <p style="margin:12px 0 0;color:#64748b;font-size:12px;">Risk score</p>
                  <p style="margin:0;color:#0f172a;font-size:18px;font-weight:600;">{risk_score:.1f}%</p>
                </td>
              </tr>
            </table>
            <p style="margin:0 0 8px;color:#0f172a;font-size:14px;font-weight:600;">Summary</p>
            <p style="margin:0 0 24px;color:#475569;font-size:14px;line-height:1.6;">{explanation}</p>
            <p style="margin:0 0 8px;color:#0f172a;font-size:14px;font-weight:600;">Recommended actions</p>
            <ul style="margin:0 0 24px;padding-left:20px;">{rec_items}</ul>
            <p style="margin:0;color:#64748b;font-size:13px;line-height:1.5;">
              Sign in to your EduGuard dashboard to view full details, update your profile, and access course guidance.
            </p>
          </td>
        </tr>
        <tr>
          <td style="background:#f8fafc;padding:20px 32px;border-top:1px solid #e2e8f0;">
            <p style="margin:0;color:#94a3b8;font-size:12px;text-align:center;">
              This is an automated message from EduGuard Early Warning System. Do not reply to this email.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""


def _build_plain_email(
    student_name: str,
    risk_level: str,
    risk_score: float,
    explanation: str,
    recommendations: list[str],
) -> str:
    recs = "\n".join(f"  - {r}" for r in recommendations[:5]) or "  - Continue monitoring your academic progress."
    return f"""EduGuard Early Warning System

Hello {student_name},

Your academic profile has been assessed and requires attention.

Risk level: {risk_level.upper()}
Risk score: {risk_score:.1f}%

Summary:
{explanation}

Recommended actions:
{recs}

Sign in to EduGuard to view full details and update your profile.

— EduGuard (automated message)
"""


def send_early_warning_email(
    to_email: str,
    student_name: str,
    risk_level: str,
    risk_score: float,
    explanation: str,
    recommendations: list[str],
) -> bool:
    subject = f"EduGuard Early Warning — {risk_level.upper()} risk detected"
    html = _build_html_email(student_name, risk_level, risk_score, explanation, recommendations)
    plain = _build_plain_email(student_name, risk_level, risk_score, explanation, recommendations)

    if not settings.enable_early_warning_email:
        logger.info("Early warning email disabled; skipped send to %s", to_email)
        return False

    if not settings.smtp_host or not settings.smtp_from:
        logger.warning(
            "SMTP not configured — early warning email for %s (%s risk, %.1f%%) logged only.",
            to_email,
            risk_level,
            risk_score,
        )
        logger.debug("Email body preview:\n%s", plain)
        return False

    message = MIMEMultipart("alternative")
    message["Subject"] = subject
    message["From"] = settings.smtp_from
    message["To"] = to_email
    message.attach(MIMEText(plain, "plain", "utf-8"))
    message.attach(MIMEText(html, "html", "utf-8"))

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=30) as server:
            if settings.smtp_use_tls:
                server.starttls()
            if settings.smtp_user and settings.smtp_password:
                server.login(settings.smtp_user, settings.smtp_password)
            server.sendmail(settings.smtp_from, [to_email], message.as_string())
        logger.info("Early warning email sent to %s", to_email)
        return True
    except Exception:
        logger.exception("Failed to send early warning email to %s", to_email)
        return False
