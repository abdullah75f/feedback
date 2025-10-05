from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from enum import Enum

class ManualUploadType(str, Enum):
    SELECTED_FROM_LIBRARY = "SELECTED_FROM_LIBRARY"
    MANUALLY_ENTERED = "MANUALLY_ENTERED"

class ManualUploadSongData(BaseModel):
    upload_type: ManualUploadType
    original_song_id: Optional[str] = None  # For songs selected from library
    manual_title: Optional[str] = Field(None, max_length=255)  # For manually entered songs
    manual_artist_name: Optional[str] = Field(None, max_length=255)  # For manually entered songs
    final_song_name: str = Field(..., max_length=255)
    final_artist_name: str = Field(..., max_length=255)
    is_included: bool = True

class ManualUploadCreate(BaseModel):
    performance_id: str
    manual_upload_songs: List[ManualUploadSongData]

class ManualUploadSongResponse(BaseModel):
    id: str
    performance_id: str
    upload_type: ManualUploadType
    original_song_id: Optional[str]
    manual_title: Optional[str]
    manual_artist_name: Optional[str]
    final_song_name: str
    final_artist_name: str
    is_included: bool
    created_at: datetime
    updated_at: datetime

class ManualUploadResponse(BaseModel):
    performance_id: str
    manual_upload_songs: List[ManualUploadSongResponse]
