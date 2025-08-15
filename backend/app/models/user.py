from sqlmodel import SQLModel, Field, Relationship
from typing import Optional, List, Union
from datetime import datetime, timezone
import enum
import uuid
from datetime import timedelta

class CollectionSociety(enum.Enum):
    ASCAP = "ASCAP"
    APRA = "APRA"
    TONO = "TONO"
    PRS = "PRS"
    SACEM = "SACEM"
    GEMA = "GEMA"
    BMI = "BMI"
    SESAC = "SESAC"
    NA = "N/A"
    BUMA = "BUMA"
    SABAM = "SABAM"
    KODA = "KODA"
    TEOSTO = "TEOSTO"
    STIM = "STIM"
    AKM = "AKM"
    ZAIK = "ZAIK"

class VerificationStatus(enum.Enum):
    PENDING = "pending"
    VERIFIED = "verified"
    REJECTED = "rejected"

# I need to know the Optional fields overhere, and the required fields.
class User(SQLModel, table=True):
    id: str | None = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    username: str = Field(max_length=50, unique=True, index=True)
    dob: str = Field(max_length=10)  
    address: str = Field(max_length=255)
    ipi_number: str | None = Field(max_length=11, default=None) 
    collection_society: CollectionSociety | None = Field(default=CollectionSociety.NA)
    artist_band_name: str | None = Field(default=None, max_length=100)
    email: str = Field(max_length=255, unique=True, index=True)
    phone_number: str = Field(max_length=20)
    password: str = Field(max_length=255)  # Hashed password
    verified: VerificationStatus = Field(default=VerificationStatus.PENDING)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
    
    # Authentication fields
    failed_login_attempts: int = Field(default=0)
    last_failed_login: Optional[datetime] = Field(default=None)
    account_locked_until: Optional[datetime] = Field(default=None)
    is_active: bool = Field(default=True)
    
    # Password reset fields
    reset_code: Optional[str] = Field(default=None, max_length=6)
    reset_code_expires: Optional[datetime] = Field(default=None)
    
    # Relationships
    songs: List["Song"] = Relationship(back_populates="user")
    performances: List["Performance"] = Relationship(back_populates="user")
    # live_sessions relationship removed