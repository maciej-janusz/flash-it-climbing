import logging
import resend
import asyncio
from app.core.config import get_settings

logger = logging.getLogger(__name__)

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
            "html": f"""
            <h2>Welcome to Flash It!</h2>
            <p>To activate your account and complete your profile, please click the link below:</p>
            <a href="{verification_link}">Verify your email address</a>
            <p>If you didn't create an account, you can safely ignore this message.</p>
            """,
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
            "html": f"""
            <h2>Reset your password</h2>
            <p>We received a request to reset your Flash It password. Click the link below to choose a new one:</p>
            <a href="{reset_link}">Reset your password</a>
            <p>This link will expire soon. If you didn't request a password reset, you can safely ignore this message.</p>
            """,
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
