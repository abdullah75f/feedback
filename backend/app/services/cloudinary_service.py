import os
import cloudinary
import cloudinary.uploader
import cloudinary.api
from typing import Optional, Tuple
import logging

logger = logging.getLogger(__name__)

class CloudinaryService:
    def __init__(self):
        # Configure Cloudinary from environment variables
        cloudinary.config(
            cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
            api_key=os.getenv("CLOUDINARY_API_KEY"),
            api_secret=os.getenv("CLOUDINARY_API_SECRET")
        )
    
    def upload_file(self, file_path: str, user_id: str, file_name: str) -> Tuple[bool, str, dict]:
        """Upload file to Cloudinary"""
        try:
            # Create a unique public_id for the file
            public_id = f"feedback/songs/{user_id}/{file_name.replace('.', '_')}"
            
            # Upload to Cloudinary
            result = cloudinary.uploader.upload(
                file_path,
                public_id=public_id,
                resource_type="auto",
                folder="feedback/songs"
            )
            
            return True, result['secure_url'], {
                'public_id': result['public_id'],
                'url': result['secure_url'],
                'format': result.get('format'),
                'bytes': result.get('bytes')
            }
            
        except Exception as e:
            logger.error(f"Error uploading to Cloudinary: {e}")
            return False, "", {}
    
    def delete_file(self, public_id: str) -> bool:
        """Delete file from Cloudinary"""
        try:
            result = cloudinary.uploader.destroy(public_id)
            return result.get('result') == 'ok'
        except Exception as e:
            logger.error(f"Error deleting from Cloudinary: {e}")
            return False
    
    def get_file_url(self, public_id: str) -> str:
        """Get file URL from Cloudinary"""
        return cloudinary.CloudinaryImage(public_id).build_url()

# Global instance
cloudinary_service = CloudinaryService() 