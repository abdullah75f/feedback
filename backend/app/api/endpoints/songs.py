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
    UploadProgressResponse, AudDMetadataResponse
)
from app.crud.song import (
    create_song, get_songs_by_user, get_song_by_id, update_song_metadata,
    update_song_status, update_audd_metadata, delete_song, check_duplicate_isrc,
    check_duplicate_audd_isrc, get_duplicate_audd_isrc_info, get_user_upload_stats, update_song_verification
)
from app.services.audio_service import audio_service
from app.services.audd_service import audd_service
from app.services.s3_service import s3_service
import tempfile
import os
import logging
from typing import Optional, List
import json
import binascii
import requests
from datetime import datetime, timezone
import os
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
                        artist_name=user.username,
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
                        return
                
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
                artist_name=user.username,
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
            
            # Upload to S3
            upload_success, cloud_url, cloud_data = s3_service.upload_file(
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
                    detail="Failed to upload file to S3 storage"
                )
            
            # Use S3 URL as file path
            cloud_path = cloud_url
            
            # Create song record with PENDING status
            song = await create_song(
                session=session,
                user_id=current_user.id,
                file_name=file.filename,
                file_size=processing_result['original_size'],
                s3_key=cloud_data.get('public_id'),  # Store S3 key instead of URL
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
            
            # Run verification only if commercial_release is YES
            logger.info(f"Commercial release value: {commercial_release}")
            logger.info(f"Commercial release type: {type(commercial_release)}")
            logger.info(f"CommercialReleaseStatus.YES value: {CommercialReleaseStatus.YES}")
            logger.info(f"CommercialReleaseStatus.YES type: {type(CommercialReleaseStatus.YES)}")
            logger.info(f"Are they equal? {commercial_release == CommercialReleaseStatus.YES}")
            logger.info(f"String comparison: {str(commercial_release) == 'yes'}")
            
            if commercial_release == CommercialReleaseStatus.YES:
                logger.info("Commercial release is YES - running verification...")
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
                        artist_name=user.username,
                        isrc=song.isrc,
                        encryption_key=song.encrypted_key,
                        nonce=nonce
                    )
                    logger.info(f"AudD API call completed: verified={audd_result.verified}, needs_review={audd_result.needs_review}")
                    
                    # Store AudD metadata first
                    update_statement = (
                        update(Song)
                        .where(Song.id == song.id, Song.user_id == current_user.id)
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
                        is_duplicate_audd_isrc = await check_duplicate_audd_isrc(session, audd_result.isrc, current_user.id, song.id)
                        if is_duplicate_audd_isrc:
                            duplicate_info = await get_duplicate_audd_isrc_info(session, audd_result.isrc, current_user.id, song.id)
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
                            # Continue with response generation
                    
                    # Update song status and AudD metadata based on verification result
                    if audd_result.verified:
                        logger.info(f"Updating song {song.id} to VERIFIED status with AudD metadata")
                        # Update both status and AudD metadata in one operation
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
                        # Update both status and AudD metadata in one operation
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
                        logger.info(f"Song {song.id} verification failed, keeping as pending")
                        # Create verification notes for failed verification
                        verification_notes = f"❌ Verification failed via AudD API: Could not recognize song. Profile artist: {user.username}"
                        
                        # Update verification notes only
                        statement = (
                            update(Song)
                            .where(Song.id == song.id, Song.user_id == current_user.id)
                            .values(
                                verification_notes=verification_notes,
                                updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                            )
                        )
                        await session.exec(statement)
                        await session.commit()
                    
                    # Verify the update worked
                    updated_song = await get_song_by_id(session, song.id, current_user.id)
                    if updated_song:
                        logger.info(f"Final song status: {updated_song.status}")
                    else:
                        logger.error("Could not fetch updated song")
                        
                except Exception as e:
                    logger.error(f"Verification failed: {e}")
                    import traceback
                    logger.error(f"Traceback: {traceback.format_exc()}")
            else:
                logger.info(f"Commercial release is {commercial_release} - skipping verification, keeping status as PENDING")
            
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
        # Debug: Log what we received
        logger.info(f"Received metadata update request for song {song_id}")
        logger.info(f"Metadata received: {metadata}")
        logger.info(f"Metadata type: {type(metadata)}")
        logger.info(f"Metadata dict: {metadata.dict()}")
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
        
        # Update metadata
        updated_song = await update_song_metadata(session, song_id, current_user.id, metadata)
        if not updated_song:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to update song metadata"
            )
        
        # Check if this song has AudD data (indicating it was reuploaded)
        song = await get_song_by_id(session, song_id, current_user.id)
        has_audd_data = song.audd_artist_name or song.audd_title or song.audd_isrc
        
        # Only set status to PENDING if there's no AudD data (new upload)
        # If there's AudD data, preserve the existing status from reupload
        if not has_audd_data:
            await update_song_status(session, song_id, current_user.id, SongStatus.PENDING)
        
        # Check if commercial_release was changed to YES and trigger verification
        # Only run verification if there's no existing AudD data (to preserve reupload results)
        if metadata.commercial_release == CommercialReleaseStatus.YES and not has_audd_data:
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
                    artist_name=user.username,
                    isrc=song.isrc,
                    encryption_key=song.encrypted_key,
                    nonce=nonce
                )
                logger.info(f"AudD API call completed: verified={audd_result.verified}, needs_review={audd_result.needs_review}")
                
                # Check for duplicate audd_ISRC
                if audd_result.isrc:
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
                    logger.info(f"Song {song.id} verification failed, keeping as pending")
                    verification_notes = f"❌ Verification failed via AudD API: Could not recognize song. Profile artist: {user.username}"
                    
                    statement = (
                        update(Song)
                        .where(Song.id == song.id, Song.user_id == current_user.id)
                        .values(
                            verification_notes=verification_notes,
                            updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                        )
                    )
                    await session.exec(statement)
                    await session.commit()
                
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
            # Upload to S3
            upload_success, cloud_url, cloud_data = s3_service.upload_file(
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
                    detail="Failed to upload file to S3 storage"
                )
            # Use S3 URL as file path
            cloud_path = cloud_url
            # Update song record with new file info, set status to PENDING, but keep existing metadata
            await update_song_status(session, song_id, current_user.id, SongStatus.PENDING)
            # Update file info
            song.file_name = file.filename
            song.file_size = processing_result['original_size']
            song.s3_key = cloud_data.get('public_id')
            song.encrypted_key = processing_result['encryption_key']
            song.duration = processing_result['duration']
            
            # Run AudD validation if this is a commercial release
            if song.commercial_release == CommercialReleaseStatus.YES:
                logger.info("Commercial release is YES - running verification for reupload...")
                try:
                    # Get user info
                    user_result = await session.exec(select(User).where(User.id == current_user.id))
                    user = user_result.first()
                    
                    # Generate S3 URL from key for AudD service
                    s3_url = generate_s3_url(song.s3_key)
                    
                    # Extract nonce from encrypted file for decryption
                    nonce = extract_nonce_from_encrypted_file(song.s3_key)
                    logger.info(f"Extracted nonce: {nonce[:20]}...")
                    
                    # Call AudD API with decryption support
                    from app.services.audd_service import audd_service
                    audd_result = await audd_service.recognize_song(
                        audio_url=s3_url,
                        artist_name=user.username,
                        isrc=song.isrc,
                        encryption_key=song.encrypted_key,
                        nonce=nonce
                    )
                    logger.info(f"AudD API call completed: verified={audd_result.verified}, needs_review={audd_result.needs_review}")
                    
                    # Check for duplicate audd_ISRC after storing it
                    if audd_result.isrc:
                        is_duplicate_audd_isrc = await check_duplicate_audd_isrc(session, audd_result.isrc, current_user.id, song.id)
                        if is_duplicate_audd_isrc:
                            duplicate_info = await get_duplicate_audd_isrc_info(session, audd_result.isrc, current_user.id, song.id)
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
                    
                    # Update song status and AudD metadata based on verification result
                    if audd_result.verified:
                        logger.info(f"Updating song {song.id} to VERIFIED status with AudD metadata")
                        # Update both status and AudD metadata in one operation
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
                        # Update both status and AudD metadata in one operation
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
                        logger.info(f"Song {song.id} verification failed, keeping as pending")
                        # Create verification notes for failed verification
                        verification_notes = f"❌ Verification failed via AudD API: Could not recognize song. Profile artist: {user.username}"
                        
                        # Update verification notes only
                        statement = (
                            update(Song)
                            .where(Song.id == song.id, Song.user_id == current_user.id)
                            .values(
                                verification_notes=verification_notes,
                                updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                            )
                        )
                        await session.exec(statement)
                        await session.commit()
                        
                except Exception as audd_error:
                    logger.error(f"AudD validation failed for reupload: {audd_error}")
                    verification_notes = f"❌ AudD validation failed: {str(audd_error)}"
                    
                    # Update verification notes only
                    statement = (
                        update(Song)
                        .where(Song.id == song.id, Song.user_id == current_user.id)
                        .values(
                            verification_notes=verification_notes,
                            updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                        )
                    )
                    await session.exec(statement)
                    await session.commit()
            else:
                # For non-commercial releases, keep status as PENDING
                song.status = SongStatus.PENDING
                song.verification_notes = None
            
            # Update the timestamp to reflect the reupload
            song.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
            
            await session.commit()
            # Generate S3 URL and return song fields + nonce, but require metadata update on frontend
            s3_url = generate_s3_url(song.s3_key)
            response_data = song.dict()
            response_data['file_path'] = s3_url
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
        if song.s3_key:
            logger.info(f"Deleting file from S3: {song.s3_key}")
            s3_service.delete_file(song.s3_key)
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



