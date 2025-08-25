"""
Simple deletion service for GDPR/CCPA compliance
Simplified version without complex audit logging to fix immediate issue
"""
import hashlib
from datetime import datetime, timezone
from typing import Dict, Any
from sqlmodel import select, delete
from sqlmodel.ext.asyncio.session import AsyncSession
from app.models.user import User
from app.models.performance import Performance
from app.models.song import Song
from app.models.confirmed_song import ConfirmedSong
import logging

logger = logging.getLogger(__name__)

class SimpleDeletionService:
    """Simplified deletion service for immediate GDPR compliance"""
    
    def __init__(self):
        self.salt = "GDPR_ANONYMIZATION_SALT_2024"
    
    def _anonymize_field(self, field_value: str) -> str:
        """Anonymize a field using secure hashing - guaranteed short"""
        if not field_value:
            return "DELETED"
        
        # Create hash and truncate to 12 characters for safety
        hash_value = hashlib.sha256((field_value + self.salt).encode()).hexdigest()
        return f"ANON_{hash_value[:12]}"
    
    async def delete_user_data(self, user_id: str, db: AsyncSession) -> Dict[str, Any]:
        """
        Delete user data in compliance with GDPR/CCPA
        Returns deletion summary
        """
        logger.info(f"Starting GDPR deletion for user {user_id}")
        
        try:
            deletion_stats = {
                'user_id': user_id,
                'deletion_initiated': datetime.now(timezone.utc).isoformat(),
                'total_performances_deleted': 0,
                'total_songs_deleted': 0,
                'total_confirmed_songs_deleted': 0,
                'user_anonymized': False
            }
            
            # Step 1: Delete confirmed songs for user's performances
            performances_result = await db.exec(
                select(Performance).where(Performance.user_id == user_id)
            )
            performances = performances_result.all()
            
            confirmed_songs_count = 0
            for performance in performances:
                confirmed_result = await db.exec(
                    select(ConfirmedSong).where(ConfirmedSong.performance_id == performance.id)
                )
                confirmed_songs = confirmed_result.all()
                confirmed_songs_count += len(confirmed_songs)
                
                for confirmed_song in confirmed_songs:
                    await db.delete(confirmed_song)
            
            deletion_stats['total_confirmed_songs_deleted'] = confirmed_songs_count
            
            # Step 2: Delete performances
            for performance in performances:
                await db.delete(performance)
            deletion_stats['total_performances_deleted'] = len(performances)
            
            # Step 3: Delete songs
            songs_result = await db.exec(
                select(Song).where(Song.user_id == user_id)
            )
            songs = songs_result.all()
            
            for song in songs:
                await db.delete(song)
            deletion_stats['total_songs_deleted'] = len(songs)
            
            # Step 4: Anonymize user data (soft deletion)
            user_result = await db.exec(select(User).where(User.id == user_id))
            user = user_result.first()
            
            if user:
                # Test our anonymization first
                test_email = self._anonymize_field(user.email)
                logger.info(f"Anonymizing email to: {test_email} (length: {len(test_email)})")
                
                # Anonymize all sensitive fields with detailed logging
                new_email = self._anonymize_field(user.email)
                new_username = self._anonymize_field(user.username)
                new_dob = self._anonymize_field(user.dob)
                new_address = self._anonymize_field(user.address)
                new_phone = self._anonymize_field(user.phone_number)
                
                logger.info(f"BEFORE - email: {user.email[:20]}...")
                logger.info(f"AFTER  - email: {new_email} (len: {len(new_email)})")
                logger.info(f"AFTER  - username: {new_username} (len: {len(new_username)})")
                
                user.email = new_email
                user.username = new_username
                user.dob = new_dob
                user.address = new_address
                user.phone_number = new_phone
                
                # Handle optional fields
                if user.ipi_number:
                    user.ipi_number = self._anonymize_field(user.ipi_number)
                if user.artist_band_name:
                    user.artist_band_name = self._anonymize_field(user.artist_band_name)
                
                # Anonymize password
                password_hash = hashlib.sha256(user_id.encode()).hexdigest()[:12]
                user.password = f"DELETED_ACCOUNT_{password_hash}"
                
                # Clear reset tokens
                user.reset_code = None
                user.reset_code_expires = None
                
                # Deactivate account
                user.is_active = False
                
                db.add(user)
                deletion_stats['user_anonymized'] = True
                
                logger.info(f"User anonymized - email: {user.email}, username: {user.username}")
            
            # Commit all changes
            await db.commit()
            
            logger.info(f"GDPR deletion completed for user {user_id}: {deletion_stats}")
            return deletion_stats
            
        except Exception as e:
            await db.rollback()
            logger.error(f"GDPR deletion failed for user {user_id}: {str(e)}")
            raise e

# Global instance
simple_deletion_service = SimpleDeletionService()
