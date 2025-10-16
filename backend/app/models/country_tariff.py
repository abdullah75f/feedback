from sqlmodel import SQLModel, Field
from typing import Optional
from decimal import Decimal

class CountryTariff(SQLModel, table=True):
    """Country-specific tariff and fee information for royalty calculations"""
    __tablename__ = "country_tariff"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    country: str = Field(max_length=100)  # Country name
    country_code: str = Field(max_length=2)  # 2-letter country code (e.g., GB, DE)
    pro: str = Field(max_length=50)  # Performance Rights Organization (e.g., PRS, GEMA)
    tariff_name: str = Field(max_length=100)  # Tariff name (e.g., LP (Popular Music), Festivals)
    tariff_condition_capacity: Optional[str] = Field(max_length=50, default=None)  # Capacity condition (e.g., 0-2000)
    tariff_condition_revenue: Optional[str] = Field(max_length=50, default=None)  # Revenue condition
    tariff_amount: Decimal = Field(default=Decimal("0.0"))  # Tariff percentage (e.g., 4.20 for 4.20%)
    cultural_deduction: Decimal = Field(default=Decimal("0.0"))  # Cultural deduction percentage
    pro_admin_fee: Decimal = Field(default=Decimal("0.0"))  # PRO admin fee percentage (e.g., 23.00 for 23%)
    international_admin_fee: Optional[str] = Field(max_length=50, default=None)  # International admin fee reference
    max_admin_charge: Optional[str] = Field(max_length=50, default=None)  # Maximum admin charge cap
    headliner: Decimal = Field(default=Decimal("100.0"))  # Headliner percentage (e.g., 80.00 for 80%)
    support: Decimal = Field(default=Decimal("0.0"))  # Support act percentage (e.g., 20.00 for 20%)
    
    class Config:
        json_schema_extra = {
            "example": {
                "country": "United Kingdom",
                "country_code": "GB",
                "pro": "PRS",
                "tariff_name": "LP (Popular Music)",
                "tariff_amount": 4.20,
                "pro_admin_fee": 23.00,
                "cultural_deduction": 0.00,
                "headliner": 80.00,
                "support": 20.00
            }
        }

