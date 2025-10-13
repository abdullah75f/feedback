"""
Simple user deletion endpoint for GDPR/CCPA compliance
Clean implementation using only the minimal deletion service
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel.ext.asyncio.session import AsyncSession
from app.db.database import get_db
from app.models.user import User
from app.services.minimal_deletion_service import minimal_deletion_service
from app.crud.dependencies import get_current_user
from app.services.email_service import send_data_deletion_confirmation_email
from datetime import datetime, timedelta
import logging

logger = logging.getLogger(__name__)
router = APIRouter()

@router.post("/delete-user-data")
async def delete_user_data_simple(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Simple user data deletion for GDPR/CCPA compliance"""
    try:
        logger.info(f"Starting user deletion for user {current_user.id}")
        
        # Store original user info for confirmation email
        original_email = current_user.email
        original_username = current_user.full_name or "User"
        
        # Use minimal deletion service for all deletion logic
        deletion_result = await minimal_deletion_service.delete_user_data(
            user_id=current_user.id,
            db=db
        )
        
        # Send confirmation email
        email_sent = await send_data_deletion_confirmation_email(
            email=original_email,
            full_name=original_username,
            deletion_details={
                'total_performances_deleted': deletion_result['total_performances_deleted'],
                'total_songs_deleted': deletion_result['total_songs_deleted'],
                'total_confirmed_songs_deleted': deletion_result['total_confirmed_songs_deleted'],
                'deletion_timestamp': deletion_result['deletion_initiated'],
                'backup_removal_date': (datetime.utcnow() + timedelta(days=30)).isoformat(),
                'audit_log_id': 'minimal_deletion_' + deletion_result['user_id'][:8]
            }
        )
        
        logger.info(f"User deletion completed successfully for user {current_user.id}")
        
        return {
            "status": "success",
            "message": "Your data has been permanently deleted and anonymized in compliance with GDPR/CCPA requirements.",
            "email_sent": email_sent,
            "deletion_summary": deletion_result,
            "backup_policy": {
                "message": "Data will be removed from backup systems within 30 days",
                "compliance_note": "Backup retention complies with GDPR Article 17 and CCPA Section 1798.105"
            },
            "immediate_logout": True,
            "logout_message": "You will be automatically logged out for security reasons."
        }
        
    except Exception as e:
        # Store user ID before rollback since user object might become detached
        user_id = current_user.id
        await db.rollback()
        logger.error(f"User deletion failed for user {user_id}: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to delete data: {str(e)}"
        )
