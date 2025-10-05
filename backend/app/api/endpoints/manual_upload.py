from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session
from typing import List, Optional
import logging

logger = logging.getLogger(__name__)

from ...db.database import get_db
from ...crud.manual_upload import ManualUploadCRUD
from ...crud.performance import PerformanceCRUD
from ...crud.dependencies import get_current_user
from ...schemas.manual_upload import (
    ManualUploadCreate, 
    ManualUploadResponse,
    ManualUploadSongResponse
)
from ...models.performance import Performance
from ...models.user import User

router = APIRouter()

@router.post("/", response_model=ManualUploadResponse)
async def create_manual_upload_songs(
    manual_upload_data: ManualUploadCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create manual upload songs for a performance"""
    logger.info(f"🎯 Received manual upload request from user {current_user.id} for performance {manual_upload_data.performance_id}")
    
    try:
        # Verify the performance exists and belongs to the current user
        performance = await PerformanceCRUD.get_performance(db, manual_upload_data.performance_id)
        if not performance:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Performance not found"
            )
        
        if performance.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: You can only access your own performances"
            )
        
        # Delete existing manual upload songs for this performance (if any)
        await ManualUploadCRUD.delete_manual_upload_songs_by_performance(db, manual_upload_data.performance_id)
        
        # Create new manual upload songs
        manual_upload_songs = await ManualUploadCRUD.create_manual_upload_songs(db, manual_upload_data)
        
        # Convert to response format
        song_responses = [
            ManualUploadSongResponse(
                id=song.id,
                performance_id=song.performance_id,
                upload_type=song.upload_type,
                original_song_id=song.original_song_id,
                manual_title=song.manual_title,
                manual_artist_name=song.manual_artist_name,
                final_song_name=song.final_song_name,
                final_artist_name=song.final_artist_name,
                is_included=song.is_included,
                created_at=song.created_at,
                updated_at=song.updated_at
            ) for song in manual_upload_songs
        ]
        
        logger.info(f"✅ Successfully created {len(manual_upload_songs)} manual upload songs")
        return ManualUploadResponse(
            performance_id=manual_upload_data.performance_id,
            manual_upload_songs=song_responses
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ Error creating manual upload songs: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create manual upload songs: {str(e)}"
        )

@router.get("/performance/{performance_id}", response_model=ManualUploadResponse)
async def get_manual_upload_songs(
    performance_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all manual upload songs for a specific performance"""
    logger.info(f"📖 Getting manual upload songs for performance {performance_id} by user {current_user.id}")
    
    try:
        # Verify the performance exists and belongs to the current user
        performance = await PerformanceCRUD.get_performance(db, performance_id)
        if not performance:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Performance not found"
            )
        
        if performance.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: You can only access your own performances"
            )
        
        # Get manual upload songs
        manual_upload_songs = await ManualUploadCRUD.get_manual_upload_songs_by_performance(db, performance_id)
        
        # Convert to response format
        song_responses = [
            ManualUploadSongResponse(
                id=song.id,
                performance_id=song.performance_id,
                upload_type=song.upload_type,
                original_song_id=song.original_song_id,
                manual_title=song.manual_title,
                manual_artist_name=song.manual_artist_name,
                final_song_name=song.final_song_name,
                final_artist_name=song.final_artist_name,
                is_included=song.is_included,
                created_at=song.created_at,
                updated_at=song.updated_at
            ) for song in manual_upload_songs
        ]
        
        return ManualUploadResponse(
            performance_id=performance_id,
            manual_upload_songs=song_responses
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ Error getting manual upload songs: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get manual upload songs: {str(e)}"
        )

