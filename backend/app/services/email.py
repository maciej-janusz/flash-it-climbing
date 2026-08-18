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
            "from": "Flash It <onboarding@resend.dev>",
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
            "from": "Flash It <onboarding@resend.dev>",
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
