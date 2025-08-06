from sqlmodel import SQLModel, Field, Relationship
from typing import Optional
from datetime import datetime, timezone
import enum
import uuid

class LiveSessionStatus(enum.Enum):
    ACTIVE = "active"
    COMPLETED = "completed"
    CANCELLED = "cancelled"

class LiveSession(SQLModel, table=True):
    id: str | None = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    
    # Session Information
    title: Optional[str] = Field(max_length=255, default=None)
    description: Optional[str] = Field(max_length=1000, default=None)
    status: LiveSessionStatus = Field(default=LiveSessionStatus.ACTIVE)
    
    # Location Data
    latitude: Optional[float] = Field(default=None)
    longitude: Optional[float] = Field(default=None)
    country: Optional[str] = Field(max_length=100, default=None)
    city: Optional[str] = Field(max_length=100, default=None)
    locality: Optional[str] = Field(max_length=100, default=None)
    
    # Timestamp Data
    session_date: Optional[str] = Field(max_length=10, default=None)  # YYYY-MM-DD
    session_time: Optional[str] = Field(max_length=8, default=None)   # HH:MM:SS
    timezone_offset: Optional[int] = Field(default=None)  # Offset in minutes from UTC
    
    # Recording Duration
    duration_seconds: Optional[int] = Field(default=None)
    
    # Relationships
    user_id: str = Field(foreign_key="user.id", index=True)
    user: "User" = Relationship(back_populates="live_sessions")
    
    # Timestamps
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
    started_at: Optional[datetime] = Field(default=None)
    ended_at: Optional[datetime] = Field(default=None) 