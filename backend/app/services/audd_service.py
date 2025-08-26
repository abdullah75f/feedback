import os
import logging
import aiohttp
import asyncio
import tempfile
import binascii
import requests
import boto3
import re
from typing import Optional, Dict, Any
from app.schemas.song import AudDMetadataResponse
from app.core.config import settings
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

logger = logging.getLogger(__name__)

class AudDService:
    def __init__(self):
        self.api_key = settings.AUDD_API_KEY
        self.base_url = "https://api.audd.io/"
        
        # Initialize S3 client for direct file access
        self.s3_client = boto3.client(
            's3',
            aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID"),
            aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY"),
            region_name=os.getenv("AWS_S3_REGION", "us-east-1")
        )
        
        # Log API key status (masked for security)
        if self.api_key:
            masked_key = self.api_key[:8] + "..." + self.api_key[-4:] if len(self.api_key) > 12 else "***"
            logger.info(f"AudD API key loaded: {masked_key}")
        else:
            logger.warning("AudD API key not found in environment variables - verification will be disabled")
    
    def _decrypt_audio_file(self, audio_url: str, encryption_key: str, nonce: str) -> Optional[str]:
        """
        Download and decrypt an encrypted audio file from S3
        
        Args:
            audio_url: S3 URL or S3 key of the encrypted file
            encryption_key: Hex string of the AES key
            nonce: Hex string of the nonce
            
        Returns:
            Path to temporary decrypted file, or None if decryption fails
        """
        try:
            logger.info(f"Downloading encrypted file from S3: {audio_url}")
            
            bucket_name = os.getenv("AWS_S3_BUCKET_NAME")
            if not bucket_name:
                logger.error("AWS_S3_BUCKET_NAME environment variable is required")
                return None
            
            # Determine if audio_url is a full URL or just an S3 key
            if audio_url.startswith('http'):
                # Extract S3 key from URL
                region = os.getenv("AWS_S3_REGION", "us-east-1")
                s3_domain = f"{bucket_name}.s3.{region}.amazonaws.com"
                if s3_domain in audio_url:
                    s3_key = audio_url.split(f"{s3_domain}/")[1]
                else:
                    logger.error(f"Invalid S3 URL format. Expected domain: {s3_domain}")
                    return None
            else:
                # audio_url is already an S3 key
                s3_key = audio_url
            
            # Download the encrypted file directly from S3
            try:
                response = self.s3_client.get_object(Bucket=bucket_name, Key=s3_key)
                encrypted_data = response['Body'].read()
                logger.info(f"Downloaded {len(encrypted_data)} bytes of encrypted data from S3")
            except Exception as s3_error:
                logger.error(f"Failed to download from S3: {s3_error}")
                return None
            
            # Convert hex strings back to bytes
            key_bytes = binascii.unhexlify(encryption_key)
            nonce_bytes = binascii.unhexlify(nonce)
            
            # Extract nonce and ciphertext from the encrypted blob
            # Format: nonce (12 bytes) + ciphertext
            if len(encrypted_data) < 12:
                logger.error("Encrypted data too short")
                return None
                
            file_nonce = encrypted_data[:12]
            ciphertext = encrypted_data[12:]
            
            # Verify nonce matches
            if file_nonce != nonce_bytes:
                logger.error("Nonce mismatch")
                return None
            
            # Decrypt the data
            aesgcm = AESGCM(key_bytes)
            decrypted_data = aesgcm.decrypt(file_nonce, ciphertext, None)
            
            # Save to temporary file
            temp_file = tempfile.NamedTemporaryFile(suffix='.mp3', delete=False)
            temp_file.write(decrypted_data)
            temp_file.close()
            
            logger.info(f"Decrypted audio saved to: {temp_file.name}")
            return temp_file.name
            
        except Exception as e:
            logger.error(f"Error decrypting audio file: {e}")
            return None
        
    async def recognize_song(self, audio_url: str = None, audio_file_path: str = None, artist_name: str = None, isrc: str = None, encryption_key: str = None, nonce: str = None) -> AudDMetadataResponse:
        """
        Recognize song using AudD API for commercial release verification
        
        Args:
            audio_url: URL of the audio file (preferred method)
            audio_file_path: Path to local audio file (alternative method)
            artist_name: Artist name from the logged-in user's profile
            isrc: ISRC code if available
            encryption_key: Hex string of the AES key
            nonce: Hex string of the nonce
            
        Returns:
            AudDMetadataResponse with verification status and metadata
        """
        try:
            logger.info(f"Starting AudD API call...")
            
            # Check if API key is available
            if not self.api_key:
                logger.warning("AudD API key not configured - using mock verification for testing")
                # For testing purposes, return a mock verification result
                return AudDMetadataResponse(
                    verified=True,
                    needs_review=False,
                    artist_name=artist_name or "Test Artist",
                    title="Test Song",
                    duration=180.0,
                    isrc=isrc or "TEST12345678",
                    confidence=0.95,
                    verification_notes="Mock verification (no API key configured)"
                )
            
            # If we have encryption details, decrypt the file first
            decrypted_file_path = None
            if audio_url and encryption_key and nonce:
                logger.info("Decrypting encrypted audio file for AudD processing")
                decrypted_file_path = self._decrypt_audio_file(audio_url, encryption_key, nonce)
                if not decrypted_file_path:
                    logger.error("Failed to decrypt audio file")
                    return self._get_fallback_response(artist_name, isrc)
                logger.info(f"Successfully decrypted audio file: {decrypted_file_path}")
            
            async with aiohttp.ClientSession() as session:
                data = aiohttp.FormData()
                data.add_field('api_token', self.api_key)
                data.add_field('return', 'apple_music,spotify,musicbrainz')
                
                # Use decrypted file if available, otherwise use original method
                if decrypted_file_path:
                    # Read the file content first, then add to form data
                    with open(decrypted_file_path, 'rb') as audio_file:
                        file_content = audio_file.read()
                    data.add_field('file', file_content, filename='audio.mp3')
                    logger.info(f"Calling AudD API with decrypted file: {decrypted_file_path}")
                elif audio_url:
                    data.add_field('url', audio_url)
                    logger.info(f"Calling AudD API with URL: {audio_url}")
                elif audio_file_path:
                    # Fallback to file upload method
                    with open(audio_file_path, 'rb') as audio_file:
                        data.add_field('file', audio_file, filename='audio.mp3')
                    logger.info(f"Calling AudD API with file: {audio_file_path}")
                else:
                    logger.error("No audio source provided (URL or file path)")
                    return self._get_fallback_response(artist_name, isrc)
                
                logger.info(f"Making POST request to {self.base_url}recognize")
                
                try:
                    async with session.post(f"{self.base_url}recognize", data=data) as response:
                        logger.info(f"AudD API response status: {response.status}")
                        
                        if response.status == 200:
                            result = await response.json()
                            logger.info(f"AudD API response: {result}")
                            
                            # Check for AudD API errors
                            if result.get('status') == 'error':
                                error_code = result.get('error', {}).get('code')
                                error_message = result.get('error', {}).get('message', 'Unknown error')
                                
                                logger.error(f"AudD API error {error_code}: {error_message}")
                                
                                # Handle specific error codes
                                if error_code == 900:
                                    logger.error("Invalid API token")
                                elif error_code == 700:
                                    logger.error("No file sent for recognition")
                                elif error_code == 500:
                                    logger.error("Invalid audio file")
                                elif error_code == 400:
                                    logger.error("Audio file too large (max 10MB or 25 seconds)")
                                elif error_code == 300:
                                    logger.error("Fingerprinting error - audio file may be too small")
                                
                                return self._get_fallback_response(artist_name, isrc)
                            
                            return self._parse_audd_response(result, artist_name, isrc)
                        else:
                            response_text = await response.text()
                            logger.error(f"AudD API HTTP error: {response.status}, Response: {response_text}")
                            return self._get_fallback_response(artist_name, isrc)
                except Exception as e:
                    logger.error(f"Exception during AudD API call: {e}")
                    return self._get_fallback_response(artist_name, isrc)
                finally:
                    # Clean up temporary decrypted file
                    if decrypted_file_path and os.path.exists(decrypted_file_path):
                        try:
                            os.unlink(decrypted_file_path)
                            logger.info(f"Cleaned up temporary file: {decrypted_file_path}")
                        except Exception as e:
                            logger.warning(f"Failed to clean up temporary file {decrypted_file_path}: {e}")
            
        except Exception as e:
            logger.error(f"Error calling AudD API: {e}")
            return self._get_fallback_response(artist_name, isrc)
        
        # Ensure we always return a valid response
        logger.warning("AudD API call completed but no response was returned")
        return self._get_fallback_response(artist_name, isrc)
    

    
    def _parse_audd_response(self, response: Dict[str, Any], artist_name: str, isrc: str = None) -> AudDMetadataResponse:
        """
        Parse AudD API response and verify against artist name and ISRC
        
        Args:
            response: Raw response from AudD API
            artist_name: Artist name from the logged-in user's profile
            isrc: ISRC code if available
            
        Returns:
            AudDMetadataResponse with verification status
        """
        try:
            if response.get('status') == 'success' and response.get('result'):
                result = response['result']
                
                # Extract metadata from AudD API response
                audd_artist = result.get('artist')
                audd_title = result.get('title')
                audd_album = result.get('album')
                audd_release_date = result.get('release_date')
                audd_label = result.get('label')
                audd_timecode = result.get('timecode')
                audd_song_link = result.get('song_link')
                

                
                # Get ISRC from Apple Music or Spotify data if available
                audd_isrc = None
                if result.get('apple_music') and result['apple_music'].get('isrc'):
                    audd_isrc = result['apple_music']['isrc']
                    logger.info(f"🎵 ISRC extracted from Apple Music: {audd_isrc}")
                elif result.get('spotify') and result['spotify'].get('external_ids', {}).get('isrc'):
                    audd_isrc = result['spotify']['external_ids']['isrc']
                    logger.info(f"🎵 ISRC extracted from Spotify: {audd_isrc}")
                else:
                    logger.info(f"❌ No ISRC found in AudD response")
                    logger.info(f"🔍 Apple Music data: {result.get('apple_music', {}).get('isrc', 'Not found')}")
                    logger.info(f"🔍 Spotify data: {result.get('spotify', {}).get('external_ids', {}).get('isrc', 'Not found')}")
                
                # Get duration from Apple Music or Spotify
                audd_duration = None
                if result.get('apple_music') and result['apple_music'].get('duration'):
                    audd_duration = result['apple_music']['duration']
                elif result.get('spotify') and result['spotify'].get('duration_ms'):
                    audd_duration = result['spotify']['duration_ms'] / 1000  # Convert to seconds
                
                # Verification logic for commercial release - only compare artist name
                verified = False
                needs_review = False
                
                # Check artist name match only
                artist_match = False
                if audd_artist and artist_name:
                    logged_in_clean = self._normalize_artist_name(artist_name)
                    audd_clean = self._normalize_artist_name(audd_artist)
                    
                    if logged_in_clean == audd_clean or self._is_artist_match(logged_in_clean, audd_clean):
                        artist_match = True
                        logger.info(f"Artist name verified: {artist_name} matches AudD: {audd_artist}")
                
                # Determine verification status based only on artist name
                if artist_match:
                    verified = True
                    needs_review = False
                    logger.info(f"Song verified: Artist name matches")
                elif audd_artist:  # AudD found a song but artist doesn't match
                    verified = False
                    needs_review = True
                    logger.warning(f"No artist match detected: Profile artist: {artist_name}, AudD artist: {audd_artist}")
                else:  # AudD couldn't recognize the song
                    verified = False
                    needs_review = True
                    logger.warning(f"AudD couldn't recognize song. Profile artist: {artist_name}")
                
                # Set confidence based on verification status since AudD doesn't provide confidence scores
                confidence = 1.0 if verified else 0.0
                
                return AudDMetadataResponse(
                    artist_name=audd_artist,
                    title=audd_title,
                    duration=audd_duration,
                    isrc=audd_isrc,
                    confidence=confidence,
                    verified=verified,
                    needs_review=needs_review
                )
            else:
                # No match found or API error
                logger.info("No match found in AudD API or API returned error")
                return self._get_fallback_response(artist_name, isrc)
                
        except Exception as e:
            logger.error(f"Error parsing AudD response: {e}")
            return self._get_fallback_response(artist_name, isrc)
    
    def _normalize_artist_name(self, artist_name: str) -> str:
        """
        Normalize artist name for comparison by removing common variations
        """
        if not artist_name:
            return ""
        
        # Convert to lowercase and remove extra spaces
        normalized = artist_name.lower().strip()
        
        # Remove common prefixes/suffixes
        prefixes_to_remove = ['the ', 'a ', 'an ']
        for prefix in prefixes_to_remove:
            if normalized.startswith(prefix):
                normalized = normalized[len(prefix):]
        
        # Remove punctuation and extra spaces
        normalized = re.sub(r'[^\w\s]', '', normalized)
        normalized = re.sub(r'\s+', ' ', normalized).strip()
        
        return normalized
    
    def _is_artist_match(self, logged_in_artist: str, audd_artist: str) -> bool:
        """
        Check if two artist names match using fuzzy logic
        """
        if not logged_in_artist or not audd_artist:
            return False
        
        # Exact match after normalization
        if logged_in_artist == audd_artist:
            return True
        
        # Check if one contains the other (for variations like "John Doe" vs "John Doe Band")
        if logged_in_artist in audd_artist or audd_artist in logged_in_artist:
            return True
        
        # Split into words and check for significant overlap
        logged_in_words = set(logged_in_artist.split())
        audd_words = set(audd_artist.split())
        
        if len(logged_in_words) > 0 and len(audd_words) > 0:
            common_words = logged_in_words.intersection(audd_words)
            # If more than 50% of words match, consider it a match
            min_common = min(len(logged_in_words), len(audd_words))
            if min_common > 0 and len(common_words) / min_common >= 0.5:
                return True
        
        return False
    

    
    def _get_fallback_response(self, artist_name: str = None, isrc: str = None) -> AudDMetadataResponse:
        """
        Return fallback response when API fails or no match found
        This prompts for manual entry and flags for review
        """
        return AudDMetadataResponse(
            artist_name=artist_name,  # Use provided artist name as fallback
            title=None,
            duration=None,
            isrc=isrc,  # Use provided ISRC as fallback
            confidence=None,
            verified=False,
            needs_review=True  # Flag for manual review when API fails
        )

# Global instance
audd_service = AudDService() 