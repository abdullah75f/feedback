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

async def send_password_reset_email(email: str, full_name: str, reset_code: str, frontend_url: Optional[str] = None) -> bool:
    """
    Send password reset email to user
    Args:
        email: User's email address
        full_name: User's full name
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
                    <p>Hello {full_name},</p>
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

async def send_data_export_email(email: str, full_name: str, export_data: dict) -> bool:
    """
    Send comprehensive GDPR/CCPA data export to user via email
    Args:
        email: User's email address  
        full_name: User's full name
        export_data: User's exported data with enhanced compliance information
    Returns:
        True if email sent successfully, False otherwise
    """
    try:
        # Extract data for readable formatting
        user_data = export_data.get('user_data', {})
        export_meta = export_data.get('export_metadata', {})
        data_summary = export_data.get('data_summary', {})
        retention_policy = export_data.get('retention_policy', {})
        
        # Format performances
        performances_text = ""
        if user_data.get('performances'):
            performances_text = "<h3>🎵 Your Performance Records:</h3><div style='background: #f8f9fa; padding: 15px; border-radius: 8px; margin: 10px 0;'>"
            for i, perf in enumerate(user_data['performances'][:10], 1):  # Limit to first 10 for email
                performances_text += f"""
                <div style='border-bottom: 1px solid #dee2e6; padding: 8px 0;'>
                    <strong>{i}. {perf['venue_name']}</strong><br>
                    📅 {perf['performance_date'] or 'Date unknown'} | 💰 {perf['gross_ticket_sales']} {perf['currency']}<br>
                    📍 {perf['venue_address'][:50]}...
                </div>
                """
            if len(user_data['performances']) > 10:
                performances_text += f"<p><em>... and {len(user_data['performances']) - 10} more performances</em></p>"
            performances_text += "</div>"
        
        # Format songs
        songs_text = ""
        if user_data.get('uploaded_songs'):
            songs_text = "<h3>🎼 Your Uploaded Songs:</h3><div style='background: #f8f9fa; padding: 15px; border-radius: 8px; margin: 10px 0;'>"
            for i, song in enumerate(user_data['uploaded_songs'][:10], 1):  # Limit to first 10
                duration_text = f"{song['duration_seconds']:.1f}s" if song['duration_seconds'] else "Unknown"
                songs_text += f"""
                <div style='border-bottom: 1px solid #dee2e6; padding: 8px 0;'>
                    <strong>{i}. {song['title']}</strong><br>
                    ⏱️ {duration_text} | 📁 {song['file_size_bytes'] / 1024 / 1024:.1f}MB | 
                    📋 ISRC: {song['isrc'] or 'N/A'}<br>
                    📅 Uploaded: {song['upload_date'][:10] if song['upload_date'] else 'Unknown'}
                </div>
                """
            if len(user_data['uploaded_songs']) > 10:
                songs_text += f"<p><em>... and {len(user_data['uploaded_songs']) - 10} more songs</em></p>"
            songs_text += "</div>"
        
        # Format data categories
        categories_text = "<div style='display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; margin: 10px 0;'>"
        for category in export_data.get('data_categories', []):
            categories_text += f"<div style='background: #e3f2fd; padding: 8px; border-radius: 6px; text-align: center;'>{category.replace('_', ' ').title()}</div>"
        categories_text += "</div>"
        
        message = MessageSchema(
            subject="🔒 Your Complete Data Export - Feedback",
            recipients=[email],
            subtype=MessageType.html,
            body=f"""
            <html>
            <head>
                <meta charset="UTF-8">
                <style>
                    body {{ font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; }}
                    .header {{ background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }}
                    .content {{ background: white; padding: 30px; }}
                    .section {{ margin: 20px 0; padding: 20px; border-left: 4px solid #667eea; background: #f8f9ff; }}
                    .footer {{ background: #f8f9fa; padding: 20px; text-align: center; border-radius: 0 0 10px 10px; }}
                    .badge {{ display: inline-block; background: #28a745; color: white; padding: 4px 8px; border-radius: 12px; font-size: 12px; }}
                    .warning {{ background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 8px; }}
                </style>
            </head>
            <body>
                <div style="max-width: 800px; margin: 0 auto; box-shadow: 0 4px 6px rgba(0,0,0,0.1); border-radius: 10px; overflow: hidden;">
                    <div class="header">
                        <h1 style="margin: 0; font-size: 28px;">🔒 Your Personal Data Export</h1>
                        <p style="margin: 10px 0 0 0; opacity: 0.9;">Complete GDPR/CCPA Compliance Report</p>
                    </div>
                    
                    <div class="content">
                        <div class="section">
                            <h2 style="color: #667eea; margin-top: 0;">👋 Hello {full_name}!</h2>
                            <p>As requested, here is your comprehensive data export in full compliance with GDPR Article 20 and CCPA Section 1798.110.</p>
                            <div class="warning">
                                <strong>📋 Export Details:</strong><br>
                                • Export ID: {export_meta.get('export_id', 'N/A')}<br>
                                • Generated: {export_meta.get('export_date', 'Unknown')}<br>
                                • Legal Basis: {export_meta.get('legal_basis', 'N/A')}<br>
                                • Account Age: {data_summary.get('account_age_days', 0)} days
                            </div>
                        </div>
                        
                        <div class="section">
                            <h3 style="color: #667eea;">👤 Your Account Information</h3>
                            <div style="background: white; padding: 15px; border-radius: 8px; border: 1px solid #e9ecef;">
                                <strong>📧 Email:</strong> {user_data.get('user_info', {}).get('email', 'N/A')}<br>
                                <strong>👤 Full Name:</strong> {user_data.get('user_info', {}).get('full_name', 'N/A')}<br>
                                <strong>🎭 Artist Name:</strong> {user_data.get('user_info', {}).get('artist_band_name', 'N/A')}<br>
                                <strong>📅 Account Created:</strong> {user_data.get('user_info', {}).get('account_created', 'N/A')}<br>
                                <strong>🆔 User ID:</strong> <code>{user_data.get('user_info', {}).get('id', 'N/A')}</code><br>
                                <strong>🎵 Collection Society:</strong> {user_data.get('user_info', {}).get('collection_society', 'N/A')}<br>
                                <strong>🔢 IPI Number:</strong> {user_data.get('user_info', {}).get('ipi_number', 'N/A')}<br>
                                <strong>✅ Verification:</strong> <span class="badge">{user_data.get('user_info', {}).get('verification_status', 'N/A').title()}</span>
                            </div>
                        </div>
                        
                        {performances_text}
                        
                        {songs_text}
                        
                        <div class="section">
                            <h3 style="color: #667eea;">📊 Data Summary</h3>
                            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 15px;">
                                <div style="background: white; padding: 15px; border-radius: 8px; text-align: center; border: 1px solid #e9ecef;">
                                    <h4 style="color: #28a745; margin: 0;">{data_summary.get('total_performances', 0)}</h4>
                                    <p style="margin: 5px 0 0 0; color: #666;">Performances</p>
                                </div>
                                <div style="background: white; padding: 15px; border-radius: 8px; text-align: center; border: 1px solid #e9ecef;">
                                    <h4 style="color: #28a745; margin: 0;">{data_summary.get('total_songs', 0)}</h4>
                                    <p style="margin: 5px 0 0 0; color: #666;">Songs Uploaded</p>
                                </div>
                                <div style="background: white; padding: 15px; border-radius: 8px; text-align: center; border: 1px solid #e9ecef;">
                                    <h4 style="color: #28a745; margin: 0;">{len(export_data.get('data_categories', []))}</h4>
                                    <p style="margin: 5px 0 0 0; color: #666;">Data Categories</p>
                                </div>
                            </div>
                        </div>
                        
                        <div class="section">
                            <h3 style="color: #667eea;">🏷️ Data Categories Included</h3>
                            {categories_text}
                        </div>
                        
                        <div class="section">
                            <h3 style="color: #667eea;">⚖️ Your Legal Rights</h3>
                            <div style="background: white; padding: 15px; border-radius: 8px; border: 1px solid #e9ecef;">
                                <h4>🇪🇺 GDPR Rights:</h4>
                                <ul>
                                    <li><strong>Right to Access:</strong> You can request your data at any time</li>
                                    <li><strong>Right to Rectification:</strong> You can correct inaccurate information</li>
                                    <li><strong>Right to Erasure:</strong> You can request permanent deletion</li>
                                    <li><strong>Right to Portability:</strong> You can receive your data in machine-readable format</li>
                                    <li><strong>Right to Object:</strong> You can object to certain processing activities</li>
                                </ul>
                                
                                <h4>🇺🇸 CCPA Rights:</h4>
                                <ul>
                                    <li><strong>Right to Know:</strong> You can know what data we collect and why</li>
                                    <li><strong>Right to Delete:</strong> You can request deletion of your information</li>
                                    <li><strong>Right to Opt-Out:</strong> You can opt out of data sales (we don't sell data)</li>
                                    <li><strong>Right to Non-Discrimination:</strong> We won't discriminate for exercising rights</li>
                                </ul>
                            </div>
                        </div>
                        
                        <div class="section">
                            <h3 style="color: #667eea;">🗄️ Data Retention & Backup Policy</h3>
                            <div style="background: white; padding: 15px; border-radius: 8px; border: 1px solid #e9ecef;">
                                <p><strong>📅 Standard Retention:</strong> {retention_policy.get('standard_retention', '7 years')}</p>
                                <p><strong>💾 Backup Retention:</strong> {retention_policy.get('backup_retention', '30 days in secure systems')}</p>
                                <p><strong>🔒 Anonymization:</strong> {retention_policy.get('anonymization_policy', 'Applied after account deletion')}</p>
                            </div>
                        </div>
                        
                        <div class="warning" style="margin: 20px 0;">
                            <strong>🛡️ Security Notice:</strong> This export contains all your personal data. Please store it securely and delete it if no longer needed. If you have concerns about data accuracy or want to exercise your rights, contact our privacy team at <strong>privacy@feedback.com</strong>
                        </div>
                    </div>
                    
                    <div class="footer">
                        <p style="margin: 0; color: #666;">📅 Export Generated: {export_meta.get('export_date', 'Unknown')}</p>
                        <p style="margin: 5px 0 0 0; font-size: 12px; color: #888;">
                            This email was sent in response to your data export request. 
                            If you did not request this, please contact <strong>privacy@feedback.com</strong> immediately.
                        </p>
                    </div>
                </div>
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

async def send_data_deletion_confirmation_email(email: str, full_name: str, deletion_details: dict = None) -> bool:
    """
    Send comprehensive GDPR/CCPA data deletion confirmation to user via email
    Args:
        email: User's email address (before hashing)
        full_name: User's full name
        deletion_details: Optional detailed information about what was deleted
    Returns:
        True if email sent successfully, False otherwise
    """
    try:
        details = deletion_details or {}
        
        # Format deletion statistics
        deletion_summary = ""
        if details:
            deletion_summary = f"""
            <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h3 style="color: #dc3545; margin-top: 0;">📊 Deletion Summary</h3>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px;">
                    <div style="background: white; padding: 15px; border-radius: 8px; text-align: center; border: 1px solid #e9ecef;">
                        <h4 style="color: #dc3545; margin: 0;">{details.get('total_performances_deleted', 0)}</h4>
                        <p style="margin: 5px 0 0 0; color: #666;">Performances Deleted</p>
                    </div>
                    <div style="background: white; padding: 15px; border-radius: 8px; text-align: center; border: 1px solid #e9ecef;">
                        <h4 style="color: #dc3545; margin: 0;">{details.get('total_songs_deleted', 0)}</h4>
                        <p style="margin: 5px 0 0 0; color: #666;">Songs Deleted</p>
                    </div>
                    <div style="background: white; padding: 15px; border-radius: 8px; text-align: center; border: 1px solid #e9ecef;">
                        <h4 style="color: #dc3545; margin: 0;">{details.get('total_confirmed_songs_deleted', 0)}</h4>
                        <p style="margin: 5px 0 0 0; color: #666;">Confirmed Songs Deleted</p>
                    </div>
                </div>
                <p style="margin: 15px 0 0 0; color: #666; text-align: center;">
                    🗓️ <strong>Deletion Completed:</strong> {details.get('deletion_timestamp', 'Unknown')[:19].replace('T', ' ')}<br>
                    🔑 <strong>Audit Log ID:</strong> <code>{details.get('audit_log_id', 'N/A')}</code>
                </p>
            </div>
            """
        
        backup_info = ""
        if details.get('backup_removal_date'):
            backup_info = f"""
            <div style="background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <h4 style="color: #856404; margin-top: 0;">💾 Backup System Compliance</h4>
                <p style="color: #856404; margin: 0;">
                    Your data will be automatically removed from our backup systems by <strong>{details['backup_removal_date'][:10]}</strong>. 
                    This complies with GDPR Article 17 and CCPA Section 1798.105 requirements for complete data erasure.
                </p>
            </div>
            """
        
        message = MessageSchema(
            subject="🗑️ Data Deletion Completed - Feedback",
            recipients=[email],
            subtype=MessageType.html,
            body=f"""
            <html>
            <head>
                <meta charset="UTF-8">
                <style>
                    body {{ font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; }}
                    .header {{ background: linear-gradient(135deg, #dc3545 0%, #c82333 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }}
                    .content {{ background: white; padding: 30px; }}
                    .section {{ margin: 20px 0; padding: 20px; border-left: 4px solid #dc3545; background: #fff5f5; }}
                    .footer {{ background: #f8f9fa; padding: 20px; text-align: center; border-radius: 0 0 10px 10px; }}
                    .success {{ background: #d4edda; border: 1px solid #c3e6cb; padding: 15px; border-radius: 8px; color: #155724; }}
                    .warning {{ background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 8px; color: #856404; }}
                </style>
            </head>
            <body>
                <div style="max-width: 800px; margin: 0 auto; box-shadow: 0 4px 6px rgba(0,0,0,0.1); border-radius: 10px; overflow: hidden;">
                    <div class="header">
                        <h1 style="margin: 0; font-size: 28px;">🗑️ Data Deletion Completed</h1>
                        <p style="margin: 10px 0 0 0; opacity: 0.9;">GDPR/CCPA Compliance Confirmation</p>
                    </div>
                    
                    <div class="content">
                        <div class="success">
                            <h2 style="margin-top: 0; color: #155724;">✅ Deletion Successful</h2>
                            <p style="margin: 0;"><strong>Hello {full_name},</strong></p>
                            <p>This email confirms that your data deletion request has been processed successfully and permanently. All your personal data has been deleted or anonymized in compliance with GDPR Article 17 (Right to Erasure) and CCPA Section 1798.105.</p>
                        </div>
                        
                        {deletion_summary}
                        
                        <div class="section">
                            <h3 style="color: #dc3545; margin-top: 0;">🗂️ What Was Deleted</h3>
                            <div style="background: white; padding: 20px; border-radius: 8px; border: 1px solid #e9ecef;">
                                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 15px;">
                                    <div>
                                        <h4 style="color: #dc3545; margin: 0 0 10px 0;">👤 Personal Information</h4>
                                        <ul style="margin: 0; padding-left: 20px; color: #666;">
                                            <li>Email address (anonymized)</li>
                                            <li>Username (anonymized)</li>
                                            <li>Phone number (anonymized)</li>
                                            <li>Address (anonymized)</li>
                                            <li>Date of birth (anonymized)</li>
                                            <li>Artist/band name (anonymized)</li>
                                        </ul>
                                    </div>
                                    <div>
                                        <h4 style="color: #dc3545; margin: 0 0 10px 0;">🎵 Performance Data</h4>
                                        <ul style="margin: 0; padding-left: 20px; color: #666;">
                                            <li>All performance records</li>
                                            <li>Venue information</li>
                                            <li>Location coordinates</li>
                                            <li>Ticket sales data</li>
                                            <li>Performance dates/times</li>
                                            <li>Confirmed song matches</li>
                                        </ul>
                                    </div>
                                    <div>
                                        <h4 style="color: #dc3545; margin: 0 0 10px 0;">🎼 Audio & Files</h4>
                                        <ul style="margin: 0; padding-left: 20px; color: #666;">
                                            <li>Uploaded audio files</li>
                                            <li>Song metadata</li>
                                            <li>ISRC/ISWC codes</li>
                                            <li>Audio fingerprints</li>
                                            <li>Processing logs</li>
                                            <li>S3 storage files</li>
                                        </ul>
                                    </div>
                                    <div>
                                        <h4 style="color: #dc3545; margin: 0 0 10px 0;">🔐 Account Data</h4>
                                        <ul style="margin: 0; padding-left: 20px; color: #666;">
                                            <li>Login credentials</li>
                                            <li>Authentication history</li>
                                            <li>Password reset tokens</li>
                                            <li>Session data</li>
                                            <li>Account preferences</li>
                                            <li>Privacy settings</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        {backup_info}
                        
                        <div class="section">
                            <h3 style="color: #dc3545; margin-top: 0;">⚖️ Legal Compliance</h3>
                            <div style="background: white; padding: 15px; border-radius: 8px; border: 1px solid #e9ecef;">
                                <p><strong>🇪🇺 GDPR Compliance:</strong> This deletion complies with Article 17 (Right to Erasure) of the General Data Protection Regulation.</p>
                                <p><strong>🇺🇸 CCPA Compliance:</strong> This deletion complies with Section 1798.105 of the California Consumer Privacy Act.</p>
                                <p><strong>🔒 Data Anonymization:</strong> Where data cannot be deleted due to legal obligations, it has been irreversibly anonymized.</p>
                                <p><strong>📋 Audit Trail:</strong> This deletion has been logged for compliance monitoring and regulatory reporting.</p>
                            </div>
                        </div>
                        
                        <div class="warning">
                            <h4 style="margin-top: 0; color: #856404;">⚠️ Important Information</h4>
                            <ul style="color: #856404; margin: 0;">
                                <li><strong>Permanent Action:</strong> This deletion is permanent and cannot be undone</li>
                                <li><strong>Account Deactivated:</strong> Your account has been permanently deactivated</li>
                                <li><strong>No Further Communications:</strong> You will not receive any further emails from us</li>
                                <li><strong>New Account:</strong> You may create a new account in the future with the same email</li>
                                <li><strong>Legal Retention:</strong> Some anonymized data may be retained for legal compliance</li>
                            </ul>
                        </div>
                        
                        <div style="background: #e3f2fd; border: 1px solid #bbdefb; padding: 15px; border-radius: 8px; margin: 20px 0;">
                            <h4 style="color: #1565c0; margin-top: 0;">❓ Questions or Concerns?</h4>
                            <p style="color: #1565c0; margin: 0;">
                                If you believe this deletion was made in error or have questions about our data practices, 
                                please contact our Data Protection Officer at <strong>privacy@feedback.com</strong> immediately. 
                                You also have the right to lodge a complaint with your local data protection authority.
                            </p>
                        </div>
                    </div>
                    
                    <div class="footer">
                        <h3 style="color: #28a745; margin: 0;">✅ Deletion Complete</h3>
                        <p style="margin: 5px 0 0 0; color: #666;">
                            Thank you for using Feedback. Your privacy rights have been respected.
                        </p>
                        <p style="margin: 10px 0 0 0; font-size: 12px; color: #888;">
                            This is your final confirmation email. Your data has been permanently deleted from our systems.
                        </p>
                    </div>
                </div>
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

async def send_welcome_email(email: str, full_name: str) -> bool:
    """
    Send welcome email to newly registered user
    Args:
        email: User's email address
        full_name: User's full name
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
                    <p>Hello {full_name},</p>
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