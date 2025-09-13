import os
import tempfile
import subprocess
import hashlib
from typing import Tuple, Optional
from pathlib import Path
import logging
import base64
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
import binascii

logger = logging.getLogger(__name__)

class AudioProcessingService:
    def __init__(self):
        self.supported_formats = {'.mp3', '.wav', '.aac', '.flac', '.m4a', '.ogg'}
        self.max_file_size = 100 * 1024 * 1024  # 100MB
        self.max_session_size = 1024 * 1024 * 1024  # 1GB
        
    def validate_audio_file(self, file_path: str, file_size: int, mime_type: str = None, max_file_size: int=0) -> Tuple[bool, str]:
        """Validate audio file format, size, and optionally MIME type"""
        if max_file_size == 0:
            max_file_size = self.max_file_size
        try:
            # Check MIME type if provided
            if mime_type is not None:
                if not mime_type.startswith('audio/'):
                    return False, f"Invalid MIME type: {mime_type}. Only audio files are allowed."
            # Check file size
            if file_size > max_file_size:
                return False, f"File size {file_size} exceeds maximum allowed size of {max_file_size}"
            # Check file extension
            file_ext = Path(file_path).suffix.lower()
            if file_ext not in self.supported_formats:
                return False, f"Unsupported file format: {file_ext}"
            # Check if file exists and is readable
            if not os.path.exists(file_path):
                return False, "File does not exist"
            # Basic file validation using ffprobe
            result = subprocess.run([
                'ffprobe', '-v', 'quiet', '-print_format', 'json', 
                '-show_format', '-show_streams', file_path
            ], capture_output=True, text=True)
            if result.returncode != 0:
                return False, "Invalid audio file or corrupted file"
            return True, "File is valid"
        except Exception as e:
            logger.error(f"Error validating audio file: {e}")
            return False, f"Error validating file: {str(e)}"
    
    def get_audio_duration(self, file_path: str) -> Optional[float]:
        """Extract audio duration using ffprobe"""
        try:
            result = subprocess.run([
                'ffprobe', '-v', 'quiet', '-show_entries', 'format=duration',
                '-of', 'csv=p=0', file_path
            ], capture_output=True, text=True)
            
            if result.returncode == 0 and result.stdout.strip():
                return float(result.stdout.strip())
            return None
            
        except Exception as e:
            logger.error(f"Error getting audio duration: {e}")
            return None
    
    def convert_to_standard_format(self, input_path: str, output_path: str) -> Tuple[bool, str]:
        """Convert audio to 16kHz mono MP3 format"""
        try:
            # FFmpeg command to convert to 16kHz mono MP3
            cmd = [
                'ffmpeg', '-i', input_path,
                '-ar', '16000',  # Sample rate: 16kHz
                '-ac', '1',      # Channels: mono
                '-c:a', 'mp3',   # Codec: MP3
                '-b:a', '128k',  # Bitrate: 128kbps
                '-y',            # Overwrite output file
                output_path
            ]
            
            result = subprocess.run(cmd, capture_output=True, text=True)
            
            if result.returncode == 0:
                return True, "Conversion successful"
            else:
                logger.error(f"FFmpeg conversion failed: {result.stderr}")
                return False, f"Conversion failed: {result.stderr}"
                
        except Exception as e:
            logger.error(f"Error converting audio: {e}")
            return False, f"Conversion error: {str(e)}"
    
    def generate_file_hash(self, file_path: str) -> str:
        """Generate SHA-256 hash of file for duplicate detection"""
        hash_sha256 = hashlib.sha256()
        with open(file_path, "rb") as f:
            for chunk in iter(lambda: f.read(4096), b""):
                hash_sha256.update(chunk)
        return hash_sha256.hexdigest()
    
    def encrypt_file(self, file_path: str, encryption_key: bytes) -> Tuple[bool, str, bytes, bytes]:
        """Encrypt audio file using AES-GCM"""
        try:
            aesgcm = AESGCM(encryption_key)
            nonce = os.urandom(12)  # 12 bytes for GCM
            with open(file_path, 'rb') as file:
                file_data = file.read()
            encrypted_data = aesgcm.encrypt(nonce, file_data, None)
            # Save nonce + ciphertext together
            encrypted_blob = nonce + encrypted_data
            temp_encrypted_path = file_path + '.encrypted'
            with open(temp_encrypted_path, 'wb') as encrypted_file:
                encrypted_file.write(encrypted_blob)
            return True, temp_encrypted_path, encrypted_blob, nonce
        except Exception as e:
            logger.error(f"Error encrypting file: {e}")
            return False, "", b"", b""

    def process_audio_file(self, file_path: str) -> Tuple[bool, dict, str]:
        """Complete audio file processing pipeline using AES-GCM"""
        try:
            # Validate file
            file_size = os.path.getsize(file_path)
            is_valid, validation_message = self.validate_audio_file(file_path, file_size)
            if not is_valid:
                return False, {}, validation_message
            # Get duration
            duration = self.get_audio_duration(file_path)
            # Create temporary output path
            temp_output = tempfile.NamedTemporaryFile(suffix='.mp3', delete=False)
            temp_output.close()
            # Convert to standard format
            conversion_success, conversion_message = self.convert_to_standard_format(
                file_path, temp_output.name
            )
            if not conversion_success:
                os.unlink(temp_output.name)
                return False, {}, conversion_message
            # Generate encryption key (16 bytes for AES-128-GCM)
            encryption_key = AESGCM.generate_key(bit_length=128)
            # Encrypt the converted file
            encrypt_success, encrypted_path, encrypted_blob, nonce = self.encrypt_file(
                temp_output.name, encryption_key
            )
            # Clean up temporary files
            os.unlink(temp_output.name)
            if not encrypt_success:
                return False, {}, "Failed to encrypt file"
            # Generate file hash from encrypted file (this is what gets stored in S3)
            file_hash = self.generate_file_hash(encrypted_path)
            # Return processing results
            processing_result = {
                'duration': duration,
                'file_hash': file_hash,
                'encryption_key': binascii.hexlify(encryption_key).decode(),
                'nonce': binascii.hexlify(nonce).decode(),
                'converted_size': len(encrypted_blob),
                'original_size': file_size,
                'encrypted_path': encrypted_path
            }
            return True, processing_result, "Processing completed successfully"
        except Exception as e:
            logger.error(f"Error in audio processing pipeline: {e}")
            return False, {}, f"Processing error: {str(e)}"

# Global instance
audio_service = AudioProcessingService() 