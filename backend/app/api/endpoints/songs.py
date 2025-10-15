from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, BackgroundTasks
from pydantic import ValidationError
from fastapi.responses import StreamingResponse
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select, update
from app.db.database import get_db
from app.crud.dependencies import get_current_user
from app.models.user import User
from app.models.song import Song, SongStatus, CommercialReleaseStatus
from app.schemas.song import (
    SongResponse, SongListResponse, SongUploadRequest, SongMetadataUpdate,
    UploadProgressResponse, AudDMetadataResponse, Mp3Chunk
)
from app.crud.song import (
    create_song, get_songs_by_user, get_song_by_id, update_song_metadata,
    update_song_status, update_audd_metadata, delete_song, check_duplicate_isrc,
    check_duplicate_audd_isrc, get_duplicate_audd_isrc_info, get_user_upload_stats, update_song_verification
)
from app.services.audio_service import audio_service
from app.services.audd_service import audd_service
from app.services.version_id_service import v_id_service
from app.services.s3_service import s3_service
import tempfile
import sys, os
import logging
from typing import Optional, List
import binascii
from datetime import datetime, timezone
import io
import boto3

from pydantic import BaseModel

def generate_s3_url(s3_key: str) -> str:
    """Generate S3 URL from key using environment variables"""
    bucket_name = os.getenv("AWS_S3_BUCKET_NAME")
    region = os.getenv("AWS_S3_REGION", "eu-north-1")
    
    if not bucket_name:
        raise ValueError("AWS_S3_BUCKET_NAME environment variable is required")
    
    return f"https://{bucket_name}.s3.{region}.amazonaws.com/{s3_key}"

logger = logging.getLogger(__name__)
router = APIRouter()

async def verify_song_background(song_id: str, user_id: str):
    """Background task to verify a song with AudD API"""
    try:
        logger.info(f"Background verification started for song {song_id}")
        
        # Create a new database session for the background task
        from app.db.database import get_db, engine
        from sqlmodel.ext.asyncio.session import AsyncSession
        
        # Create a new session explicitly for the background task
        async with AsyncSession(engine) as session:
            try:
                # Get song from database
                song = await get_song_by_id(session, song_id, user_id)
                if not song:
                    logger.error(f"Song {song_id} not found for background verification")
                    return
                
                logger.info(f"Found song: {song.title}, current status: {song.status}")
                
                # Get user info
                user_result = await session.exec(select(User).where(User.id == user_id))
                user = user_result.first()
                if not user:
                    logger.error(f"User {user_id} not found for background verification")
                    return
                
                logger.info(f"Found user: {user.username}")
                
                # Generate S3 URL and extract nonce from encrypted file for decryption (same as working endpoint)
                try:
                    s3_url = generate_s3_url(song.s3_key)
                    nonce = extract_nonce_from_encrypted_file(song.s3_key)  # Use s3_key directly
                    logger.info(f"Extracted nonce: {nonce[:20]}...")
                except Exception as e:
                    logger.error(f"Failed to extract nonce: {e}")
                    return
                
                # Call AudD API with decryption support (same as working endpoint)
                try:
                    audd_result = await audd_service.recognize_song(
                        audio_url=s3_url,  # Pass S3 URL
                        artist_name=user.artist_band_name,
                        isrc=song.isrc,
                        encryption_key=song.encrypted_key,
                        nonce=nonce
                    )
                    logger.info(f"AudD API call completed successfully")
                except Exception as e:
                    logger.error(f"Error calling AudD API: {e}")
                    return
                
                logger.info(f"AudD API result: verified={audd_result.verified}, needs_review={audd_result.needs_review}")
                logger.info(f"Full AudD result: {audd_result}")
                
                # Store AudD metadata only if a recognition occurred (verified or needs_review)
                if audd_result.verified or audd_result.needs_review:
                    update_statement = (
                        update(Song)
                        .where(Song.id == song_id, Song.user_id == user_id)
                        .values(
                            audd_artist_name=audd_result.artist_name,
                            audd_title=audd_result.title,
                            audd_duration=audd_result.duration,
                            audd_isrc=audd_result.isrc,
                            updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                        )
                    )
                    await session.exec(update_statement)
                    await session.commit()
                
                # Check for duplicate audd_ISRC after storing it
                if audd_result.isrc:
                    is_duplicate_audd_isrc = await check_duplicate_audd_isrc(session, audd_result.isrc, user_id, song_id)
                    
                    if is_duplicate_audd_isrc:
                        duplicate_info = await get_duplicate_audd_isrc_info(session, audd_result.isrc, user_id, song_id)
                        logger.warning(f"Duplicate ISRC detected: {audd_result.isrc}")
                        
                        # Update song status to FLAGGED with duplicate warning
                        statement = (
                            update(Song)
                            .where(Song.id == song_id, Song.user_id == user_id)
                            .values(
                                status=SongStatus.FLAGGED,
                                verification_notes=f"⚠️ Duplicate ISRC detected: This song has the same ISRC ({audd_result.isrc}) as another song in the system.",
                                updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                            )
                        )
                        await session.exec(statement)
                        await session.commit()
                        logger.info(f"Song {song_id} flagged as duplicate")
                        logger.info(f"🔍 BACKGROUND: About to return from duplicate detection")
                        return
                
                logger.info(f"🔍 BACKGROUND: Code continued after duplicate detection (should not happen if duplicate was found)")
                # Update song status and AudD metadata based on verification result with explicit transaction
                try:
                    if audd_result.verified:
                        logger.info(f"Attempting to update song {song_id} to VERIFIED status with AudD metadata")
                        # Direct database update to ensure it works - update both status and AudD metadata
                        statement = (
                            update(Song)
                            .where(Song.id == song_id, Song.user_id == user_id)
                            .values(
                                status=SongStatus.VERIFIED,
                                audd_artist_name=audd_result.artist_name,
                                audd_title=audd_result.title,
                                audd_duration=audd_result.duration,
                                audd_isrc=audd_result.isrc,
                                verification_notes=f"✅ Auto-verified via AudD API: Artist '{audd_result.artist_name}' matches profile. Song: '{audd_result.title}' (Duration: {audd_result.duration}s, ISRC: {audd_result.isrc or 'Not found'})",
                                updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                            )
                        )
                        logger.info(f"Executing SQL update statement: {statement}")
                        result = await session.exec(statement)
                        logger.info(f"SQL update result: {result}")
                        
                        # Force commit immediately
                        await session.commit()
                        logger.info(f"Session committed for VERIFIED status with AudD metadata")
                        logger.info(f"Song {song_id} automatically verified with AudD metadata populated")
                    elif audd_result.needs_review:
                        logger.info(f"Attempting to update song {song_id} to FLAGGED status with AudD metadata")
                        # Direct database update to ensure it works - update both status and AudD metadata
                        statement = (
                            update(Song)
                            .where(Song.id == song_id, Song.user_id == user_id)
                            .values(
                                status=SongStatus.FLAGGED,
                                audd_artist_name=audd_result.artist_name,
                                audd_title=audd_result.title,
                                audd_duration=audd_result.duration,
                                audd_isrc=audd_result.isrc,
                                verification_notes=f"⚠️ Flagged for review via AudD API: Found song '{audd_result.title}' by '{audd_result.artist_name}' but artist doesn't match profile. Duration: {audd_result.duration}s, ISRC: {audd_result.isrc or 'Not found'}",
                                updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                            )
                        )
                        logger.info(f"Executing SQL update statement: {statement}")
                        result = await session.exec(statement)
                        logger.info(f"SQL update result: {result}")
                        
                        # Force commit immediately
                        await session.commit()
                        logger.info(f"Session committed for FLAGGED status with AudD metadata")
                        logger.info(f"Song {song_id} flagged for review with AudD metadata populated")
                    else:
                        # Keep as pending if verification failed
                        logger.info(f"Song {song_id} verification failed, keeping as pending")
                        # Create verification notes for failed verification
                        verification_notes = f"❌ Verification failed via AudD API: Could not recognize song. Profile artist: {user.username}"
                        
                        # Update verification notes only
                        statement = (
                            update(Song)
                            .where(Song.id == song_id, Song.user_id == user_id)
                            .values(
                                verification_notes=verification_notes,
                                updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                            )
                        )
                        await session.exec(statement)
                        await session.commit()
                except Exception as update_error:
                    logger.error(f"Error updating song status: {update_error}")
                    await session.rollback()
                    raise
                
                # Note: AudD metadata is already updated in the status update above
                logger.info(f"AudD metadata already updated in status update")
                
                # Force commit the session to ensure changes are saved
                await session.commit()
                logger.info(f"Database session committed for song {song_id}")
                
                # Verify the update worked by fetching the song again
                logger.info(f"Fetching song {song_id} to verify status update...")
                updated_song = await get_song_by_id(session, song_id, user_id)
                if updated_song:
                    logger.info(f"Song status after update: {updated_song.status}")
                    logger.info(f"Song title: {updated_song.title}")
                    logger.info(f"Song updated_at: {updated_song.updated_at}")
                else:
                    logger.error(f"Could not fetch updated song {song_id}")
                
                # Also try a direct database query to double-check
                logger.info(f"Performing direct database query for song {song_id}...")
                direct_result = await session.exec(select(Song).where(Song.id == song_id))
                direct_song = direct_result.first()
                if direct_song:
                    logger.info(f"Direct query - Song status: {direct_song.status}")
                    logger.info(f"Direct query - Song title: {direct_song.title}")
                else:
                    logger.error(f"Direct query failed - song {song_id} not found")
                
                logger.info(f"Background verification completed successfully for song {song_id}")
                
            except Exception as session_error:
                logger.error(f"Error in background verification session for song {song_id}: {session_error}")
                await session.rollback()
                raise
                
    except Exception as verification_error:
        logger.error(f"Error during background verification for song {song_id}: {verification_error}")
        # Song remains in PENDING status if verification fails

