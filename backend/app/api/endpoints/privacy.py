from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from app.db.database import get_db
from app.models.user import User
from app.models.performance import Performance
from app.services.privacy_service import privacy_service
from app.api.endpoints.auth import get_current_user

router = APIRouter()

@router.post("/export-data")
async def export_user_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Export user data for GDPR compliance"""
    try:
        performances = db.exec(
            select(Performance).where(Performance.user_id == current_user.id)
        ).all()
        
        user_data = {
            'user_info': {
                'id': current_user.id,
                'email': current_user.email,
                'created_at': current_user.created_at.isoformat()
            },
            'performances': [
                {
                    'id': p.id,
                    'venue_name': p.venue_name,
                    'created_at': p.created_at.isoformat()
                } for p in performances
            ]
        }
        
        export_data = privacy_service.generate_data_export(user_data)
        
        return {
            "status": "success",
            "data": export_data
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to export data: {str(e)}")

@router.post("/delete-data")
async def delete_user_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete user data for GDPR compliance"""
    try:
        performances = db.exec(
            select(Performance).where(Performance.user_id == current_user.id)
        ).all()
        
        for performance in performances:
            db.delete(performance)
        
        current_user.email = privacy_service.hash_personal_data(current_user.email)
        current_user.is_active = False
        
        db.commit()
        
        return {
            "status": "success",
            "message": "User data deleted successfully"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete data: {str(e)}")

@router.get("/data-rights")
async def get_data_rights():
    """Get information about user data rights"""
    return {
        "rights": [
            "Right to access your personal data",
            "Right to correct inaccurate data", 
            "Right to delete your data",
            "Right to receive your data in a portable format"
        ],
        "contact": "privacy@feedback.com",
        "retention_policy": "Data retained for 7 years"
    }
