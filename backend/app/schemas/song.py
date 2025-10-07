from pydantic import BaseModel, Field, validator
from typing import Optional, List
from datetime import datetime
from app.models.song import SongStatus, CommercialReleaseStatus

# Request Schemas
class SongUploadRequest(BaseModel):
    title: str = Field(..., max_length=255)
    isrc: Optional[str] = Field(None, max_length=15)
    commercial_release: CommercialReleaseStatus = Field(default=CommercialReleaseStatus.NO)

    @validator('isrc')
    def validate_isrc(cls, v):
        if v is not None:
            # Remove hyphens and spaces for validation
            cleaned = v.replace('-', '').replace(' ', '').upper()
            # Basic ISRC validation: 2 letters + 3 alphanumeric + 2 digits + 5 alphanumeric
            if not (len(cleaned) == 12 and cleaned[:2].isalpha() and cleaned[2:5].isalnum() and
                   cleaned[5:7].isdigit() and cleaned[7:].isalnum()):
                raise ValueError('Invalid ISRC format. Expected: CC-XXX-YY-NNNNN')
            # Return cleaned format
            return cleaned
        return v

class SongMetadataUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    isrc: Optional[str] = Field(None, max_length=15)  # Allow for hyphens in ISRC format
    commercial_release: Optional[CommercialReleaseStatus] = None
    songwriter_share: Optional[float] = Field(None, ge=0, le=100)  # Percentage between 0-100

    @validator('title')
    def validate_title(cls, v):
        if v is not None:
            v = v.strip()
            if len(v) > 255:
                raise ValueError('Title must not exceed 255 characters')
            return v
        return v

    @validator('isrc')
    def validate_isrc(cls, v):
        if v is not None and v.strip():
            # Remove hyphens and spaces for validation
            cleaned = v.replace('-', '').replace(' ', '').upper()
            # Basic ISRC validation: 2 letters + 3 alphanumeric + 2 digits + 5 alphanumeric
            if not (len(cleaned) == 12 and cleaned[:2].isalpha() and cleaned[2:5].isalnum() and
                   cleaned[5:7].isdigit() and cleaned[7:].isalnum()):
                raise ValueError('Invalid ISRC format. Expected: CC-XXX-YY-NNNNN')
            # Return the original formatted string (with hyphens) for storage
            return v.strip().upper()
        return None  # Return None for empty/whitespace ISRC

    @validator('commercial_release', pre=True)
    def validate_commercial_release(cls, v):
        if v is not None:
            if isinstance(v, str):
                v = v.lower()
                if v == 'yes':
                    return CommercialReleaseStatus.YES
                elif v == 'no':
                    return CommercialReleaseStatus.NO
                else:
                    raise ValueError('commercial_release must be "yes" or "no"')
            elif isinstance(v, CommercialReleaseStatus):
                return v
            else:
                raise ValueError('commercial_release must be "yes" or "no"')
        return v

# Response Schemas
class SongResponse(BaseModel):
    id: str
    title: str
    file_name: str
    file_size: int
    file_path: str  # Generated dynamically from S3 key
    encrypted_key: str  # hex string
    nonce: str          # hex string (AES-GCM IV)
    duration: Optional[float]
    isrc: Optional[str]
    commercial_release: CommercialReleaseStatus
    status: SongStatus
    audd_artist_name: Optional[str]
    audd_title: Optional[str]
    audd_duration: Optional[float]
    audd_isrc: Optional[str]
    songwriter_share: Optional[float]
    verification_notes: Optional[str]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class SongListResponse(BaseModel):
    songs: List[SongResponse]
    total: int
    page: int
    per_page: int

class UploadProgressResponse(BaseModel):
    song_id: str
    progress: int  # 0-100
    status: str
    message: Optional[str] = None

class AudDMetadataResponse(BaseModel):
    artist_name: Optional[str]
    title: Optional[str]
    duration: Optional[float]
    isrc: Optional[str]
    confidence: Optional[float]
    verified: bool
    needs_review: bool 

class Mp3Chunk(BaseModel):
    lat: Optional[float]
    lon: Optional[float]
    mp3: str
    n_samples: int