from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from app.db.database import get_db
from app.crud.dependencies import get_current_user
from app.models.user import User
from app.models.song import Song, SongStatus, CommercialReleaseStatus
from app.schemas.song import (
    SongResponse, SongListResponse, SongUploadRequest, SongMetadataUpdate,
    UploadProgressResponse, AudDMetadataResponse
)
from app.crud.song import (
    create_song, get_songs_by_user, get_song_by_id, update_song_metadata,
    update_song_status, update_audd_metadata, delete_song, check_duplicate_isrc,
    get_user_upload_stats, update_song_verification
)
from app.services.audio_service import audio_service
from app.services.audd_service import audd_service
from app.services.cloudinary_service import cloudinary_service
import tempfile
import os
import logging
from typing import Optional, List
import json
import binascii
import requests

from pydantic import BaseModel

logger = logging.getLogger(__name__)
router = APIRouter()

# Helper to extract nonce from encrypted file
def extract_nonce_from_encrypted_file(file_path: str) -> str:
    if file_path.startswith('http://') or file_path.startswith('https://'):
        # Download the first 12 bytes from the remote file
        response = requests.get(file_path, stream=True)
        response.raise_for_status()
        nonce_bytes = b''
        for chunk in response.iter_content(12):
            nonce_bytes += chunk
            if len(nonce_bytes) >= 12:
                nonce_bytes = nonce_bytes[:12]
                break
    else:
        with open(file_path, 'rb') as f:
            nonce_bytes = f.read(12)
    return binascii.hexlify(nonce_bytes).decode()

@router.post("/upload", response_model=SongResponse, status_code=status.HTTP_201_CREATED)
async def upload_song(
    file: UploadFile = File(...),
    title: str = Form(...),
    isrc: Optional[str] = Form(None),
    commercial_release: CommercialReleaseStatus = Form(CommercialReleaseStatus.NO),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """Upload a new song file with metadata"""
    try:
        # Validate file
        if not file.filename:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No file provided"
            )
        
        # Check file extension
        file_ext = os.path.splitext(file.filename)[1].lower()
        if file_ext not in audio_service.supported_formats:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported file format: {file_ext}"
            )
        
        # Check ISRC if provided
        if isrc:
            is_duplicate = await check_duplicate_isrc(session, isrc, current_user.id)
            if is_duplicate:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="ISRC already exists for this user"
                )
        
        # Save uploaded file temporarily
        with tempfile.NamedTemporaryFile(delete=False, suffix=file_ext) as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_file_path = temp_file.name

        try:
            # Validate file (including MIME type)
            is_valid, validation_message = audio_service.validate_audio_file(temp_file_path, len(content), file.content_type)
            if not is_valid:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=validation_message
                )
            # Process audio file
            processing_success, processing_result, processing_message = audio_service.process_audio_file(temp_file_path)
            
            if not processing_success:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Audio processing failed: {processing_message}"
                )
            
            # Upload to Cloudinary
            upload_success, cloud_url, cloud_data = cloudinary_service.upload_file(
                processing_result['encrypted_path'],
                current_user.id,
                f"{processing_result['file_hash']}.mp3"
            )

            # Clean up encrypted file after upload
            if os.path.exists(processing_result['encrypted_path']):
                os.unlink(processing_result['encrypted_path'])
            
            if not upload_success:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Failed to upload file to cloud storage"
                )
            
            # Use Cloudinary URL as file path
            cloud_path = cloud_url
            
            # Create song record
            song = await create_song(
                session=session,
                user_id=current_user.id,
                file_name=file.filename,
                file_size=processing_result['original_size'],
                file_path=cloud_path,
                cloudinary_public_id=cloud_data.get('public_id'),
                encrypted_key=processing_result['encryption_key'],
                title=title,
                duration=processing_result['duration'],
                isrc=isrc,
                commercial_release=commercial_release,
                status=SongStatus.PROCESSING
            )
            

            
            # Return song fields + nonce from processing_result
            response_data = song.dict()
            response_data['nonce'] = processing_result['nonce']
            return response_data
            
        finally:
            # Clean up temporary file
            if os.path.exists(temp_file_path):
                os.unlink(temp_file_path)
                
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error uploading song: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error during upload"
        )

