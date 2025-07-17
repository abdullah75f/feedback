from fastapi_mail import FastMail, MessageSchema, ConnectionConfig, MessageType
from app.core.config import settings
from typing import Optional
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Email configuration
conf = ConnectionConfig(
    MAIL_USERNAME=settings.MAIL_USERNAME,
    MAIL_PASSWORD=settings.MAIL_PASSWORD,
    MAIL_FROM=settings.MAIL_FROM,
    MAIL_PORT=settings.MAIL_PORT,
    MAIL_SERVER=settings.MAIL_SERVER,
    MAIL_STARTTLS=settings.MAIL_TLS,
    MAIL_SSL_TLS=settings.MAIL_SSL,
    USE_CREDENTIALS=True
)

fastmail = FastMail(conf)

async def send_password_reset_email(email: str, username: str, reset_code: str, frontend_url: Optional[str] = None) -> bool:
    """
    Send password reset email to user
    Args:
        email: User's email address
        username: User's username
        reset_code: 6-digit verification code
        frontend_url: Frontend URL for reset link (optional, uses settings if not provided)
    Returns:
        True if email sent successfully, False otherwise
    """
    try:
        # Use provided frontend_url or default from settings
        if frontend_url is None:
            frontend_url = settings.FRONTEND_URL
            
        message = MessageSchema(
            subject="Password Reset Request - Feedback App",
            recipients=[email],
            subtype=MessageType.html,
            body=f"""
            <html>
                <body>
                    <h2>Password Reset Request</h2>
                    <p>Hello {username},</p>
                    <p>You have requested to reset your password for your Feedback account.</p>
                    <p>Your verification code is: <strong>{reset_code}</strong></p>
                    <p>Enter this code in the app to reset your password.</p>
                    <p>This code will expire in {settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES} minutes.</p>
                    <p>If you didn't request this password reset, please ignore this email.</p>
                    <p>Best regards,<br>The Feedback Team</p>
                </body>
            </html>
            """
        )
        
        await fastmail.send_message(message)
        logger.info(f"Password reset email sent to {email}")
        return True
        
    except Exception as e:
        logger.error(f"Failed to send password reset email to {email}: {str(e)}")
        return False

async def send_welcome_email(email: str, username: str) -> bool:
    """
    Send welcome email to newly registered user
    Args:
        email: User's email address
        username: User's username
    Returns:
        True if email sent successfully, False otherwise
    """
    try:
        message = MessageSchema(
            subject="Welcome to Feedback - Your Account is Ready!",
            recipients=[email],
            subtype=MessageType.html,
            body=f"""
            <html>
                <body>
                    <h2>Welcome to Feedback!</h2>
                    <p>Hello {username},</p>
                    <p>Thank you for registering with Feedback! Your account has been created successfully.</p>
                    <p>You can now log in to your dashboard and start using our song identification and performance monitoring features.</p>
                    <p>If you have any questions, please don't hesitate to contact our support team.</p>
                    <p>Best regards,<br>The Feedback Team</p>
                </body>
            </html>
            """
        )
        
        await fastmail.send_message(message)
        logger.info(f"Welcome email sent to {email}")
        return True
        
    except Exception as e:
        logger.error(f"Failed to send welcome email to {email}: {str(e)}")
        return False 