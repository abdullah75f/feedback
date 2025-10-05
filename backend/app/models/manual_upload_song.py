from sqlmodel import SQLModel, Field, Relationship
from typing import Optional
from datetime import datetime, timezone
import enum
import uuid

class ManualUploadType(enum.Enum):
    SELECTED_FROM_LIBRARY = "SELECTED_FROM_LIBRARY"
    MANUALLY_ENTERED = "MANUALLY_ENTERED"

class ManualUploadSong(SQLModel, table=True):
    id: str | None = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    
    # Performance relationship
    performance_id: str = Field(foreign_key="performance.id", index=True)
    performance: "Performance" = Relationship(back_populates="manual_upload_songs")
    
    # Upload type to distinguish between selected songs and manually entered ones
    upload_type: ManualUploadType = Field()
    
    # For songs selected from user's library
    original_song_id: Optional[str] = Field(foreign_key="song.id", default=None, index=True)
    original_song: Optional["Song"] = Relationship()
    
    # For manually entered songs (when user clicks "Other - include unregistered song")
    manual_title: Optional[str] = Field(max_length=255, default=None)
    manual_artist_name: Optional[str] = Field(max_length=255, default=None)
    
    # Final song information (for consistency with ConfirmedSong)
    final_song_name: str = Field(max_length=255)
    final_artist_name: str = Field(max_length=255)
    
    # Additional metadata
    is_included: bool = Field(default=True)  # Whether this song is included in the performance
    
    # Timestamps
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