async def run_verification_sync(session: AsyncSession, song_id: str, user_id: str):
    """Synchronous verification function that runs in the same session"""
    try:
        logger.info(f"Sync verification started for song {song_id}")
        
        # Get song from database
        song = await get_song_by_id(session, song_id, user_id)
        if not song:
            logger.error(f"Song {song_id} not found for sync verification")
            return
        
        logger.info(f"Sync verification - Found song: {song.title}, current status: {song.status}")
        
        # Get user info
        user_result = await session.exec(select(User).where(User.id == user_id))
        user = user_result.first()
        if not user:
            logger.error(f"User {user_id} not found for sync verification")
            return
        
        logger.info(f"Sync verification - Found user: {user.username}")
        
        # Generate S3 URL and extract nonce from encrypted file for decryption
        try:
            s3_url = generate_s3_url(song.s3_key)
            logger.info(f"Sync verification - Using S3 key: {song.s3_key}")
            logger.info(f"Sync verification - Generated S3 URL: {s3_url}")
            nonce = extract_nonce_from_encrypted_file(song.s3_key)  # Use s3_key instead of s3_url
            logger.info(f"Sync verification - Extracted nonce: {nonce[:20]}...")
        except Exception as e:
            logger.error(f"Sync verification - Failed to extract nonce: {e}")
            return
        
        # Call AudD API with decryption support
        try:
            audd_result = await audd_service.recognize_song(
                audio_url=s3_url,
                artist_name=user.artist_band_name,
                isrc=song.isrc,
                encryption_key=song.encrypted_key,
                nonce=nonce
            )
            logger.info(f"Sync verification - AudD API call completed successfully")
        except Exception as e:
            logger.error(f"Sync verification - Error calling AudD API: {e}")
            return
        
        logger.info(f"Sync verification - AudD result: verified={audd_result.verified}, needs_review={audd_result.needs_review}")
        
        # Store AudD metadata only on actual recognition
        if audd_result.verified or audd_result.needs_review:
            update_statement = (
                update(Song)
                .where(Song.id == song_id, Song.user_id == user_id)
                .values(
                    audd_artist_name=audd_result.artist_name,
                    audd_title=audd_result.title,
                    audd_duration=audd_result.duration,
                    audd_isrc=audd_result.isrc,
                    updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                )
            )
            await session.exec(update_statement)
            await session.commit()
        
        # Check for duplicate audd_ISRC after storing it
        if audd_result.isrc:
            is_duplicate_audd_isrc = await check_duplicate_audd_isrc(session, audd_result.isrc, user_id, song_id)
            if is_duplicate_audd_isrc:
                duplicate_info = await get_duplicate_audd_isrc_info(session, audd_result.isrc, user_id, song_id)
                logger.warning(f"Duplicate ISRC detected: {audd_result.isrc}")
                
                # Update song status to FLAGGED with duplicate warning
                statement = (
                    update(Song)
                    .where(Song.id == song_id, Song.user_id == user_id)
                    .values(
                        status=SongStatus.FLAGGED,
                        verification_notes=f"⚠️ Duplicate ISRC detected: This song has the same ISRC ({audd_result.isrc}) as another song in the system.",
                        updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                    )
                )
                await session.exec(statement)
                await session.commit()
                logger.info(f"Song {song_id} flagged as duplicate")
                return
        
        # Update song status and AudD metadata based on verification result
        try:
            if audd_result.verified:
                logger.info(f"Sync verification - Updating song {song_id} to VERIFIED status with AudD metadata")
                statement = (
                    update(Song)
                    .where(Song.id == song_id, Song.user_id == user_id)
                    .values(
                        status=SongStatus.VERIFIED,
                        audd_artist_name=audd_result.artist_name,
                        audd_title=audd_result.title,
                        audd_duration=audd_result.duration,
                        audd_isrc=audd_result.isrc,
                        verification_notes=f"✅ Sync verification via AudD API: Artist '{audd_result.artist_name}' matches profile. Song: '{audd_result.title}' (Duration: {audd_result.duration}s, ISRC: {audd_result.isrc or 'Not found'})",
                        updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                    )
                )
                result = await session.exec(statement)
                logger.info(f"Sync verification - Update result: {result}")
                logger.info(f"Sync verification - Song {song_id} automatically verified with AudD metadata populated")
            elif audd_result.needs_review:
                logger.info(f"Sync verification - Updating song {song_id} to FLAGGED status with AudD metadata")
                statement = (
                    update(Song)
                    .where(Song.id == song_id, Song.user_id == user_id)
                    .values(
                        status=SongStatus.FLAGGED,
                        audd_artist_name=audd_result.artist_name,
                        audd_title=audd_result.title,
                        audd_duration=audd_result.duration,
                        audd_isrc=audd_result.isrc,
                        verification_notes=f"⚠️ Sync verification via AudD API: Found song '{audd_result.title}' by '{audd_result.artist_name}' but artist doesn't match profile. Duration: {audd_result.duration}s, ISRC: {audd_result.isrc or 'Not found'}",
                        updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                    )
                )
                result = await session.exec(statement)
                logger.info(f"Sync verification - Update result: {result}")
                logger.info(f"Sync verification - Song {song_id} flagged for review with AudD metadata populated")
            else:
                logger.info(f"Sync verification - Song {song_id} verification failed, keeping as pending")
                # Create verification notes for failed verification
                verification_notes = f"❌ Sync verification failed via AudD API: Could not recognize song. Profile artist: {user.username}"
                
                # Update verification notes only
                statement = (
                    update(Song)
                    .where(Song.id == song_id, Song.user_id == user_id)
                    .values(
                        verification_notes=verification_notes,
                        updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                    )
                )
                await session.exec(statement)
                await session.commit()
        except Exception as update_error:
            logger.error(f"Sync verification - Error updating song status: {update_error}")
            raise
        
        logger.info(f"Sync verification completed successfully for song {song_id}")
        
    except Exception as verification_error:
        logger.error(f"Sync verification - Error during verification for song {song_id}: {verification_error}")
        raise