@router.get("/", response_model=SongListResponse)
async def get_songs(
    page: int = 1,
    per_page: int = 20,
    status: Optional[SongStatus] = None,
    search: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """Get user's songs with pagination and filtering"""
    try:
        songs, total_count = await get_songs_by_user(
            session=session,
            user_id=current_user.id,
            page=page,
            per_page=per_page,
            status=status,
            search=search
        )
        # Build response list with nonce for each song
        response_songs = []
        for song in songs:
            try:
                nonce = extract_nonce_from_encrypted_file(song.file_path)
            except Exception:
                nonce = ""
            song_dict = song.dict()
            song_dict['nonce'] = nonce
            response_songs.append(song_dict)
        return SongListResponse(
            songs=response_songs,
            total=total_count,
            page=page,
            per_page=per_page
        )
        
    except Exception as e:
        logger.error(f"Error getting songs: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error"
        )

@router.get("/{song_id}", response_model=SongResponse)
async def get_song(
    song_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """Get a specific song by ID"""
    try:
        song = await get_song_by_id(session, song_id, current_user.id)
        if not song:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Song not found"
            )
        
        # Extract nonce from encrypted file
        try:
            nonce = extract_nonce_from_encrypted_file(song.file_path)
        except Exception:
            nonce = ""
        
        # Create response with nonce
        response_data = song.dict()
        response_data['nonce'] = nonce
        return response_data
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting song: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error"
        )

@router.put("/{song_id}/metadata", response_model=SongResponse)
async def update_song_metadata_endpoint(
    song_id: str,
    metadata: SongMetadataUpdate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """Update song metadata"""
    try:
        # Check if song exists
        song = await get_song_by_id(session, song_id, current_user.id)
        if not song:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Song not found"
            )
        
        # Check ISRC duplicate if updating ISRC
        if metadata.isrc and metadata.isrc != song.isrc:
            is_duplicate = await check_duplicate_isrc(session, metadata.isrc, current_user.id, song_id)
            if is_duplicate:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="ISRC already exists for this user"
                )
        
        # Update metadata and set status to PENDING
        updated_song = await update_song_metadata(session, song_id, current_user.id, metadata)
        if not updated_song:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to update song metadata"
            )
        
        # Set status to PENDING after metadata update
        await update_song_status(session, song_id, current_user.id, SongStatus.PENDING)
        
        # Return updated song (refetch to get new status)
        song = await get_song_by_id(session, song_id, current_user.id)
        # Extract nonce from encrypted file
        nonce = extract_nonce_from_encrypted_file(song.file_path)
        response_data = song.dict()
        response_data['nonce'] = nonce
        return response_data
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating song metadata: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error"
        )

@router.put("/{song_id}/reupload", response_model=SongResponse)
async def reupload_song(
    song_id: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """Re-upload a new file for an existing song. After re-upload, require metadata update."""
    try:
        # Check if song exists
        song = await get_song_by_id(session, song_id, current_user.id)
        if not song:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Song not found"
            )
        # Save uploaded file temporarily
        file_ext = os.path.splitext(file.filename)[1].lower()
        with tempfile.NamedTemporaryFile(delete=False, suffix=file_ext) as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_file_path = temp_file.name
        try:
            # Validate file (including MIME type)
            is_valid, validation_message = audio_service.validate_audio_file(temp_file_path, len(content), file.content_type)
            if not is_valid:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=validation_message
                )
            # Process audio file
            processing_success, processing_result, processing_message = audio_service.process_audio_file(temp_file_path)
            if not processing_success:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Audio processing failed: {processing_message}"
                )
            # Upload to Cloudinary
            upload_success, cloud_url, cloud_data = cloudinary_service.upload_file(
                processing_result['encrypted_path'],
                current_user.id,
                f"{processing_result['file_hash']}.mp3"
            )
            # Clean up encrypted file after upload
            if os.path.exists(processing_result['encrypted_path']):
                os.unlink(processing_result['encrypted_path'])
            if not upload_success:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Failed to upload file to cloud storage"
                )
            # Use Cloudinary URL as file path
            cloud_path = cloud_url
            # Update song record with new file info, set status to PENDING, but keep existing metadata
            await update_song_status(session, song_id, current_user.id, SongStatus.PENDING)
            # Update file info
            song.file_name = file.filename
            song.file_size = processing_result['original_size']
            song.file_path = cloud_path
            song.cloudinary_public_id = cloud_data.get('public_id')
            song.encrypted_key = processing_result['encryption_key']
            song.duration = processing_result['duration']
            await session.commit()
            # Return song fields + nonce, but require metadata update on frontend
            response_data = song.dict()
            response_data['nonce'] = processing_result['nonce']
            response_data['require_metadata_update'] = True
            return response_data
        finally:
            if os.path.exists(temp_file_path):
                os.unlink(temp_file_path)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error re-uploading song: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error during re-upload"
        )

