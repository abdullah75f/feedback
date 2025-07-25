from sqlmodel import SQLModel, Field, Relationship
from typing import Optional
from datetime import datetime, timezone
import enum
import uuid

class SongStatus(enum.Enum):
    PENDING = "pending"
    VERIFIED = "verified"
    FLAGGED = "flagged"
    PROCESSING = "processing"

class CommercialReleaseStatus(enum.Enum):
    YES = "yes"
    NO = "no"

class Song(SQLModel, table=True):
    id: str | None = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    
    # File Information
    file_name: str = Field(max_length=255)
    file_size: int = Field()  # Size in bytes
    file_path: str = Field(max_length=500)  # Cloud storage URL
    cloudinary_public_id: Optional[str] = Field(max_length=255, default=None)  # Cloudinary public_id
    encrypted_key: str = Field(max_length=500)  # Encrypted AES key
    
    # Audio Metadata
    title: str = Field(max_length=255)
    duration: Optional[float] = Field(default=None)  # Duration in seconds
    isrc: Optional[str] = Field(max_length=15, default=None)  # ISRC code
    iswc: Optional[str] = Field(max_length=15, default=None)  # ISWC code (future)
    
    # Commercial Release Information
    commercial_release: CommercialReleaseStatus = Field(default=CommercialReleaseStatus.NO)
    audd_artist_name: Optional[str] = Field(max_length=255, default=None)
    audd_title: Optional[str] = Field(max_length=255, default=None)
    audd_duration: Optional[float] = Field(default=None)
    audd_isrc: Optional[str] = Field(max_length=15, default=None)
    
    # Verification Status
    status: SongStatus = Field(default=SongStatus.PENDING)
    verification_notes: Optional[str] = Field(max_length=1000, default=None)
    
    # Relationships
    user_id: str = Field(foreign_key="user.id", index=True)
    user: "User" = Relationship(back_populates="songs")
    
    # Timestamps
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
    
    # Processing Information
    processing_status: Optional[str] = Field(max_length=50, default=None)
    processing_error: Optional[str] = Field(max_length=500, default=None) 