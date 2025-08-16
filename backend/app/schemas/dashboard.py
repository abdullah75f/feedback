from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
from enum import Enum

class Currency(str, Enum):
    EUR = "EUR"
    GBP = "GBP"
    USD = "USD"
    AUD = "AUD"

class DashboardSummary(BaseModel):
    """Dashboard summary statistics"""
    total_performances_this_year: int
    total_works_performed_this_year: int
    total_royalties_calculated: float
    most_performed_work: Optional[str] = None

class PerformanceHistoryItem(BaseModel):
    """Performance history table item"""
    id: str
    date: datetime
    venue: str
    country: str
    gross_ticket_sales: float
    currency: str
    works_performed: int

class SongDetail(BaseModel):
    """Song detail for performance view"""
    title: str
    artist: str
    iswc_code: Optional[str] = None
    song_split_percentage: Optional[float] = None
    rightsholder_name: Optional[str] = None

class PerformanceDetail(BaseModel):
    """Detailed performance view"""
    id: str
    date: datetime
    venue: str
    country: str
    gross_ticket_sales: float
    currency: str
    songs: List[SongDetail]