@router.delete("/{song_id}", status_code=status.HTTP_200_OK)
async def delete_song_endpoint(
    song_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """Delete a song"""
    try:
        logger.info(f"Attempting to delete song {song_id} for user {current_user.id}")
        song = await get_song_by_id(session, song_id, current_user.id)
        if not song:
            logger.warning(f"Song {song_id} not found for user {current_user.id}")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Song not found"
            )
        if song.cloudinary_public_id:
            from app.services.cloudinary_service import cloudinary_service
            logger.info(f"Deleting file from Cloudinary: {song.cloudinary_public_id}")
            cloudinary_service.delete_file(song.cloudinary_public_id)
        success = await delete_song(session, song_id, current_user.id)
        if not success:
            logger.error(f"Failed to delete song {song_id} from DB for user {current_user.id}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to delete song"
            )
        logger.info(f"Successfully deleted song {song_id} for user {current_user.id}")
        return {"message": "Song deleted", "song_id": song_id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting song: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error"
        )

@router.get("/stats/summary")
async def get_upload_stats(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """Get user's upload statistics"""
    try:
        stats = await get_user_upload_stats(session, current_user.id)
        return stats
        
    except Exception as e:
        logger.error(f"Error getting upload stats: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error"
        )







@router.post("/verify-song/{song_id}", response_model=AudDMetadataResponse)
async def verify_song_with_audd(
    song_id: str,
    session: AsyncSession = Depends(get_db)
):
    """Verify song metadata using AudD API with stored audio file"""
    try:
        logger.info(f"Attempting to verify song with ID: {song_id}")
        
        # Get song from database (no user restriction for testing)
        result = await session.exec(select(Song).where(Song.id == song_id))
        song = result.first()
        if not song:
            logger.error(f"Song {song_id} not found in database")
            # Let's also check if any songs exist
            all_songs = await session.exec(select(Song))
            songs_list = all_songs.all()
            logger.info(f"Total songs in database: {len(songs_list)}")
            if songs_list:
                logger.info(f"Available song IDs: {[s.id for s in songs_list[:5]]}")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Song not found"
            )
        
        logger.info(f"Found song: {song.title}, user_id: {song.user_id}")
        
        # Get user info for artist name
        user_result = await session.exec(select(User).where(User.id == song.user_id))
        user = user_result.first()
        if not user:
            logger.error(f"User {song.user_id} not found for song {song_id}")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )
        
        logger.info(f"Found user: {user.email}, username: {user.username}, artist_name: {user.artist_band_name}")
        
        # Extract nonce from encrypted file for decryption
        try:
            nonce = extract_nonce_from_encrypted_file(song.file_path)
            logger.info(f"Extracted nonce: {nonce}")
        except Exception as e:
            logger.error(f"Failed to extract nonce: {e}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to extract nonce from encrypted file"
            )
        
        # Use the Cloudinary URL and decryption details for AudD API
        audio_url = song.file_path
        encryption_key = song.encrypted_key
        logger.info(f"Using audio URL for AudD: {audio_url}")
        logger.info(f"Using encryption key: {encryption_key[:8]}...{encryption_key[-4:]}")
        
        # Call AudD API with decryption support
        # Compare against username instead of artist_band_name
        try:
            audd_result = await audd_service.recognize_song(
                audio_url=audio_url,
                artist_name=user.username,  # Use username for comparison
                isrc=song.isrc,
                encryption_key=encryption_key,
                nonce=nonce
            )
            logger.info(f"AudD API call completed successfully")
        except Exception as e:
            logger.error(f"Error calling AudD API: {e}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Error calling AudD API: {str(e)}"
            )
        
        logger.info(f"AudD verification result for song {song_id}: {audd_result}")
        
        # Update song with verification results
        await update_song_verification(
            session, 
            song_id, 
            audd_result.verified, 
            audd_result.needs_review,
            verification_notes=f"AudD verification: {audd_result.artist_name} - {audd_result.title}"
        )
        
        # Also update AudD metadata fields
        await update_audd_metadata(
            session=session,
            song_id=song_id,
            user_id=user.id, # Pass user.id for update_audd_metadata
            audd_artist_name=audd_result.artist_name,
            audd_title=audd_result.title,
            audd_duration=audd_result.duration,
            audd_isrc=audd_result.isrc
        )
        
        return audd_result
                
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error verifying song {song_id} with AudD: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error during song verification"
        )



 