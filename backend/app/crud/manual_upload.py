from sqlmodel import Session, select
from typing import List, Optional
from datetime import datetime, timezone
import logging

logger = logging.getLogger(__name__)

from ..models.manual_upload_song import ManualUploadSong
from ..schemas.manual_upload import ManualUploadCreate, ManualUploadSongData

class ManualUploadCRUD:
    
    @staticmethod
    async def create_manual_upload_songs(
        db: Session, 
        manual_upload_data: ManualUploadCreate
    ) -> List[ManualUploadSong]:
        """Create manual upload song records for a performance"""
        logger.info(f"📝 Creating manual upload songs for performance: {manual_upload_data.performance_id}")
        
        manual_upload_songs = []
        
        for song_data in manual_upload_data.manual_upload_songs:
            manual_upload_song = ManualUploadSong(
                performance_id=manual_upload_data.performance_id,
                upload_type=song_data.upload_type,
                original_song_id=song_data.original_song_id,
                manual_title=song_data.manual_title,
                manual_artist_name=song_data.manual_artist_name,
                final_song_name=song_data.final_song_name,
                final_artist_name=song_data.final_artist_name,
                is_included=song_data.is_included
            )
            db.add(manual_upload_song)
            manual_upload_songs.append(manual_upload_song)
        
        await db.commit()
        
        # Refresh all objects to get their IDs
        for song in manual_upload_songs:
            await db.refresh(song)
        
        logger.info(f"✅ Created {len(manual_upload_songs)} manual upload songs")
        return manual_upload_songs
    
    @staticmethod
    async def get_manual_upload_songs_by_performance(
        db: Session, 
        performance_id: str
    ) -> List[ManualUploadSong]:
        """Get all manual upload songs for a specific performance"""
        statement = select(ManualUploadSong).where(ManualUploadSong.performance_id == performance_id)
        result = await db.exec(statement)
        return list(result.all())
    
    @staticmethod
    async def get_manual_upload_song(db: Session, song_id: str) -> Optional[ManualUploadSong]:
        """Get a manual upload song by ID"""
        statement = select(ManualUploadSong).where(ManualUploadSong.id == song_id)
        result = await db.exec(statement)
        return result.first()
    
    @staticmethod
    async def delete_manual_upload_songs_by_performance(
        db: Session, 
        performance_id: str
    ) -> int:
        """Delete all manual upload songs for a specific performance"""
        statement = select(ManualUploadSong).where(ManualUploadSong.performance_id == performance_id)
        result = await db.exec(statement)
        songs_to_delete = list(result.all())
        
        for song in songs_to_delete:
            await db.delete(song)
        
        await db.commit()
        logger.info(f"🗑️ Deleted {len(songs_to_delete)} manual upload songs for performance {performance_id}")
        return len(songs_to_delete)
