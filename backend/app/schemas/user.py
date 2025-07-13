from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional
from datetime import datetime
from app.models.user import CollectionSociety, VerificationStatus
from app.core.security import validate_password_strength

class UserSignup(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    dob: str = Field(..., max_length=10)  
    address: str = Field(..., min_length=1, max_length=255)
    ipi_number: Optional[str] = Field(None, max_length=11)
    collection_society: CollectionSociety = Field(default=CollectionSociety.NA)
    artist_band_name: Optional[str] = Field(None, max_length=100)
    email: EmailStr = Field(..., max_length=255)
    phone_number: Optional[str] = Field(None, max_length=20)
    password: str = Field(..., min_length=8, max_length=255)
    
    @field_validator('password')
    @classmethod
    def validate_password(cls, v):
        is_valid, error_message = validate_password_strength(v)
        if not is_valid:
            raise ValueError(error_message)
        return v

class UserResponse(BaseModel):
    id: str
    username: str
    dob: str
    address: str
    ipi_number: Optional[str]
    collection_society: CollectionSociety
    artist_band_name: Optional[str]
    email: str
    phone_number: Optional[str]
    verified: VerificationStatus
    created_at: datetime
    # Password is intentionally excluded for security 