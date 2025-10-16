from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

# Request Schemas
class RoyaltyCalculationRequest(BaseModel):
    """Request schema for calculating royalties for a performance"""
    performance_id: str
    gross_ticket_sales: float = Field(gt=0)
    additional_income: float = Field(default=0.0, ge=0)
    country: str
    songs_count: int = Field(gt=0)

class CountryTariffCreate(BaseModel):
    """Schema for creating a new country tariff"""
    country: str = Field(max_length=100)
    pro: Optional[str] = Field(None, max_length=255)
    admin_rate: float = Field(ge=0.0, le=1.0)
    maximum_charge: Optional[float] = Field(None, ge=0)
    cultural_deduction: float = Field(ge=0.0, le=1.0)
    tariff_rate: float = Field(ge=0.0, le=1.0)

class CountryTariffUpdate(BaseModel):
    """Schema for updating country tariff"""
    pro: Optional[str] = None
    admin_rate: Optional[float] = Field(None, ge=0.0, le=1.0)
    maximum_charge: Optional[float] = None
    cultural_deduction: Optional[float] = Field(None, ge=0.0, le=1.0)
    tariff_rate: Optional[float] = Field(None, ge=0.0, le=1.0)

# Response Schemas
class CountryTariffResponse(BaseModel):
    """Response schema for country tariff data"""
    id: int
    country: str
    pro: Optional[str]
    admin_rate: float
    maximum_charge: Optional[float]
    cultural_deduction: float
    tariff_rate: float
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class RoyaltyBreakdown(BaseModel):
    """Detailed breakdown of royalty calculation"""
    gross_revenue: float
    tariff_pool: float
    admin_fee_amount: float
    net_pool: float
    international_admin_fee_amount: float  # International admin fee (cross-PRO)
    cultural_deduction_amount: float
    royalty_pool: float
    songs_count: int
    royalty_per_song: float

class RoyaltyCalculationResponse(BaseModel):
    """Response for royalty calculation"""
    performance_id: str
    country: str
    breakdown: RoyaltyBreakdown
    total_royalty: float

class DashboardStatsResponse(BaseModel):
    """Response for dashboard statistics"""
    total_shows: int
    total_shows_period: str  # e.g., "This quarter", "This month"
    cumulative_royalties: float
    cumulative_currency: str
    top_earner_work: Optional[str]
    top_earner_amount: Optional[float]

class MonthlyRoyaltyData(BaseModel):
    """Monthly royalty data point"""
    month: str  # e.g., "Jan", "Feb"
    year: int
    amount: float

class RoyaltiesByTerritoryResponse(BaseModel):
    """Royalties breakdown by territory"""
    territory: str
    amount: float
    percentage: float
    shows_count: int

class RoyaltiesBySongResponse(BaseModel):
    """Royalties breakdown by song/work"""
    song_title: str
    artist: str
    amount: float
    performances_count: int

class DashboardDetailedResponse(BaseModel):
    """Comprehensive dashboard data response"""
    stats: DashboardStatsResponse
    monthly_royalties: List[MonthlyRoyaltyData]
    royalties_by_territory: List[RoyaltiesByTerritoryResponse]
    royalties_by_song: List[RoyaltiesBySongResponse]

