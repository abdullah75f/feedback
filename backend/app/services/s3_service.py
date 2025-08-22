import os
import boto3
import logging
from typing import Optional, Tuple
from botocore.exceptions import ClientError, NoCredentialsError
import uuid

logger = logging.getLogger(__name__)

class S3Service:
    def __init__(self):
        # Configure S3 client from environment variables
        self.bucket_name = os.getenv("AWS_S3_BUCKET_NAME")
        self.region = os.getenv("AWS_S3_REGION")
        
        if not self.bucket_name:
            raise ValueError("AWS_S3_BUCKET_NAME environment variable is required")
        if not self.region:
            raise ValueError("AWS_S3_REGION environment variable is required")
        
        # Initialize S3 client with credentials from environment variables
        self.s3_client = boto3.client(
            's3',
            aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID"),
            aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY"),
            region_name=self.region,
            config=boto3.session.Config(
                region_name=self.region,
                signature_version='s3v4'
            )
        )
    
    def upload_file(self, file_path: str, user_id: str, file_name: str) -> Tuple[bool, str, dict]:
        """Upload file to S3"""
        try:
            # Create a unique key for the file
            file_key = f"feedback/songs/{user_id}/{file_name.replace('.', '_')}"
            
            # Upload to S3 - all files are converted to standardized 16kHz mono MP3 format
            self.s3_client.upload_file(
                file_path,
                self.bucket_name,
                file_key,
                ExtraArgs={
                    'ContentType': 'audio/mpeg'  # All files are converted to MP3
                }
            )
            
            # Generate the public URL
            file_url = f"https://{self.bucket_name}.s3.{self.region}.amazonaws.com/{file_key}"
            
            # Get file info (handle permission errors gracefully)
            try:
                file_info = self.s3_client.head_object(Bucket=self.bucket_name, Key=file_key)
                file_size = file_info.get('ContentLength', 0)
            except ClientError as e:
                if e.response['Error']['Code'] == 'AccessDenied':
                    logger.warning(f"Access denied getting file info, using default size: {e}")
                    file_size = 0
                else:
                    raise
            
            return True, file_url, {
                'public_id': file_key,  # Use S3 key as public_id for compatibility
                'url': file_url,
                'format': 'mp3',
                'bytes': file_size
            }
            
        except NoCredentialsError:
            logger.error("AWS credentials not found")
            return False, "", {}
        except ClientError as e:
            logger.error(f"Error uploading to S3: {e}")
            return False, "", {}
        except Exception as e:
            logger.error(f"Unexpected error uploading to S3: {e}")
            return False, "", {}
    
    def delete_file(self, public_id: str) -> bool:
        """Delete file from S3"""
        try:
            # public_id is the S3 key in our case
            self.s3_client.delete_object(
                Bucket=self.bucket_name,
                Key=public_id
            )
            return True
        except ClientError as e:
            logger.error(f"Error deleting from S3: {e}")
            return False
        except Exception as e:
            logger.error(f"Unexpected error deleting from S3: {e}")
            return False
    
    def get_file_url(self, public_id: str) -> str:
        """Get file URL from S3"""
        return f"https://{self.bucket_name}.s3.{self.region}.amazonaws.com/{public_id}"

# Global instance
s3_service = S3Service() 