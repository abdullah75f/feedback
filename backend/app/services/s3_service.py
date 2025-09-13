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
    
    def upload_song(self, mp3_path: str, user_id: str, file_prefix: str) -> Tuple[bool, dict, dict]:
        """
        Upload mp3 file to S3
        
        Parameters
        ----------
        mp3_path: str
            Local path to mp3 file to upload
        user_id: str
            User ID
        file_prefix: str
            Prefix of path on s3 to which to upload file
        
        """
        try:
            # Create a unique key prefix for the song
            prefix_key = f"feedback/songs/{user_id}/{file_prefix.replace('.', '_')}"

            # Upload mp3 file to S3 - all files are converted to standardized 16kHz mono MP3 format
            self.s3_client.upload_file(
                mp3_path,
                self.bucket_name,
                f"{prefix_key}.mp3",
                ExtraArgs={
                    'ContentType': 'audio/mpeg'  # All files are converted to MP3
                }
            )
            
            # Generate the public URL
            mp3_url = f"https://{self.bucket_name}.s3.{self.region}.amazonaws.com/{prefix_key}.mp3"
            
            # Get file info (handle permission errors gracefully)
            try:
                file_info = self.s3_client.head_object(Bucket=self.bucket_name, Key=f"{prefix_key}.mp3")
                file_size = file_info.get('ContentLength', 0)
            except ClientError as e:
                if e.response['Error']['Code'] == 'AccessDenied':
                    logger.warning(f"Access denied getting file info, using default size: {e}")
                    file_size = 0
                else:
                    raise
            
            ret_mp3 = {
                'public_id': f"{prefix_key}.mp3",  # Use S3 key as public_id for compatibility
                'url': mp3_url,
                'format': 'mp3',
                'bytes': file_size
            }
            
            return True, ret_mp3
            
        except NoCredentialsError:
            logger.error("AWS credentials not found")
            return False, "", {}
        except ClientError as e:
            logger.error(f"Error uploading to S3: {e}")
            return False, "", {}
        except Exception as e:
            logger.error(f"Unexpected error uploading to S3: {e}")
            return False, "", {}
        

    def upload_embedding(self, embedding_path: str, user_id: str, file_prefix: str) -> Tuple[bool, dict, dict]:
        """
        Upload file to S3
        
        Parameters
        ----------
        embedding_path: str
            Local path to embedding file to upload
        user_id: str
            User ID
        file_prefix: str
            Prefix of path on s3 to which to upload file
        
        """
        try:
            # Create a unique key prefix for the song
            prefix_key = f"feedback/songs/{user_id}/{file_prefix.replace('.', '_')}"
                
            # Upload embedding file
            self.s3_client.upload_file(
                embedding_path,
                self.bucket_name,
                f"{prefix_key}.mat"
            )
            
            # Generate the public URL
            embedding_url = f"https://{self.bucket_name}.s3.{self.region}.amazonaws.com/{prefix_key}.mat"
            
            # Get file info (handle permission errors gracefully)
            try:
                file_info = self.s3_client.head_object(Bucket=self.bucket_name, Key=f"{prefix_key}.mat")
                file_size = file_info.get('ContentLength', 0)
            except ClientError as e:
                if e.response['Error']['Code'] == 'AccessDenied':
                    logger.warning(f"Access denied getting file info, using default size: {e}")
                    file_size = 0
                else:
                    raise
            
            ret_embedding = {
                'public_id': f"{prefix_key}.mat",  # Use S3 key as public_id for compatibility
                'url': embedding_url,
                'format': 'mat',
                'bytes': file_size
            }
            
            return True, ret_embedding
            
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
            logger.error(f"Error deleting file from S3: {e}")
            return False
        except Exception as e:
            logger.error(f"Unexpected error deleting file from S3: {e}")
            return False
    
    def get_file_url(self, public_id: str) -> str:
        """Get file URL from S3"""
        return f"https://{self.bucket_name}.s3.{self.region}.amazonaws.com/{public_id}"

# Global instance
s3_service = S3Service() 