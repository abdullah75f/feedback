from sqlmodel import SQLModel, Field, Relationship
from typing import Optional
from datetime import datetime, timezone
import uuid

class ConfirmedSong(SQLModel, table=True):
    id: str | None = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    
    # Performance relationship
    performance_id: str = Field(foreign_key="performance.id", index=True)
    performance: "Performance" = Relationship(back_populates="confirmed_songs")
    
    # Detected song reference (optional for now)
    detected_song_id: Optional[str] = Field(default=None, index=True)
    
    # Final song information (user edited)
    final_song_name: str = Field(max_length=255)
    final_artist_name: str = Field(max_length=255)
    
    # ISWC and Rights Information (for dashboard)
    iswc_code: Optional[str] = Field(max_length=50, default=None)  # International Standard Musical Work Code
    song_split_percentage: Optional[float] = Field(default=None)  # Percentage owned by this rightsholder
    rightsholder_name: Optional[str] = Field(max_length=255, default=None)  # Name of the rightsholder
    
    # User choice
    is_included: bool = Field(default=True)  # Whether user included this song
    
    # Timestamps
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