# Helper to extract nonce from encrypted file
def extract_nonce_from_encrypted_file(s3_key: str) -> str:
    """Extract nonce from encrypted file using boto3"""
    try:
        import boto3
        bucket_name = os.getenv("AWS_S3_BUCKET_NAME")
        region = os.getenv("AWS_S3_REGION", "eu-north-1")
        
        s3_client = boto3.client(
            's3',
            aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID"),
            aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY"),
            region_name=region
        )
        
        # Download first 12 bytes (nonce) from S3
        response = s3_client.get_object(Bucket=bucket_name, Key=s3_key, Range='bytes=0-11')
        nonce_bytes = response['Body'].read()
        
        if len(nonce_bytes) != 12:
            raise ValueError(f"Expected 12 bytes for nonce, got {len(nonce_bytes)}")
            
        return binascii.hexlify(nonce_bytes).decode()
        
    except Exception as e:
        logger.error(f"Error extracting nonce from S3: {e}")
        raise

@router.post("/upload", response_model=SongResponse, status_code=status.HTTP_201_CREATED)
async def upload_song(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    title: str = Form(...),
    isrc: Optional[str] = Form(None),
    commercial_release: CommercialReleaseStatus = Form(CommercialReleaseStatus.NO),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    import numpy as np
    import scipy.io as sio
    """Upload a new song file with metadata"""
    try:
        if v_id_service.is_live_recording(current_user.id):
            logger.error(f"Tried to upload song while recording is in progress")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot upload song while recording"
            )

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
        with tempfile.NamedTemporaryFile(delete=False, suffix=file_ext) as temp_audio_in_file:
            content = await file.read()
            temp_audio_in_file.write(content)
            temp_audio_in_file_path = temp_audio_in_file.name

        with tempfile.NamedTemporaryFile(delete=False, suffix="mat") as temp_embedding_file:
            temp_embedding_file_path = temp_embedding_file.name

        try:
            # Validate file (including MIME type)
            is_valid, validation_message = audio_service.validate_audio_file(temp_audio_in_file_path, len(content), file.content_type)
            if not is_valid:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=validation_message
                )
            # Validate and encrypt audio file
            processing_success, processing_result, processing_message = audio_service.process_audio_file(temp_audio_in_file_path)
            
            if not processing_success:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Audio processing failed: {processing_message}"
                )

            # Upload encrypted mp3 file and feature embedding features to S3
            upload_success, mp3_data = s3_service.upload_song(
                processing_result['encrypted_path'],
                current_user.id,
                processing_result['file_hash']
            )

            # Clean up encrypted file after upload
            if os.path.exists(processing_result['encrypted_path']):
                os.unlink(processing_result['encrypted_path'])
            
            if not upload_success:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Failed to upload mp3 file to S3 storage"
                )
            
            # Create song record with PENDING status
            song = await create_song(
                session=session,
                user_id=current_user.id,
                file_name=file.filename,
                file_size=processing_result['original_size'],
                s3_key=mp3_data.get('public_id'),  # Store S3 key instead of URL
                encrypted_key=processing_result['encryption_key'],
                title=title,
                duration=processing_result['duration'],
                isrc=isrc,
                commercial_release=commercial_release,
                status=SongStatus.PENDING
            )
            logger.info(f"Created song with S3 key: {song.s3_key}")
            logger.info(f"Expected file hash: {processing_result['file_hash']}")
            logger.info(f"File name: {file.filename}")


            # Compute embedding features for file
            embedding = np.array([])
            try:
                embedding = v_id_service.compute_features_and_add_song(current_user.id, temp_audio_in_file_path, song)
                embedding = np.array(embedding, dtype=np.float32)
                logger.info(f"embedding.shape: {embedding.shape}")
                sio.savemat(temp_embedding_file_path, {"x":embedding})
            except Exception as err:
                logger.error(f"Error computing embedding: {err}")
                s3_service.delete_file(song.s3_key) # Clean up mp3 file since this has failed
                
                # Clean up database record since embedding failed
                try:
                    await session.delete(song)
                    await session.commit()
                    logger.info(f"Deleted song {song.id} from database due to embedding failure")
                except Exception as db_err:
                    logger.error(f"Failed to delete song from database: {db_err}")

                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail=f"Computing feature embedding failed: {err}"
                )

            # Upload embedding to s3
            upload_success, embedding_data = s3_service.upload_embedding(
                temp_embedding_file_path,
                current_user.id,
                processing_result['file_hash']
            )
            
            if not upload_success:
                s3_service.delete_file(song.s3_key) # Clean up mp3 file since this has failed
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Failed to upload embedding file to S3 storage"
                )
            
            logger.info(f"Successfully uploaded embedding of shape: {embedding.shape}")
            
            # Run AudD API for ALL uploads to get song title and ISRC
            logger.info(f"Running AudD API for all uploads to extract metadata...")
            
            # Always run AudD API regardless of commercial release status
            try:
                # Get user info
                user_result = await session.exec(select(User).where(User.id == current_user.id))
                user = user_result.first()
                
                # Generate S3 URL from key for AudD service
                s3_url = generate_s3_url(song.s3_key)
                
                # Extract nonce from encrypted file for decryption
                nonce = extract_nonce_from_encrypted_file(song.s3_key)  # Use s3_key instead of s3_url
                logger.info(f"Extracted nonce: {nonce[:20]}...")
                
                # Call AudD API with decryption support
                try:
                    from app.services.audd_service import audd_service
                    logger.info("AudD service imported successfully")
                except Exception as import_error:
                    logger.error(f"Failed to import AudD service: {import_error}")
                    raise
                
                audd_result = await audd_service.recognize_song(
                    audio_url=s3_url,
                    artist_name=user.artist_band_name,
                    isrc=song.isrc,
                    encryption_key=song.encrypted_key,
                    nonce=nonce
                )
                logger.info(f"AudD API call completed: verified={audd_result.verified}, needs_review={audd_result.needs_review}")
                logger.info(f"AudD result details: artist={audd_result.artist_name}, title={audd_result.title}, isrc={audd_result.isrc}")
                
                # Store AudD metadata first
                logger.info(f"💾 Storing AudD metadata for song {song.id}:")
                logger.info(f"  - audd_artist_name: {audd_result.artist_name}")
                logger.info(f"  - audd_title: {audd_result.title}")
                logger.info(f"  - audd_duration: {audd_result.duration}")
                logger.info(f"  - audd_isrc: '{audd_result.isrc}'")
            
                # Determine commercial release status based on AudD results
                # If AudD found artist information, it's a commercial release
                is_commercial_release = bool(audd_result.artist_name and audd_result.title)
                logger.info(f"🎵 Commercial release determination: {is_commercial_release} (artist: {audd_result.artist_name}, title: {audd_result.title})")
                    
                update_statement = (
                    update(Song)
                    .where(Song.id == song.id, Song.user_id == current_user.id)
                    .values(
                        audd_artist_name=audd_result.artist_name,
                        audd_title=audd_result.title,
                        audd_duration=audd_result.duration,
                        audd_isrc=audd_result.isrc,
                        commercial_release=CommercialReleaseStatus.YES if is_commercial_release else CommercialReleaseStatus.NO,
                        updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                    )
                )
                await session.exec(update_statement)
                await session.commit()
                
                # Verify the storage worked
                verify_song = await get_song_by_id(session, song.id, current_user.id)
                if verify_song:
                    logger.info(f"✅ Verified storage - audd_isrc: '{verify_song.audd_isrc}'")
                else:
                    logger.error(f"❌ Could not verify storage for song {song.id}")
                
                # Check for duplicate audd_ISRC after storing it
                duplicate_detected = False  # Initialize outside the if block
                logger.info(f"🔍 Starting duplicate detection for song {song.id}")
                logger.info(f"🔍 TEST LOG - This should appear if debugging is working")
                if audd_result.isrc:
                    logger.info(f"🔍 Checking for duplicate audd_ISRC: {audd_result.isrc} for song {song.id}")
                    is_duplicate_audd_isrc = await check_duplicate_audd_isrc(session, audd_result.isrc, current_user.id, song.id)
                    logger.info(f"🔍 Duplicate check result: {is_duplicate_audd_isrc}")
                    
                    if is_duplicate_audd_isrc:
                        duplicate_info = await get_duplicate_audd_isrc_info(session, audd_result.isrc, current_user.id, song.id)
                        logger.warning(f"🚨 DUPLICATE DETECTED! ISRC: {audd_result.isrc}, Duplicate info: {duplicate_info}")
                        
                        # Update song status to FLAGGED with duplicate warning
                        statement = (
                            update(Song)
                            .where(Song.id == song.id, Song.user_id == current_user.id)
                            .values(
                                status=SongStatus.FLAGGED,
                                verification_notes=f"⚠️ Duplicate ISRC detected: This song has the same ISRC ({audd_result.isrc}) as another song in the system.",
                                updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                            )
                        )
                        await session.exec(statement)
                        await session.commit()
                        logger.info(f"✅ Song {song.id} flagged as duplicate")
                        duplicate_detected = True
                        logger.info(f"🔍 Set duplicate_detected = True")
                        logger.info(f"🔍 TESTING: duplicate_detected is now: {duplicate_detected}")
                        logger.info(f"🔍 TEST LOG 2 - Duplicate was detected and flag was set")
                    else:
                        logger.info(f"✅ No duplicate found for audd_ISRC: {audd_result.isrc}")
                        logger.info(f"🔍 Set duplicate_detected = False")
                else:
                    logger.info(f"ℹ️ No audd_ISRC found in AudD result, skipping duplicate check")
                    logger.info(f"🔍 Set duplicate_detected = False")
                
                logger.info(f"🔍 Final duplicate_detected value: {duplicate_detected}")
                logger.info(f"🔍 TESTING: About to check if not duplicate_detected: {not duplicate_detected}")
                
                # Update song status and AudD metadata based on verification result
                # Skip verification status update if duplicate was detected
                logger.info(f"🔍 About to check duplicate_detected flag: {duplicate_detected}")
                if not duplicate_detected:
                    logger.info(f"🔄 Proceeding with verification status update")
                    
                    # Check if AudD found any artist information
                    if audd_result.artist_name:
                        # AudD found artist information - check if names match
                        artist_match = False
                        if user.artist_band_name:
                            # Normalize and compare artist names
                            from app.services.audd_service import audd_service
                            logged_in_clean = audd_service._normalize_artist_name(user.artist_band_name)
                            audd_clean = audd_service._normalize_artist_name(audd_result.artist_name)
                            artist_match = (logged_in_clean == audd_clean or 
                                          audd_service._is_artist_match(logged_in_clean, audd_clean))
                            logger.info(f"Artist match check: '{user.artist_band_name}' vs '{audd_result.artist_name}' = {artist_match}")
                        
                        # Set status based on artist name matching
                        if artist_match:
                            logger.info(f"Updating song {song.id} to VERIFIED status - artist names match")
                            statement = (
                                update(Song)
                                .where(Song.id == song.id, Song.user_id == current_user.id)
                                .values(
                                    status=SongStatus.VERIFIED,
                                    verification_notes=f"✅ Auto-verified via AudD API: Artist '{audd_result.artist_name}' matches profile. Song: '{audd_result.title}' (Duration: {audd_result.duration}s, ISRC: {audd_result.isrc or 'Not found'})",
                                    updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                                )
                            )
                            await session.exec(statement)
                            await session.commit()
                            logger.info(f"Song {song.id} automatically verified with AudD metadata populated")
                        else:
                            logger.info(f"Updating song {song.id} to FLAGGED status - artist names don't match")
                            statement = (
                                update(Song)
                                .where(Song.id == song.id, Song.user_id == current_user.id)
                                .values(
                                    status=SongStatus.FLAGGED,
                                    verification_notes=f"⚠️ Flagged for review via AudD API: Found song '{audd_result.title}' by '{audd_result.artist_name}' but artist doesn't match profile. Manual review required.",
                                    updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                                )
                            )
                            await session.exec(statement)
                            await session.commit()
                            logger.info(f"Song {song.id} flagged for manual review")
                    else:
                        # AudD didn't find any artist information - keep as PENDING
                        logger.info(f"AudD didn't find artist information - keeping song {song.id} as PENDING")
                        statement = (
                            update(Song)
                            .where(Song.id == song.id, Song.user_id == current_user.id)
                            .values(
                                status=SongStatus.PENDING,
                                verification_notes=f"ℹ️ AudD API could not identify the song. Manual review required.",
                                updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                            )
                        )
                        await session.exec(statement)
                        await session.commit()
                        logger.info(f"Song {song.id} kept as PENDING - no artist information from AudD")
                
                # Verify the update worked
                updated_song = await get_song_by_id(session, song.id, current_user.id)
                if updated_song:
                    logger.info(f"Final song status: {updated_song.status}")
                else:
                    logger.error("Could not fetch updated song")
                    
            except Exception as e:
                logger.error(f"AudD API failed: {e}")
                import traceback
                logger.error(f"Traceback: {traceback.format_exc()}")
                # Continue with upload even if AudD fails
            
            # Ensure all changes are committed before returning
            await session.commit()
            logger.info("Final session commit completed before response")
            
            # Generate S3 URL and return song fields + nonce from processing_result
            s3_url = generate_s3_url(song.s3_key)
            response_data = song.dict()
            response_data['file_path'] = s3_url
            response_data['nonce'] = processing_result['nonce']
            return response_data
            
        finally:
            # Clean up temporary file
            if os.path.exists(temp_audio_in_file_path):
                os.unlink(temp_audio_in_file_path)
            if os.path.exists(temp_embedding_file_path):
                os.unlink(temp_embedding_file_path)
                
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error uploading song: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error during upload"
        )




