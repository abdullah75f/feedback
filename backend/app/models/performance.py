from sqlmodel import SQLModel, Field, Relationship
from typing import Optional, List
from datetime import datetime, timezone
import enum
import uuid

class Currency(enum.Enum):
    EUR = "EUR"
    GBP = "GBP"
    USD = "USD"
    AUD = "AUD"

class ShowType(enum.Enum):
    SUPPORT = "SUPPORT"
    HEADLINE = "HEADLINE"

class Performance(SQLModel, table=True):
    id: str | None = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    
    # User Information (required)
    user_id: str = Field(foreign_key="user.id", index=True)
    
    # Recording Information (optional for now)
    recording_id: Optional[str] = Field(default=None, index=True)
    
    # Venue Information
    venue_name: str = Field(max_length=255)
    venue_address: str = Field(max_length=500)
    venue_lat: Optional[float] = Field(default=None)
    venue_lng: Optional[float] = Field(default=None)
    country: Optional[str] = Field(max_length=100, default=None)  # Derived from GPS coordinates
    
    # Performance Details
    performance_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
    number_of_works: Optional[int] = Field(default=None)  # Number of songs performed
    
    # Financial Information
    gross_ticket_sales: float = Field()
    additional_income: float = Field(default=0.0)
    total_incomes: float = Field(default=0.0)
    show_type: ShowType = Field(default=ShowType.HEADLINE)
    currency: Currency = Field(default=Currency.USD)
    
    # LPR Submission
    submit_lpr: bool = Field(default=False)
    
    # Status
    is_completed: bool = Field(default=False)
    
    # Timestamps
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
    
    # Relationships
    user: "User" = Relationship(back_populates="performances")
    confirmed_songs: List["ConfirmedSong"] = Relationship(back_populates="performance")
    manual_upload_songs: List["ManualUploadSong"] = Relationship(back_populates="performance")