@router.post("/test-verification/{song_id}")
async def test_verification(
    song_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """Test endpoint to manually trigger verification for debugging"""
    try:
        logger.info(f"Manual verification test for song {song_id}")
        
        # Get song from database
        song = await get_song_by_id(session, song_id, current_user.id)
        if not song:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Song not found"
            )
        
        logger.info(f"Found song: {song.title}, status: {song.status}")
        
        # Generate S3 URL and extract nonce from encrypted file for decryption
        try:
            s3_url = generate_s3_url(song.s3_key)
            nonce = extract_nonce_from_encrypted_file(s3_url)
            logger.info(f"Extracted nonce: {nonce}")
        except Exception as e:
            logger.error(f"Failed to extract nonce: {e}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to extract nonce: {str(e)}"
            )
        
        # Call AudD API for verification
        try:
            audd_result = await audd_service.recognize_song(
                audio_url=s3_url,
                artist_name=current_user.username,
                isrc=song.isrc,
                encryption_key=song.encrypted_key,
                nonce=nonce
            )
            logger.info(f"AudD API call completed: {audd_result}")
        except Exception as e:
            logger.error(f"Error calling AudD API: {e}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Error calling AudD API: {str(e)}"
            )
        
        # Update song with verification results and AudD metadata in one operation
        if audd_result.verified:
            # Update both status and AudD metadata
            statement = (
                update(Song)
                .where(Song.id == song_id, Song.user_id == current_user.id)
                .values(
                    status=SongStatus.VERIFIED,
                    audd_artist_name=audd_result.artist_name,
                    audd_title=audd_result.title,
                    audd_duration=audd_result.duration,
                    audd_isrc=audd_result.isrc,
                    verification_notes=f"✅ Manual test verification via AudD API: Artist '{audd_result.artist_name}' matches profile. Song: '{audd_result.title}' (Duration: {audd_result.duration}s, ISRC: {audd_result.isrc or 'Not found'})",
                    updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                )
            )
            await session.exec(statement)
            await session.commit()
            logger.info(f"Song {song_id} manually verified with AudD metadata populated")
        elif audd_result.needs_review:
            # Update both status and AudD metadata
            statement = (
                update(Song)
                .where(Song.id == song_id, Song.user_id == current_user.id)
                .values(
                    status=SongStatus.FLAGGED,
                    audd_artist_name=audd_result.artist_name,
                    audd_title=audd_result.title,
                    audd_duration=audd_result.duration,
                    audd_isrc=audd_result.isrc,
                    verification_notes=f"⚠️ Manual test verification via AudD API: Found song '{audd_result.title}' by '{audd_result.artist_name}' but artist doesn't match profile. Duration: {audd_result.duration}s, ISRC: {audd_result.isrc or 'Not found'}",
                    updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
                )
            )
            await session.exec(statement)
            await session.commit()
            logger.info(f"Song {song_id} manually flagged for review with AudD metadata populated")
        else:
            # Keep as pending if verification failed
            await update_song_verification(
                session, 
                song_id, 
                audd_result.verified, 
                audd_result.needs_review,
                verification_notes=f"❌ Manual test verification failed via AudD API: Could not recognize song. Profile artist: {current_user.username}"
            )
            logger.info(f"Song {song_id} manual verification failed, keeping as pending")
        
        return {
            "message": "Verification test completed",
            "song_id": song_id,
            "audd_result": audd_result.dict(),
            "new_status": "VERIFIED" if audd_result.verified else "FLAGGED" if audd_result.needs_review else "PENDING"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in test verification for song {song_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Test verification failed: {str(e)}"
        )







 