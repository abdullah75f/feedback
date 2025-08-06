from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
from app.models.live_session import LiveSessionStatus

# Request Schemas
class LiveSessionCreate(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    description: Optional[str] = Field(None, max_length=1000)
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    country: Optional[str] = Field(None, max_length=100)
    city: Optional[str] = Field(None, max_length=100)
    locality: Optional[str] = Field(None, max_length=100)
    session_date: Optional[str] = Field(None, max_length=10)  # YYYY-MM-DD
    session_time: Optional[str] = Field(None, max_length=8)   # HH:MM:SS
    timezone_offset: Optional[int] = None  # Offset in minutes from UTC

class LiveSessionUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    description: Optional[str] = Field(None, max_length=1000)
    status: Optional[LiveSessionStatus] = None
    duration_seconds: Optional[int] = None
    ended_at: Optional[datetime] = None

# Response Schemas
class LiveSessionResponse(BaseModel):
    id: str
    title: Optional[str]
    description: Optional[str]
    status: LiveSessionStatus
    latitude: Optional[float]
    longitude: Optional[float]
    country: Optional[str]
    city: Optional[str]
    locality: Optional[str]
    session_date: Optional[str]
    session_time: Optional[str]
    timezone_offset: Optional[int]
    duration_seconds: Optional[int]
    created_at: datetime
    updated_at: datetime
    started_at: Optional[datetime]
    ended_at: Optional[datetime]

    class Config:
        from_attributes = True

class LiveSessionListResponse(BaseModel):
    sessions: list[LiveSessionResponse]
    total: int
    page: int
    per_page: int 