@router.post("/uploadSetListAudio", status_code=status.HTTP_201_CREATED)
async def upload_set_list_audio(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    import numpy as np
    import scipy.io as sio
    """Upload a new song file with metadata"""
    try:
        if v_id_service.is_live_recording(current_user.id):
            logger.error(f"Tried to upload a new set list while recording is in progress")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot upload set list while recording"
            )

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
        
        # Save uploaded file temporarily
        with tempfile.NamedTemporaryFile(delete=False, suffix=file_ext) as temp_audio_in_file:
            content = await file.read()
            temp_audio_in_file.write(content)

        with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as temp_audio_out_file:
            temp_audio_out_file.close()

        try:
            # Validate file (including MIME type)
            is_valid, validation_message = audio_service.validate_audio_file(temp_audio_in_file.name, len(content), file.content_type, 1024**3)
            if not is_valid:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=validation_message
                )
            # Convert to standard format
            conversion_success, conversion_message = audio_service.convert_to_standard_format(
                temp_audio_in_file.name, temp_audio_out_file.name
            )
            if not conversion_success:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=conversion_message
                )
            import librosa
            sr = 16000
            x, _ = librosa.load(temp_audio_out_file.name, sr=sr)
            ret = v_id_service.append_audio(current_user.id, x)
            logger.info(f"Incorporated {x.size/sr} seconds into audio, now total length {ret/sr}")
            logger.info("Computing blocks for pre-recorded set list...")
            v_id_service.recompute_song_guess(current_user.id) ## TODO: A hack to get it to compute blocks (could make more elegant API)
            logger.info("Finished computing blocks for pre-recorded set list...")

        finally:
            # Clean up temporary files
            if os.path.exists(temp_audio_in_file.name):
                os.unlink(temp_audio_in_file.name)
            if os.path.exists(temp_audio_out_file.name):
                os.unlink(temp_audio_out_file.name)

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
                # Generate S3 URL from key
                s3_url = generate_s3_url(song.s3_key)
                nonce = extract_nonce_from_encrypted_file(song.s3_key)  # Use s3_key instead of s3_url
            except Exception:
                nonce = ""
            song_dict = song.dict()
            song_dict['file_path'] = s3_url  # Add generated URL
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

