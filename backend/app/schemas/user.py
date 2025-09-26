from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional
from datetime import datetime
from app.models.user import CollectionSociety, VerificationStatus, UserType
from app.core.security import validate_password_strength

class UserSignup(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=100, description="Full name (required)")
    user_type: UserType = Field(..., description="User type (Songwriter/Manager/Publisher/Other) (required)")
    email: EmailStr = Field(..., max_length=255, description="Email address (required)")
    password: str = Field(..., min_length=8, max_length=255, description="Password (required)")
    dob: str = Field(..., max_length=10, description="Date of birth in YYYY-MM-DD format (required)")
    address: str = Field(..., min_length=1, max_length=255, description="Address (required)")
    
    # Optional fields
    ipi_number: str | None = Field(None, max_length=11, description="IPI number (optional)")
    collection_society: CollectionSociety | None = Field(None, description="Collection society (optional)")
    artist_band_name: str | None = Field(None, max_length=100, description="Artist/band name (optional)")
    terms_accepted: bool = Field(..., description="Terms of service acceptance (required)")
    
    @field_validator('password')
    @classmethod
    def validate_password(cls, v):
        is_valid, error_message = validate_password_strength(v)
        if not is_valid:
            raise ValueError(error_message)
        return v

class UserResponse(BaseModel):
    # Required fields (always present)
    id: str = Field(description="User ID")
    full_name: str = Field(description="Full name")
    user_type: UserType = Field(description="User type")
    email: str = Field(description="Email address")
    dob: str = Field(description="Date of birth")
    address: str = Field(description="Address")
    verified: VerificationStatus = Field(description="Verification status")
    created_at: datetime = Field(description="Account creation timestamp")
    
    # Optional fields (can be None)
    ipi_number: str | None = Field(None, description="IPI number (optional)")
    collection_society: CollectionSociety | None = Field(None, description="Collection society (optional)")
    artist_band_name: str | None = Field(None, description="Artist/band name (optional)")
    
    # Password is intentionally excluded for security
