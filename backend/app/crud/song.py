from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select, update, delete
from typing import List, Optional
from app.models.song import Song, SongStatus, CommercialReleaseStatus
from app.models.manual_upload_song import ManualUploadSong
from app.schemas.song import SongUploadRequest, SongMetadataUpdate
from datetime import datetime, timezone, timedelta
import logging

logger = logging.getLogger(__name__)

async def create_song(
    session: AsyncSession,
    user_id: str,
    file_name: str,
    file_size: int,
    s3_key: Optional[str] = None,
    encrypted_key: str = "",
    title: str = "",
    duration: Optional[float] = None,
    isrc: Optional[str] = None,
    commercial_release: CommercialReleaseStatus = CommercialReleaseStatus.NO,
    audd_artist_name: Optional[str] = None,
    audd_title: Optional[str] = None,
    audd_duration: Optional[float] = None,
    audd_isrc: Optional[str] = None,
    status: SongStatus = SongStatus.PENDING
) -> Song:
    """Create a new song record"""
    try:
        song = Song(
            user_id=user_id,
            file_name=file_name,
            file_size=file_size,
            s3_key=s3_key,
            encrypted_key=encrypted_key,
            title=title,
            duration=duration,
            isrc=isrc,
            commercial_release=commercial_release,
            audd_artist_name=audd_artist_name,
            audd_title=audd_title,
            audd_duration=audd_duration,
            audd_isrc=audd_isrc,
            status=status
        )
        
        session.add(song)
        await session.commit()
        await session.refresh(song)
        
        return song
        
    except Exception as e:
        logger.error(f"Error creating song: {e}")
        await session.rollback()
        raise

async def get_song_by_id(session: AsyncSession, song_id: str, user_id: str) -> Optional[Song]:
    """Get a song by ID for a specific user"""
    try:
        statement = select(Song).where(Song.id == song_id, Song.user_id == user_id)
        result = await session.exec(statement)
        return result.first()
        
    except Exception as e:
        logger.error(f"Error getting song by ID: {e}")
        return None

async def get_songs_by_user(
    session: AsyncSession,
    user_id: str,
    page: int = 1,
    per_page: int = 20,
    status: Optional[SongStatus] = None,
    search: Optional[str] = None
) -> tuple[List[Song], int]:
    """Get songs for a user with pagination and filtering"""
    try:
        # Build query
        query = select(Song).where(Song.user_id == user_id)
        
        # Add status filter
        if status:
            query = query.where(Song.status == status)
        
        # Add search filter
        if search:
            search_term = f"%{search}%"
            query = query.where(
                (Song.title.ilike(search_term)) |
                (Song.isrc.ilike(search_term)) |
                (Song.audd_artist_name.ilike(search_term))
            )
        
        # Get total count
        count_statement = select(Song).where(Song.user_id == user_id)
        if status:
            count_statement = count_statement.where(Song.status == status)
        if search:
            search_term = f"%{search}%"
            count_statement = count_statement.where(
                (Song.title.ilike(search_term)) |
                (Song.isrc.ilike(search_term)) |
                (Song.audd_artist_name.ilike(search_term))
            )
        
        count_result = await session.exec(count_statement)
        total_count = len(count_result.all())
        
        # Add pagination
        if page > 0:
            offset = (page - 1) * per_page
            query = query.offset(offset).limit(per_page)
        
        # Order by created_at descending
        query = query.order_by(Song.created_at.desc())
        
        # Execute query
        result = await session.exec(query)
        songs = result.all()
        
        return songs, total_count
        
    except Exception as e:
        logger.error(f"Error getting songs by user: {e}")
        return [], 0

async def update_song_metadata(
    session: AsyncSession,
    song_id: str,
    user_id: str,
    metadata: SongMetadataUpdate
) -> Optional[Song]:
    """Update song metadata"""
    try:
        # Get the song first
        song = await get_song_by_id(session, song_id, user_id)
        if not song:
            return None
        
        # Update fields
        update_data = {}
        if metadata.title is not None:
            update_data["title"] = metadata.title
        if metadata.isrc is not None:
            update_data["isrc"] = metadata.isrc
        if metadata.commercial_release is not None:
            update_data["commercial_release"] = metadata.commercial_release
        
        # Add updated_at timestamp
        update_data["updated_at"] = datetime.now(timezone.utc).replace(tzinfo=None)
        
        # Execute update
        statement = (
            update(Song)
            .where(Song.id == song_id, Song.user_id == user_id)
            .values(**update_data)
        )
        
        await session.exec(statement)
        await session.commit()
        
        # Return updated song
        return await get_song_by_id(session, song_id, user_id)
        
    except Exception as e:
        logger.error(f"Error updating song metadata: {e}")
        await session.rollback()
        return None