@router.get("/{song_id}/audio")
async def stream_audio(
    song_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """Stream decrypted audio file for playback"""
    try:
        # Get song from database
        song = await get_song_by_id(session, song_id, current_user.id)
        if not song:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Song not found"
            )
        
        # Generate S3 URL
        s3_url = generate_s3_url(song.s3_key)
        
        # Download and decrypt the audio file
        try:
            logger.info(f"Streaming audio for song {song_id}, S3 key: {song.s3_key}")
            
            # Download encrypted file from S3 using boto3
            bucket_name = os.getenv("AWS_S3_BUCKET_NAME")
            region = os.getenv("AWS_S3_REGION", "eu-north-1")
            
            s3_client = boto3.client(
                's3',
                aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID"),
                aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY"),
                region_name=region
            )
            
            response = s3_client.get_object(Bucket=bucket_name, Key=song.s3_key)
            encrypted_data = response['Body'].read()
            
            logger.info(f"Downloaded {len(encrypted_data)} bytes from S3")
            
            # Extract nonce (first 12 bytes)
            nonce = encrypted_data[:12]
            encrypted_audio = encrypted_data[12:]
            
            logger.info(f"Extracted nonce: {binascii.hexlify(nonce).decode()}")
            logger.info(f"Encrypted audio size: {len(encrypted_audio)} bytes")
            
            # Decrypt the audio
            from cryptography.hazmat.primitives.ciphers.aead import AESGCM
            from cryptography.hazmat.primitives import hashes
            from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
            
            # Convert hex key to bytes
            key_bytes = binascii.unhexlify(song.encrypted_key)
            logger.info(f"Using encryption key: {song.encrypted_key[:20]}...")
            
            # Create AESGCM cipher
            cipher = AESGCM(key_bytes)
            
            # Decrypt the audio
            decrypted_audio = cipher.decrypt(nonce, encrypted_audio, None)
            logger.info(f"Decrypted audio size: {len(decrypted_audio)} bytes")
            
            # Create streaming response
            audio_stream = io.BytesIO(decrypted_audio)
            audio_stream.seek(0)
            
            return StreamingResponse(
                audio_stream,
                media_type="audio/mpeg",
                headers={
                    "Content-Disposition": f"inline; filename={song.file_name}",
                    "Content-Length": str(len(decrypted_audio))
                }
            )
            
        except Exception as e:
            logger.error(f"Error streaming audio for song {song_id}: {e}")
            logger.error(f"Error type: {type(e).__name__}")
            import traceback
            logger.error(f"Traceback: {traceback.format_exc()}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to stream audio file: {str(e)}"
            )
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in stream_audio for song {song_id}: {e}")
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
        
        # Generate S3 URL and extract nonce from encrypted file
        try:
            s3_url = generate_s3_url(song.s3_key)
            nonce = extract_nonce_from_encrypted_file(s3_url)
        except Exception:
            nonce = ""
        
        # Create response with nonce and generated URL
        response_data = song.dict()
        response_data['file_path'] = s3_url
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
        
        # Check if this is a revert operation (metadata matches original values)
        # This is a simple heuristic - if the metadata matches what we expect for a revert
        is_revert_operation = (
            metadata.title == song.title and
            metadata.isrc == song.isrc and
            metadata.commercial_release == song.commercial_release
        )
        
        # Update metadata
        updated_song = await update_song_metadata(session, song_id, current_user.id, metadata)
        if not updated_song:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to update song metadata"
            )
        
        # Get updated song
        song = await get_song_by_id(session, song_id, current_user.id)
        has_audd_data = song.audd_artist_name or song.audd_title or song.audd_isrc
        
        # Check if song was flagged as duplicate (preserve FLAGGED status)
        is_duplicate_flagged = song.status == SongStatus.FLAGGED and "Duplicate ISRC detected" in (song.verification_notes or "")
        
        # If this is a revert operation, restore original status and skip AudD validation
        if is_revert_operation:
            logger.info(f"Detected revert operation for song {song_id} - restoring original status")
            # Set status back to what it was before reupload (likely VERIFIED or FLAGGED)
            # For now, we'll set it to VERIFIED since that's most common
            await update_song_status(session, song_id, current_user.id, SongStatus.VERIFIED)
            song = await get_song_by_id(session, song_id, current_user.id)
        elif is_duplicate_flagged:
            logger.info(f"Song {song_id} was flagged as duplicate - preserving FLAGGED status")
            # Don't change the status, keep it as FLAGGED
        else:
            # Handle commercial release status
            if metadata.commercial_release == CommercialReleaseStatus.NO:
                # If commercial release is NO, set status to PENDING (no verification needed)
                logger.info(f"Commercial release set to NO for song {song_id} - setting status to PENDING")
                await update_song_status(session, song_id, current_user.id, SongStatus.PENDING)
            elif metadata.commercial_release == CommercialReleaseStatus.YES and not has_audd_data:
                # Only set status to PENDING if there's no AudD data (new upload)
                # If there's AudD data, preserve the existing status from reupload
                if not has_audd_data:
                    await update_song_status(session, song_id, current_user.id, SongStatus.PENDING)
                
                # Check if commercial_release was changed to YES and trigger verification
                # Only run verification if there's no existing AudD data (to preserve reupload results)
                logger.info(f"Commercial release changed to YES for song {song_id} - triggering verification")
                try:
                    # Get user info
                    user_result = await session.exec(select(User).where(User.id == current_user.id))
                    user = user_result.first()
                    
                    # Get the song to access its S3 key
                    song = await get_song_by_id(session, song_id, current_user.id)
                    if not song:
                        logger.error(f"Could not fetch song {song_id} for verification")
                        return
                    
                    # Generate S3 URL from key for AudD service
                    s3_url = generate_s3_url(song.s3_key)
                    
                    # Extract nonce from encrypted file for decryption
                    nonce = extract_nonce_from_encrypted_file(song.s3_key)
                    logger.info(f"Extracted nonce: {nonce[:20]}...")
                    
                    # Call AudD API with decryption support
                    from app.services.audd_service import audd_service
                    audd_result = await audd_service.recognize_song(
                        audio_url=s3_url,
                        artist_name=user.artist_band_name,
                        isrc=song.isrc,
                        encryption_key=song.encrypted_key,
                        nonce=nonce
                    )
                    logger.info(f"AudD API call completed: verified={audd_result.verified}, needs_review={audd_result.needs_review}")
                    
                    # Check for duplicate audd_ISRC - ONLY for new uploads, not reuploads
                    # Skip duplicate detection for reuploads to avoid false positives
                    if audd_result.isrc:
                        # Only check for duplicates if this is NOT a revert operation (i.e., new upload)
                        if not is_revert_operation:
                            is_duplicate_audd_isrc = await check_duplicate_audd_isrc(session, audd_result.isrc, current_user.id, song.id)
                            if is_duplicate_audd_isrc:
                                logger.warning(f"Duplicate ISRC detected: {audd_result.isrc}")
                                
                                # Update song status to FLAGGED with duplicate warning
                                statement = (
                                    update(Song)
                                    .where(Song.id == song.id, Song.user_id == current_user.id)
                                    .values(
                                        status=SongStatus.FLAGGED,
                                        verification_notes=f"⚠️ Duplicate ISRC detected: This song has the same ISRC ({audd_result.isrc}) as another song in the system.",
                                        updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                                    )
                                )
                                await session.exec(statement)
                                await session.commit()
                                logger.info(f"Song {song.id} flagged as duplicate")
                                logger.info(f"🔍 METADATA: About to return from duplicate detection")
                                
                                # Get the updated song and return it
                                updated_song = await get_song_by_id(session, song.id, current_user.id)
                                if updated_song:
                                    # Generate S3 URL and extract nonce for response
                                    try:
                                        s3_url = generate_s3_url(updated_song.s3_key)
                                        nonce = extract_nonce_from_encrypted_file(updated_song.s3_key)
                                    except Exception:
                                        s3_url = ""
                                        nonce = ""
                                    
                                    # Create response with nonce and generated URL
                                    response_data = updated_song.dict()
                                    response_data['file_path'] = s3_url
                                    response_data['nonce'] = nonce
                                    return response_data
                                else:
                                    raise HTTPException(
                                        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                                        detail="Failed to fetch updated song after duplicate detection"
                                    )
                        else:
                            logger.info(f"Skipping duplicate detection for reupload song {song.id}")
                    
                    # Update song status and AudD metadata based on verification result
                    if audd_result.verified:
                        logger.info(f"Updating song {song.id} to VERIFIED status with AudD metadata")
                        statement = (
                            update(Song)
                            .where(Song.id == song.id, Song.user_id == current_user.id)
                            .values(
                                status=SongStatus.VERIFIED,
                                audd_artist_name=audd_result.artist_name,
                                audd_title=audd_result.title,
                                audd_duration=audd_result.duration,
                                audd_isrc=audd_result.isrc,
                                verification_notes=f"✅ Auto-verified via AudD API: Artist '{audd_result.artist_name}' matches profile. Song: '{audd_result.title}' (Duration: {audd_result.duration}s, ISRC: {audd_result.isrc or 'Not found'})",
                                updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                            )
                        )
                        await session.exec(statement)
                        await session.commit()
                        logger.info(f"Song {song.id} automatically verified with AudD metadata populated")
                    elif audd_result.needs_review:
                        logger.info(f"Updating song {song.id} to FLAGGED status with AudD metadata")
                        statement = (
                            update(Song)
                            .where(Song.id == song.id, Song.user_id == current_user.id)
                            .values(
                                status=SongStatus.FLAGGED,
                                audd_artist_name=audd_result.artist_name,
                                audd_title=audd_result.title,
                                audd_duration=audd_result.duration,
                                audd_isrc=audd_result.isrc,
                                verification_notes=f"⚠️ Flagged for review via AudD API: Found song '{audd_result.title}' by '{audd_result.artist_name}' but artist doesn't match profile. Duration: {audd_result.duration}s, ISRC: {audd_result.isrc or 'Not found'}",
                                updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                            )
                        )
                        await session.exec(statement)
                        await session.commit()
                        logger.info(f"Song {song.id} flagged for review with AudD metadata populated")
                    else:
                        logger.info(f"Song {song.id} verification failed, setting status to PENDING")
                        verification_notes = f"❌ Verification failed via AudD API: Could not recognize song. Profile artist: {user.username}"
                        
                        statement = (
                            update(Song)
                            .where(Song.id == song.id, Song.user_id == current_user.id)
                            .values(
                                status=SongStatus.PENDING,
                                verification_notes=verification_notes,
                                updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                            )
                        )
                        await session.exec(statement)
                        await session.commit()
                        logger.info(f"Song {song.id} status updated to PENDING after verification failure")
                    
                    logger.info(f"Verification completed for song {song_id} after metadata update")
                        
                except Exception as verification_error:
                    logger.error(f"Verification failed for song {song_id} after metadata update: {verification_error}")
                    # Don't fail the request, just log the error
            elif has_audd_data:
                logger.info(f"Song {song_id} has existing AudD data - preserving reupload verification results")
                logger.info(f"Preserved AudD data: artist={song.audd_artist_name}, title={song.audd_title}, isrc={song.audd_isrc}, status={song.status}")
            else:
                logger.info(f"Song {song_id} is non-commercial release - keeping status as PENDING")
        
        # Return updated song (refetch to get new status)
        song = await get_song_by_id(session, song_id, current_user.id)
        # Generate S3 URL and extract nonce from encrypted file
        try:
            s3_url = generate_s3_url(song.s3_key)
            nonce = extract_nonce_from_encrypted_file(s3_url)
        except Exception:
            nonce = ""
        response_data = song.dict()
        response_data['file_path'] = s3_url
        response_data['nonce'] = nonce
        return response_data
        
    except HTTPException:
        raise
    except ValidationError as e:
        logger.error(f"Validation error updating song metadata: {e}")
        logger.error(f"Validation errors: {e.errors()}")
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Validation error: {e.errors()}"
        )
    except Exception as e:
        logger.error(f"Error updating song metadata: {e}")
        logger.error(f"Error type: {type(e)}")
        logger.error(f"Error details: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Internal server error: {str(e)}"
        )

