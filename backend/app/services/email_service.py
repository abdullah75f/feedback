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

async def send_data_export_email(email: str, username: str, export_data: dict) -> bool:
    """
    Send GDPR data export to user via email
    Args:
        email: User's email address  
        username: User's username
        export_data: User's exported data
    Returns:
        True if email sent successfully, False otherwise
    """
    try:
        # Convert export data to readable format
        performances_text = ""
        if export_data.get('user_data', {}).get('performances'):
            performances_text = "<h3>Your Performance Records:</h3><ul>"
            for perf in export_data['user_data']['performances']:
                performances_text += f"<li>Venue: {perf['venue_name']} - Date: {perf['created_at']}</li>"
            performances_text += "</ul>"
        
        message = MessageSchema(
            subject="Your Data Export - Feedback App",
            recipients=[email],
            subtype=MessageType.html,
            body=f"""
            <html>
                <body>
                    <h2>Your Personal Data Export</h2>
                    <p>Hello {username},</p>
                    <p>As requested, here is your complete data export in compliance with GDPR/CCPA regulations.</p>
                    
                    <h3>Your Account Information:</h3>
                    <ul>
                        <li>Email: {export_data['user_data']['user_info']['email']}</li>
                        <li>Account Created: {export_data['user_data']['user_info']['created_at']}</li>
                        <li>User ID: {export_data['user_data']['user_info']['id']}</li>
                    </ul>
                    
                    {performances_text}
                    
                    <h3>Data Categories Included:</h3>
                    <ul>
                        {''.join(f'<li>{cat.replace("_", " ").title()}</li>' for cat in export_data['data_categories'])}
                    </ul>
                    
                    <h3>Your Rights:</h3>
                    <ul>
                        <li>Right to access your personal data</li>
                        <li>Right to rectification</li>
                        <li>Right to erasure</li>
                        <li>Right to portability</li>
                    </ul>
                    
                    <p><strong>Data Retention Policy:</strong> {export_data['retention_policy']}</p>
                    
                    <p>If you have any questions about your data or would like to request deletion, please contact our privacy team.</p>
                    
                    <p>Export Date: {export_data['export_date']}</p>
                    
                    <hr>
                    <p><small>This email was sent in response to your data export request. If you did not request this, please contact support immediately.</small></p>
                </body>
            </html>
            """
        )
        
        await fastmail.send_message(message)
        logger.info(f"Data export email sent successfully to {email}")
        return True
        
    except Exception as e:
        logger.error(f"Failed to send data export email to {email}: {str(e)}")
        return False

async def send_data_deletion_confirmation_email(email: str, username: str) -> bool:
    """
    Send GDPR data deletion confirmation to user via email
    Args:
        email: User's email address (before hashing)
        username: User's username  
    Returns:
        True if email sent successfully, False otherwise
    """
    try:
        message = MessageSchema(
            subject="Data Deletion Confirmation - Feedback App",
            recipients=[email],
            subtype=MessageType.html,
            body=f"""
            <html>
                <body>
                    <h2>Data Deletion Confirmation</h2>
                    <p>Hello {username},</p>
                    <p>This email confirms that your data deletion request has been processed successfully.</p>
                    
                    <h3>What was deleted:</h3>
                    <ul>
                        <li>All performance records</li>
                        <li>Personal information (anonymized)</li>
                        <li>Location data</li>
                        <li>Audio metadata</li>
                    </ul>
                    
                    <p><strong>Your account has been deactivated and your email has been anonymized in our systems.</strong></p>
                    
                    <p>As required by GDPR/CCPA, this deletion is permanent and cannot be undone.</p>
                    
                    <p>If you believe this deletion was made in error, please contact our support team immediately.</p>
                    
                    <hr>
                    <p><small>This is a final confirmation email. You will not receive any further communications from us.</small></p>
                </body>
            </html>
            """
        )
        
        await fastmail.send_message(message)
        logger.info(f"Data deletion confirmation email sent successfully to {email}")
        return True
        
    except Exception as e:
        logger.error(f"Failed to send data deletion confirmation email to {email}: {str(e)}")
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