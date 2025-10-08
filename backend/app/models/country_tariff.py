from sqlmodel import SQLModel, Field
from typing import Optional

class CountryTariff(SQLModel, table=True):
    """Country-specific tariff and fee information for royalty calculations"""
    __tablename__ = "country_tariff"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    country: str = Field(max_length=100, index=True, unique=True)  # Country name or code
    pro: Optional[str] = Field(max_length=255, default=None)  # Performance Rights Organization
    admin_rate: float = Field(default=0.0)  # Admin fee as decimal (e.g., 0.15 for 15%)
    maximum_charge: Optional[float] = Field(default=None)  # Maximum charge cap if any
    cultural_deduction: float = Field(default=0.0)  # Cultural deduction as decimal
    tariff_rate: float = Field(default=0.0)  # Tariff rate as decimal
    
    class Config:
        json_schema_extra = {
            "example": {
                "country": "United Kingdom",
                "pro": "PRS for Music",
                "admin_rate": 0.15,
                "maximum_charge": 5000.0,
                "cultural_deduction": 0.10,
                "tariff_rate": 0.035
            }
        }

