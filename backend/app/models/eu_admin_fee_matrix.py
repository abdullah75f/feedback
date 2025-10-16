from sqlmodel import SQLModel, Field
from typing import Optional
from decimal import Decimal

class EUAdminFeeMatrix(SQLModel, table=True):
    """International admin fee matrix for cross-PRO calculations"""
    __tablename__ = "eu_admin_fee_matrix"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    row_pro: str = Field(max_length=50)  # User's PRO (e.g., APRA, PRS_UK)
    
    # Column for each PRO (fees when playing in their territory)
    prs_uk: Optional[Decimal] = Field(default=None)
    ascap: Optional[Decimal] = Field(default=None)
    bmi: Optional[Decimal] = Field(default=None)
    apra_amcos: Optional[Decimal] = Field(default=None)
    imro_ireland: Optional[Decimal] = Field(default=None)
    sacem_france: Optional[Decimal] = Field(default=None)
    gema_germany: Optional[Decimal] = Field(default=None)
    siae_italy: Optional[Decimal] = Field(default=None)
    buma_stemra_netherlands: Optional[Decimal] = Field(default=None)
    sabam_belgium: Optional[Decimal] = Field(default=None)
    suisa_switzerland: Optional[Decimal] = Field(default=None)
    akm_austria: Optional[Decimal] = Field(default=None)
    koda_denmark: Optional[Decimal] = Field(default=None)
    stim_sweden: Optional[Decimal] = Field(default=None)
    teosto_finland: Optional[Decimal] = Field(default=None)
    tono_norway: Optional[Decimal] = Field(default=None)
    stef_iceland: Optional[Decimal] = Field(default=None)
    sgae_spain: Optional[Decimal] = Field(default=None)
    spa_portugal: Optional[Decimal] = Field(default=None)
    zaiks_poland: Optional[Decimal] = Field(default=None)
    autodia_greece: Optional[Decimal] = Field(default=None)
    osa_czech_republic: Optional[Decimal] = Field(default=None)
    soza_slovakia: Optional[Decimal] = Field(default=None)
    artisjus_hungary: Optional[Decimal] = Field(default=None)
    hds_zamp_croatia: Optional[Decimal] = Field(default=None)
    sazas_slovenia: Optional[Decimal] = Field(default=None)
    
    class Config:
        json_schema_extra = {
            "example": {
                "row_pro": "APRA",
                "prs_uk": 8.00,
                "ascap": 0.00,
                "bmi": 4.00,
                "apra_amcos": 2.00
            }
        }