async def update_song_status(
    session: AsyncSession,
    song_id: str,
    user_id: str,
    status: SongStatus,
    verification_notes: Optional[str] = None
) -> Optional[Song]:
    """Update song status and verification notes"""
    try:
        update_data = {
            "status": status,
            "updated_at": datetime.now(timezone.utc).replace(tzinfo=None)
        }
        
        if verification_notes is not None:
            update_data["verification_notes"] = verification_notes
        
        statement = (
            update(Song)
            .where(Song.id == song_id, Song.user_id == user_id)
            .values(**update_data)
        )
        
        await session.exec(statement)
        await session.commit()
        
        return await get_song_by_id(session, song_id, user_id)
        
    except Exception as e:
        logger.error(f"Error updating song status: {e}")
        await session.rollback()
        return None

async def update_audd_metadata(
    session: AsyncSession,
    song_id: str,
    user_id: str,
    audd_artist_name: Optional[str] = None,
    audd_title: Optional[str] = None,
    audd_duration: Optional[float] = None,
    audd_isrc: Optional[str] = None,
    status: SongStatus = None
) -> Optional[Song]:
    """Update AudD metadata for a song"""
    try:
        update_data = {
            "updated_at": datetime.now(timezone.utc).replace(tzinfo=None)
        }
        
        if audd_artist_name is not None:
            update_data["audd_artist_name"] = audd_artist_name
        if audd_title is not None:
            update_data["audd_title"] = audd_title
        if audd_duration is not None:
            update_data["audd_duration"] = audd_duration
        if audd_isrc is not None:
            update_data["audd_isrc"] = audd_isrc
        if status is not None:
            update_data["status"] = status
        
        statement = (
            update(Song)
            .where(Song.id == song_id, Song.user_id == user_id)
            .values(**update_data)
        )
        
        await session.exec(statement)
        await session.commit()
        
        return await get_song_by_id(session, song_id, user_id)
        
    except Exception as e:
        logger.error(f"Error updating AudD metadata: {e}")
        await session.rollback()
        return None

async def update_song_verification(
    session: AsyncSession,
    song_id: str,
    verified: bool,
    needs_review: bool,
    verification_notes: Optional[str] = None
) -> Optional[Song]:
    """Update song verification status based on AudD results"""
    try:
        # Determine status based on verification results
        if verified:
            status = SongStatus.VERIFIED
        elif needs_review:
            status = SongStatus.FLAGGED
        else:
            status = SongStatus.PENDING
        
        update_data = {
            "status": status,
            "updated_at": datetime.now(timezone.utc).replace(tzinfo=None)
        }
        
        if verification_notes:
            update_data["verification_notes"] = verification_notes
        
        statement = (
            update(Song)
            .where(Song.id == song_id)
            .values(**update_data)
        )
        
        await session.exec(statement)
        await session.commit()
        
        # Return updated song
        result = await session.exec(select(Song).where(Song.id == song_id))
        return result.first()
        
    except Exception as e:
        logger.error(f"Error updating song verification: {e}")
        await session.rollback()
        return None

async def delete_song(session: AsyncSession, song_id: str, user_id: str) -> bool:
    """Delete a song and its related manual upload song references"""
    try:
        # First, delete any manual upload songs that reference this song
        manual_upload_statement = delete(ManualUploadSong).where(
            ManualUploadSong.original_song_id == song_id
        )
        manual_result = await session.exec(manual_upload_statement)
        manual_rows_deleted = manual_result.rowcount if hasattr(manual_result, 'rowcount') else 0
        if manual_rows_deleted:
            logger.info(f"Deleted {manual_rows_deleted} manual upload song references for song {song_id}")
        
        # Now delete the song itself
        statement = delete(Song).where(Song.id == song_id, Song.user_id == user_id)
        result = await session.exec(statement)
        rows_deleted = result.rowcount if hasattr(result, 'rowcount') else None
        logger.info(f"Rows deleted for song {song_id}: {rows_deleted}")
        await session.commit()
        return rows_deleted and rows_deleted > 0
    except Exception as e:
        logger.error(f"Error deleting song: {e}")
        await session.rollback()
        return False

async def check_duplicate_isrc(session: AsyncSession, isrc: str, user_id: str, exclude_song_id: Optional[str] = None) -> bool:
    """Check if ISRC already exists for the user"""
    try:
        query = select(Song).where(Song.isrc == isrc, Song.user_id == user_id)
        
        if exclude_song_id:
            query = query.where(Song.id != exclude_song_id)
        
        result = await session.exec(query)
        return result.first() is not None
        
    except Exception as e:
        logger.error(f"Error checking duplicate ISRC: {e}")
        return False

