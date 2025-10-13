"""
Minimal deletion service for GDPR/CCPA compliance
Just marks user as deleted and removes related data - no field anonymization
"""
from datetime import datetime, timezone
from typing import Dict, Any
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession
from app.models.user import User
from app.models.performance import Performance
from app.models.song import Song
from app.models.confirmed_song import ConfirmedSong
from app.models.manual_upload_song import ManualUploadSong
import logging

logger = logging.getLogger(__name__)

class MinimalDeletionService:
    """Minimal deletion service - just deletes data and marks user inactive"""
    
    async def delete_user_data(self, user_id: str, db: AsyncSession) -> Dict[str, Any]:
        """
        Delete user data and mark account as deleted
        Returns deletion summary
        """
        logger.info(f"Starting minimal deletion for user {user_id}")
        
        try:
            deletion_stats = {
                'user_id': user_id,
                'deletion_initiated': datetime.now(timezone.utc).isoformat(),
                'total_performances_deleted': 0,
                'total_songs_deleted': 0,
                'total_confirmed_songs_deleted': 0,
                'total_manual_upload_songs_deleted': 0,
                'user_anonymized': False
            }
            
            # Step 1: Get all user's performances
            performances_result = await db.exec(
                select(Performance).where(Performance.user_id == user_id)
            )
            performances = performances_result.all()
            
            # Step 2: Delete confirmed songs AND manual upload songs for each performance
            confirmed_songs_count = 0
            manual_songs_count = 0
            
            for performance in performances:
                # Delete confirmed songs
                confirmed_result = await db.exec(
                    select(ConfirmedSong).where(ConfirmedSong.performance_id == performance.id)
                )
                confirmed_songs = confirmed_result.all()
                confirmed_songs_count += len(confirmed_songs)
                
                for confirmed_song in confirmed_songs:
                    await db.delete(confirmed_song)
                
                # Delete manual upload songs
                manual_result = await db.exec(
                    select(ManualUploadSong).where(ManualUploadSong.performance_id == performance.id)
                )
                manual_songs = manual_result.all()
                manual_songs_count += len(manual_songs)
                
                for manual_song in manual_songs:
                    await db.delete(manual_song)
            
            deletion_stats['total_confirmed_songs_deleted'] = confirmed_songs_count
            deletion_stats['total_manual_upload_songs_deleted'] = manual_songs_count
            logger.info(f"Deleted {confirmed_songs_count} confirmed songs and {manual_songs_count} manual upload songs")
            
            # Step 3: Delete performances
            for performance in performances:
                await db.delete(performance)
            deletion_stats['total_performances_deleted'] = len(performances)
            logger.info(f"Deleted {len(performances)} performances")
            
            # Step 4: Delete songs
            songs_result = await db.exec(
                select(Song).where(Song.user_id == user_id)
            )
            songs = songs_result.all()
            
            for song in songs:
                await db.delete(song)
            deletion_stats['total_songs_deleted'] = len(songs)
            logger.info(f"Deleted {len(songs)} songs")
            
            # Step 5: Mark user as deleted (NO field anonymization - just flag as deleted)
            user_result = await db.exec(select(User).where(User.id == user_id))
            user = user_result.first()
            
            if user:
                logger.info(f"Marking user as deleted: {user.email}")
                
                # Just mark as inactive and clear sensitive auth data
                user.is_active = False
                user.reset_code = None
                user.reset_code_expires = None
                
                # Add a unique prefix to email to identify as deleted
                import time
                timestamp = int(time.time())
                
                if not user.email.startswith("DELETED_"):
                    user.email = f"DELETED_{timestamp}_{user.email}"
                
                # Anonymize full name
                if not user.full_name.startswith("DELETED_"):
                    user.full_name = f"DELETED_USER_{timestamp}"
                
                db.add(user)
                deletion_stats['user_anonymized'] = True
                
                logger.info(f"User marked as deleted - user_id: {user_id}, email: {user.email}")
            
            # Commit all changes
            await db.commit()
            
            logger.info(f"Minimal deletion completed for user {user_id}: {deletion_stats}")
            return deletion_stats
            
        except Exception as e:
            await db.rollback()
            logger.error(f"Minimal deletion failed for user {user_id}: {str(e)}")
            raise e

# Global instance
minimal_deletion_service = MinimalDeletionService()
