from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from enum import Enum

class Currency(str, Enum):
    EUR = "EUR"
    GBP = "GBP"
    USD = "USD"
    AUD = "AUD"

class ShowType(str, Enum):
    SUPPORT = "SUPPORT"
    HEADLINE = "HEADLINE"

# Request schemas
class VenueData(BaseModel):
    name: str = Field(..., max_length=255)
    address: str = Field(..., max_length=500)
    lat: Optional[float] = None
    lng: Optional[float] = None
    country: Optional[str] = None  # For pre-recorded uploads

class FinancialData(BaseModel):
    gross_ticket_sales: float = Field(..., gt=0)
    additional_income: float = Field(default=0.0, ge=0)
    total_incomes: float = Field(default=0.0, ge=0)
    show_type: ShowType = ShowType.HEADLINE
    currency: Currency = Currency.USD

class LPRSubmission(BaseModel):
    submit_lpr: bool

class ConfirmedSongData(BaseModel):
    detected_song_id: Optional[str] = None
    final_song_name: str = Field(..., max_length=255)
    final_artist_name: str = Field(..., max_length=255)
    is_included: bool = True

class PerformanceCreate(BaseModel):
    recording_id: Optional[str] = None
    venue: VenueData
    financial: FinancialData
    lpr_submission: LPRSubmission
    confirmed_songs: List[ConfirmedSongData]
    number_of_works: Optional[int] = None  # For manual uploads

# Response schemas
class PerformanceResponse(BaseModel):
    id: str
    recording_id: Optional[str]
    venue_name: str
    venue_address: str
    venue_lat: Optional[float]
    venue_lng: Optional[float]
    gross_ticket_sales: float
    additional_income: float
    total_incomes: float
    show_type: ShowType
    currency: Currency
    submit_lpr: bool
    is_completed: bool
    created_at: datetime
    updated_at: datetime

class VenueLookupResponse(BaseModel):
    name: str
    address: str
    lat: float
    lng: float
    country: Optional[str] = None