async def check_duplicate_audd_isrc(session: AsyncSession, audd_isrc: str, user_id: str, exclude_song_id: Optional[str] = None) -> bool:
    """Check if audd_ISRC already exists for the user"""
    try:
        logger.info(f"🔍 Checking for duplicate audd_ISRC: '{audd_isrc}' for user: {user_id}")
        logger.info(f"🔍 Exclude song ID: {exclude_song_id}")
        
        # First, let's see what audd_isrc values exist for this user
        all_songs_query = select(Song).where(Song.user_id == user_id, Song.audd_isrc.is_not(None))
        all_songs_result = await session.exec(all_songs_query)
        all_songs = all_songs_result.all()
        logger.info(f"🔍 All songs with audd_isrc for user {user_id}:")
        for song in all_songs:
            logger.info(f"  - Song ID: {song.id}, Title: {song.title}, audd_isrc: '{song.audd_isrc}'")
        
        # Check for duplicates using audd_isrc field only
        query = select(Song).where(Song.audd_isrc == audd_isrc, Song.user_id == user_id)
        if exclude_song_id:
            query = query.where(Song.id != exclude_song_id)
        
        result = await session.exec(query)
        duplicate_song = result.first()
        
        if duplicate_song:
            logger.info(f"🚨 DUPLICATE FOUND! audd_ISRC: {audd_isrc} (Song: {duplicate_song.title}, ID: {duplicate_song.id})")
            return True
        else:
            logger.info(f"✅ No duplicate found for audd_ISRC: {audd_isrc}")
        
        return False
        
    except Exception as e:
        logger.error(f"❌ Error checking duplicate audd_ISRC: {e}")
        return False

async def get_duplicate_audd_isrc_info(session: AsyncSession, audd_isrc: str, user_id: str, exclude_song_id: Optional[str] = None) -> Optional[dict]:
    """Get information about the duplicate audd_ISRC song"""
    try:
        query = select(Song).where(Song.audd_isrc == audd_isrc, Song.user_id == user_id)
        
        if exclude_song_id:
            query = query.where(Song.id != exclude_song_id)
        
        result = await session.exec(query)
        duplicate_song = result.first()
        
        if duplicate_song:
            return {
                "song_id": duplicate_song.id,
                "title": duplicate_song.title,
                "artist_name": duplicate_song.audd_artist_name or "Unknown",
                "audd_isrc": duplicate_song.audd_isrc,
                "created_at": duplicate_song.created_at.isoformat() if duplicate_song.created_at else None
            }
        
        return None
        
    except Exception as e:
        logger.error(f"Error getting duplicate audd_ISRC info: {e}")
        return None

async def get_user_upload_stats(session: AsyncSession, user_id: str) -> dict:
    """Get upload statistics for a user"""
    try:
        # Total songs
        total_statement = select(Song).where(Song.user_id == user_id)
        total_result = await session.exec(total_statement)
        total_songs = len(total_result.all())
        
        # Songs by status
        status_counts = {}
        for status in SongStatus:
            status_statement = select(Song).where(Song.user_id == user_id, Song.status == status)
            status_result = await session.exec(status_statement)
            status_counts[status.value] = len(status_result.all())
        
        # Total file size
        size_statement = select(Song.file_size).where(Song.user_id == user_id)
        size_result = await session.exec(size_statement)
        total_size = sum(size_result.all())
        
        return {
            "total_songs": total_songs,
            "status_counts": status_counts,
            "total_size_bytes": total_size,
            "total_size_mb": round(total_size / (1024 * 1024), 2)
        }
        
    except Exception as e:
        logger.error(f"Error getting user upload stats: {e}")
        return {
            "total_songs": 0,
            "status_counts": {},
            "total_size_bytes": 0,
            "total_size_mb": 0
        } 

async def delete_old_incomplete_songs(session: AsyncSession, max_age_minutes: int = 10) -> int:
    """Delete songs stuck in 'processing' or 'pending' status for more than max_age_minutes."""
    try:
        cutoff = datetime.now(timezone.utc) - timedelta(minutes=max_age_minutes)
        statement = delete(Song).where(
            Song.status.in_([SongStatus.PROCESSING, SongStatus.PENDING]),
            Song.created_at < cutoff
        )
        result = await session.exec(statement)
        rows_deleted = result.rowcount if hasattr(result, 'rowcount') else None
        await session.commit()
        logger.info(f"Deleted {rows_deleted} old incomplete songs.")
        return rows_deleted or 0
    except Exception as e:
        logger.error(f"Error deleting old incomplete songs: {e}")
        await session.rollback()
        return 0 