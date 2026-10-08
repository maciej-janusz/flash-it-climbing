import logging
import resend
import asyncio
from app.core.config import get_settings

logger = logging.getLogger(__name__)

# Brand colours (see brand/ in the repo root). Email clients ignore external CSS, so
# everything below is inline and table-based.
_INK = "#050505"
_ORANGE = "#F25C05"
_LIMESTONE = "#F6F4F1"
_MUTED = "#5E5A55"


def _branded_email(frontend_url: str, heading: str, intro: str, cta_label: str, cta_link: str, footnote: str) -> str:
    logo_url = f"{frontend_url}/brand/email-logo.png"
    font = "'Outfit', 'Helvetica Neue', Arial, sans-serif"
    return f"""
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{_LIMESTONE};padding:32px 16px;font-family:{font};">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FFFFFF;border-radius:16px;overflow:hidden;">
          <tr><td style="background:{_INK};padding:24px 32px;">
            <img src="{logo_url}" width="120" height="48" alt="Flash It" style="display:block;border:0;">
          </td></tr>
          <tr><td style="padding:32px;color:{_INK};">
            <h1 style="margin:0 0 12px;font-size:24px;line-height:1.2;font-weight:700;">{heading}</h1>
            <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:{_MUTED};">{intro}</p>
            <a href="{cta_link}" style="display:inline-block;background:{_ORANGE};color:{_INK};font-weight:700;font-size:16px;text-decoration:none;padding:12px 24px;border-radius:12px;">{cta_label}</a>
            <p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:{_MUTED};">{footnote}</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
    """

class EmailService:
    @staticmethod
    async def send_verification_email(email: str, token: str, frontend_url: str):
        settings = get_settings()
        resend.api_key = settings.resend_api_key
        
        verification_link = f"{frontend_url}/verify-email?token={token}"
        
        params: resend.Emails.SendParams = {
            "from": settings.email_from,
            "to": [email],
            "subject": "Verify your email address - Flash It",
            "html": _branded_email(
                frontend_url,
                heading="Welcome to Flash It",
                intro="Verify your email address to activate your account and finish setting up your profile.",
                cta_label="Verify email address",
                cta_link=verification_link,
                footnote="If you didn't create an account, you can ignore this message.",
            ),
        }
        
        try:
            response = await asyncio.to_thread(resend.Emails.send, params)
            logger.info(f"Verification email sent to {email}. Response: {response}")
        except Exception as e:
            logger.error(f"Failed to send verification email to {email}: {e}")

    @staticmethod
    async def send_reset_password_email(email: str, token: str, frontend_url: str):
        settings = get_settings()
        resend.api_key = settings.resend_api_key

        reset_link = f"{frontend_url}/reset-password?token={token}"

        params: resend.Emails.SendParams = {
            "from": settings.email_from,
            "to": [email],
            "subject": "Reset your password - Flash It",
            "html": _branded_email(
                frontend_url,
                heading="Reset your password",
                intro="We received a request to reset your Flash It password. Choose a new one using the button below.",
                cta_label="Choose a new password",
                cta_link=reset_link,
                footnote="This link expires soon. If you didn't request a password reset, you can ignore this message.",
            ),
        }

        try:
            response = await asyncio.to_thread(resend.Emails.send, params)
            logger.info(f"Password reset email sent to {email}. Response: {response}")
        except Exception as e:
            logger.error(f"Failed to send password reset email to {email}: {e}")

    @staticmethod
    async def send_bulk_notification(subject: str, body_html: str, recipients: list[str]):
        settings = get_settings()
        resend.api_key = settings.resend_api_key

        params_template: resend.Emails.SendParams = {
            "from": settings.email_from,
            "subject": subject,
            "html": body_html,
        }

        sent_count = 0
        failed_emails: list[str] = []

        # Sent one-by-one in small chunks with a pause between them to stay under
        # Resend's per-second rate limit instead of firing the whole list at once.
        chunk_size = 10
        for i in range(0, len(recipients), chunk_size):
            chunk = recipients[i : i + chunk_size]
            for email in chunk:
                try:
                    await asyncio.to_thread(resend.Emails.send, {**params_template, "to": [email]})
                    sent_count += 1
                except Exception as e:
                    failed_emails.append(email)
                    logger.error(f"Failed to send admin notification email to {email}: {e}")
            if i + chunk_size < len(recipients):
                await asyncio.sleep(1)

        logger.info(
            f"Admin notification broadcast finished: {sent_count} sent, {len(failed_emails)} failed."
        )
        if failed_emails:
            logger.error(f"Admin notification failed recipients: {failed_emails}")