@router.put("/{song_id}/reupload", response_model=SongResponse)
async def reupload_song(
    song_id: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    import numpy as np
    import scipy.io as sio
    """Re-upload a new file for an existing song. After re-upload, require metadata update."""
    try:
        if v_id_service.is_live_recording(current_user.id):
            logger.error("Tried to re-upload song while recording is in progress")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot re-upload song while recording"
            )

        # Check if song exists
        song = await get_song_by_id(session, song_id, current_user.id)
        if not song:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Song not found"
            )
        logger.info(f"Attempting to remove old song with S3 key: {song.s3_key}")
        
        # Store original file information for potential revert
        original_file_info = {
            'file_name': song.file_name,
            'file_size': song.file_size,
            's3_key': song.s3_key,
            'encrypted_key': song.encrypted_key,
            'duration': song.duration
        }
        
        # Save uploaded file temporarily
        file_ext = os.path.splitext(file.filename)[1].lower()
        with tempfile.NamedTemporaryFile(delete=False, suffix=file_ext) as temp_audio_in_file:
            content = await file.read()
            temp_audio_in_file.write(content)
            temp_audio_in_file_path = temp_audio_in_file.name
        with tempfile.NamedTemporaryFile(delete=False, suffix="mat") as temp_embedding_file:
            temp_embedding_file_path = temp_embedding_file.name
        try:
            # Validate file (including MIME type)
            is_valid, validation_message = audio_service.validate_audio_file(temp_audio_in_file_path, len(content), file.content_type)
            if not is_valid:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=validation_message
                )
            # Process audio file
            processing_success, processing_result, processing_message = audio_service.process_audio_file(temp_audio_in_file_path)
            if not processing_success:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Audio processing failed: {processing_message}"
                )

            # Upload encrypted mp3 file and feature embedding features to S3
            upload_success, mp3_data = s3_service.upload_song(
                processing_result['encrypted_path'],
                current_user.id,
                processing_result['file_hash']
            )
            # Clean up encrypted file after upload
            if os.path.exists(processing_result['encrypted_path']):
                os.unlink(processing_result['encrypted_path'])
            if not upload_success:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Failed to upload file to S3 storage"
                )
            old_s3_key = song.s3_key
            new_s3_key = mp3_data.get('public_id')
            logger.info(f"Created replacement song with S3 key: {new_s3_key}")
            logger.info(f"Expected file hash: {processing_result['file_hash']}")
            logger.info(f"File name: {file.filename}")

            # Update file info only - don't run AudD validation yet
            song.file_name = file.filename
            song.file_size = processing_result['original_size']
            song.s3_key = new_s3_key
            song.encrypted_key = processing_result['encryption_key']
            song.duration = processing_result['duration']
            
            # Set status to PENDING and clear AudD data to force re-validation
            song.status = SongStatus.PENDING
            song.audd_artist_name = None
            song.audd_title = None
            song.audd_duration = None
            song.audd_isrc = None
            song.verification_notes = None
            
            # Update the timestamp to reflect the reupload
            song.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
            
            # Compute embedding features for file
            embedding = np.array([])
            try:
                embedding = v_id_service.compute_features_and_add_song(current_user.id, temp_audio_in_file_path, song)
                embedding = np.array(embedding, dtype=np.float32)
                sio.savemat(temp_embedding_file_path, {"x":embedding})
            except Exception as err:
                logger.error(f"Error computing replacement embedding: {err}")
                s3_service.delete_file(new_s3_key) # Clean up mp3 file since this has failed
                
                # Revert song changes since embedding failed
                try:
                    # Restore original values
                    song.s3_key = original_file_info['s3_key']
                    song.encrypted_key = original_file_info['encrypted_key']
                    song.file_size = original_file_info['file_size']
                    song.duration = original_file_info['duration']
                    song.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
                    await session.commit()
                    logger.info(f"Reverted song {song.id} changes due to embedding failure")
                except Exception as db_err:
                    logger.error(f"Failed to revert song changes: {db_err}")

                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail=f"Computing feature embedding failed: {err}"
                )

            # Upload embedding to s3
            upload_success, embedding_data = s3_service.upload_embedding(
                temp_embedding_file_path,
                current_user.id,
                processing_result['file_hash']
            )
            
            if not upload_success:
                s3_service.delete_file(new_s3_key) # Clean up mp3 file since this has failed
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Failed to upload embedding file to S3 storage"
                )


            # Delete the old song and embedding from s3
            if song.s3_key:
                logger.info(f"After re-upload, deleting old file from S3: {old_s3_key}")
                s3_service.delete_file(old_s3_key)
                s3_service.delete_file(old_s3_key[0:-3] + "mat")
                # Delete old feature embedding
                v_id_service.delete_song(current_user.id, old_s3_key)

            await session.commit()
            
            # Generate S3 URL and return song fields + nonce, but require metadata update on frontend
            s3_url = generate_s3_url(song.s3_key)
            response_data = song.dict()
            response_data['file_path'] = s3_url
            response_data['nonce'] = processing_result['nonce']
            response_data['require_metadata_update'] = True
            response_data['original_file_info'] = original_file_info  # Include original file info for revert
            return response_data
        finally:
            if os.path.exists(temp_audio_in_file_path):
                os.unlink(temp_audio_in_file_path)
            if os.path.exists(temp_embedding_file_path):
                os.unlink(temp_embedding_file_path)
    except HTTPException:
        raise
    except Exception as e:
        exc_type, exc_obj, exc_tb = sys.exc_info()
        fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
        logger.error(f"Error re-uploading song: {e}, {exc_type}, {fname}:{exc_tb.tb_lineno}")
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
        # Cache user_id to avoid lazy loading issues in error handlers
        user_id = current_user.id
        
        if v_id_service.is_live_recording(user_id):
            logger.error("Tried to delete song while recording is in progress")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot delete song while recording"
            )


        logger.info(f"Attempting to delete song {song_id} for user {user_id}")
        song = await get_song_by_id(session, song_id, user_id)
        if not song:
            logger.warning(f"Song {song_id} not found for user {user_id}")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Song not found"
            )
        else:
            v_id_service.delete_song(user_id, song.s3_key)

        if song.s3_key:
            mp3_key = song.s3_key
            logger.info(f"Deleting file from S3: {mp3_key}")
            s3_service.delete_file(mp3_key)
            embedding_key = mp3_key[0:-3] + "mat"
            logger.info(f"Deleting file from S3: {embedding_key}")
            s3_service.delete_file(embedding_key)

        success = await delete_song(session, song_id, user_id)
        if not success:
            logger.error(f"Failed to delete song {song_id} from DB for user {user_id}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to delete song"
            )
        logger.info(f"Successfully deleted song {song_id} for user {user_id}")
        return {"message": "Song deleted", "song_id": song_id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting song: {e}")
        logger.error(f"Error type: {type(e).__name__}")
        import traceback
        logger.error(f"Traceback: {traceback.format_exc()}")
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
        
        # Generate S3 URL and extract nonce from encrypted file for decryption
        try:
            s3_url = generate_s3_url(song.s3_key)
            nonce = extract_nonce_from_encrypted_file(song.s3_key)  # Use s3_key directly
            logger.info(f"Extracted nonce: {nonce}")
        except Exception as e:
            logger.error(f"Failed to extract nonce: {e}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to extract nonce from encrypted file"
            )
        
        # Use the S3 URL and decryption details for AudD API
        audio_url = s3_url
        encryption_key = song.encrypted_key
        logger.info(f"Using audio URL for AudD: {audio_url}")
        logger.info(f"Using encryption key: {encryption_key[:8]}...{encryption_key[-4:]}")
        
        # Call AudD API with decryption support
        # Compare against username instead of artist_band_name
        try:
            audd_result = await audd_service.recognize_song(
                audio_url=s3_url,  # Pass S3 URL
                artist_name=user.artist_band_name,  # Use username for comparison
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
        
        # Update song with verification results and AudD metadata in one operation
        if audd_result.verified:
            # Update both status and AudD metadata
            statement = (
                update(Song)
                .where(Song.id == song_id, Song.user_id == user.id)
                .values(
                    status=SongStatus.VERIFIED,
                    audd_artist_name=audd_result.artist_name,
                    audd_title=audd_result.title,
                    audd_duration=audd_result.duration,
                    audd_isrc=audd_result.isrc,
                    verification_notes=f"✅ Auto-verified via AudD API: Artist '{audd_result.artist_name}' matches profile. Song: '{audd_result.title}' (Duration: {audd_result.duration}s, ISRC: {audd_result.isrc or 'Not found'})",
                    updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                )
            )
            await session.exec(statement)
            await session.commit()
            logger.info(f"Song {song_id} verified with AudD metadata populated")
        elif audd_result.needs_review:
            # Update both status and AudD metadata
            statement = (
                update(Song)
                .where(Song.id == song_id, Song.user_id == user.id)
                .values(
                    status=SongStatus.FLAGGED,
                    audd_artist_name=audd_result.artist_name,
                    audd_title=audd_result.title,
                    audd_duration=audd_result.duration,
                    audd_isrc=audd_result.isrc,
                    verification_notes=f"⚠️ Flagged for review via AudD API: Found song '{audd_result.title}' by '{audd_result.artist_name}' but artist doesn't match profile. Duration: {audd_result.duration}s, ISRC: {audd_result.isrc or 'Not found'}",
                    updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                )
            )
            await session.exec(statement)
            await session.commit()
            logger.info(f"Song {song_id} flagged for review with AudD metadata populated")
        else:
            # Keep as pending if verification failed
            await update_song_verification(
                session, 
                song_id, 
                audd_result.verified, 
                audd_result.needs_review,
                verification_notes=f"❌ Verification failed via AudD API: Could not recognize song. Profile artist: {user.username}"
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

@router.post("/{song_id}/revert", response_model=SongResponse)
async def revert_song_after_reupload(
    song_id: str,
    original_data: dict,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """Revert a song back to its original state after reupload cancellation"""
    try:
        # Check if song exists
        song = await get_song_by_id(session, song_id, current_user.id)
        if not song:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Song not found"
            )
        
        # Convert string values to proper enum types
        commercial_release = original_data.get('commercial_release')
        if isinstance(commercial_release, str):
            if commercial_release.lower() == 'yes':
                commercial_release = CommercialReleaseStatus.YES
            elif commercial_release.lower() == 'no':
                commercial_release = CommercialReleaseStatus.NO
            else:
                commercial_release = CommercialReleaseStatus.NO  # Default fallback
        
        status = original_data.get('status')
        if isinstance(status, str):
            if status.lower() == 'verified':
                status = SongStatus.VERIFIED
            elif status.lower() == 'flagged':
                status = SongStatus.FLAGGED
            elif status.lower() == 'pending':
                status = SongStatus.PENDING
            else:
                status = SongStatus.VERIFIED  # Default fallback
        
        # Update song with original metadata and AudD data
        statement = (
            update(Song)
            .where(Song.id == song.id, Song.user_id == current_user.id)
            .values(
                title=original_data.get('title', song.title),
                isrc=original_data.get('isrc'),
                commercial_release=commercial_release,
                audd_artist_name=original_data.get('audd_artist_name'),
                audd_title=original_data.get('audd_title'),
                audd_duration=original_data.get('audd_duration'),
                audd_isrc=original_data.get('audd_isrc'),
                verification_notes=original_data.get('verification_notes'),
                status=status,
                # Restore original file information
                file_name=original_data.get('file_name', song.file_name),
                file_size=original_data.get('file_size', song.file_size),
                s3_key=original_data.get('s3_key', song.s3_key),
                encrypted_key=original_data.get('encrypted_key', song.encrypted_key),
                duration=original_data.get('duration', song.duration),
                updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
            )
        )
        await session.exec(statement)
        await session.commit()
        
        logger.info(f"Successfully reverted song {song_id} to original state")
        
        # Return updated song
        song = await get_song_by_id(session, song_id, current_user.id)
        try:
            s3_url = generate_s3_url(song.s3_key)
            nonce = extract_nonce_from_encrypted_file(s3_url)
        except Exception:
            nonce = ""
        response_data = song.dict()
        response_data['file_path'] = s3_url
        response_data['nonce'] = nonce
        return response_data
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error reverting song: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error during revert"
        )


@router.post("/enableLiveRecording")
async def end_live_recording(
    current_user: User = Depends(get_current_user),
):
    try:
        v_id_service.set_live_recording(current_user.id, True)
    except Exception as e:
        logger.error(f"Error getting songs: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error"
        )
    
@router.post("/disableLiveRecording")
async def end_live_recording(
    current_user: User = Depends(get_current_user),
):
    try:
        v_id_service.set_live_recording(current_user.id, False)
    except Exception as e:
        logger.error(f"Error getting songs: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error"
        )


@router.post("/setupFeatureDatabase")
async def setup_feature_database(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    import scipy.io as sio
    id = current_user.id
    logger.info(f"Setting up feature database for user {id}")
    """Get user's songs with pagination and filtering"""
    try:
        ## Step 1: Get songs from sql database
        songs, total_count = await get_songs_by_user(
            session=session,
            user_id=current_user.id,
            page=0
        )
        logger.info(f"Found {total_count} songs for user with id {id}")
        
        ## Step 2: Download embedding features for songs that haven't been
        ## loaded into the version ID service yet
        any_new_songs = False
        s3_client = None
        for song in songs:
            hash = song.s3_key[0:-4]
            if v_id_service.has_song(id, song.s3_key):
                logger.info(f"Already have embedding for song with hash {hash}")
            else:
                any_new_songs = True
                embedding_key = f"{hash}.mat"
                logger.info(f"Downloading embedding for song with key {embedding_key}")

                # Download embedding file from S3 using boto3
                if not s3_client:
                    bucket_name = os.getenv("AWS_S3_BUCKET_NAME")
                    region = os.getenv("AWS_S3_REGION", "eu-north-1")
                    s3_client = boto3.client(
                        's3',
                        aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID"),
                        aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY"),
                        region_name=region
                    )
                response = s3_client.get_object(Bucket=bucket_name, Key=embedding_key)
                bytes = response['Body'].read()
                logger.info(f"Downloaded {len(bytes)} bytes from S3")

                # Extract embedding features numpy array from bytes
                filename = ""
                with tempfile.NamedTemporaryFile(delete=False, suffix="mat") as temp_embedding_file:
                    temp_embedding_file.write(bytes)
                    filename = temp_embedding_file.name
                embedding = sio.loadmat(temp_embedding_file.name)["x"]
                v_id_service.add_song_with_precomputed_features(id, song, embedding, reindex=False)
                if os.path.exists(filename):
                    os.unlink(filename)

        
        # Update nearest neighbors index
        if any_new_songs:
            v_id_service.reindex(id)

            
        
    except Exception as e:
        logger.error(f"Error getting songs: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error"
        )


@router.post("/resetRecordedAudio")
async def reset_recorded_audio(
    current_user: User = Depends(get_current_user)
):
    id = current_user.id
    logger.info(f"Starting live recording for user {id}")
    """Get user's songs with pagination and filtering"""
    try:
        ## Step 1: Reset streaming audio for this user
        v_id_service.reset_audio(id)
        
    except Exception as e:
        logger.error(f"Error getting songs: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error"
        )


@router.post("/postChunk")
async def post_chunk(
    chunk: Mp3Chunk,
    current_user: User = Depends(get_current_user)
):
    from base64 import b64decode
    import time
    try:
        mp3bytes = b64decode(chunk.mp3)
        id = current_user.id
        with tempfile.NamedTemporaryFile(delete=True, suffix="mp3") as temp_audio_in_file:
            import librosa
            temp_audio_in_file.write(mp3bytes)
            x, _ = librosa.load(temp_audio_in_file.name, sr=v_id_service.sr)
            x = x[0:chunk.n_samples]
            total_len = v_id_service.append_audio(id, x) // v_id_service.sr
            logger.info(f"Incorporated {x.size} new samples into a live recording of total length {total_len} seconds for user {id}")

            response_data = {}
            tic = time.time()
            song, confidence = v_id_service.recompute_song_guess(id)
            if song:
                if confidence > v_id_service.confidence_min:
                    response_data = dict(
                        detected_song = True,
                        matched_song_title=song.audd_title or song.title or "Unknown Title",
                        processing_time = time.time()-tic,
                        matched_song_artist=song.audd_artist_name or "",
                        confidence_score=confidence
                    )
                logger.info(f"Song detected: {song}, confidence {confidence:.2f}")
            return response_data
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to incorporate the most recent audio chunk for {current_user.id}"
        )

@router.post("/getDetectedSongs")
async def get_detected_songs(
    current_user: User = Depends(get_current_user)
):
    try:
        songs = v_id_service.get_detected_songs(current_user.id)
        return songs
        
    except Exception as e:
        logger.error(f"Error getting songs: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error"
        )

    