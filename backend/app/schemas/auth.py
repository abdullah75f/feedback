from pydantic import BaseModel, Field
from typing import Optional, List
from app.models.user import UserType

class UserLogin(BaseModel):
    email: str = Field(..., min_length=1, max_length=255)
    password: str = Field(..., min_length=1)

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds
    user_id: str
    full_name: str
    ipi_number: Optional[str] = None

class TokenData(BaseModel):
    user_id: Optional[str] = None
    full_name: Optional[str] = None

class PasswordResetRequest(BaseModel):
    email: str = Field(..., description="Email address")

class PasswordResetConfirm(BaseModel):
    email: str = Field(..., description="Email address")
    code: str = Field(..., min_length=6, max_length=6, description="6-digit verification code")
    new_password: str = Field(..., min_length=8, max_length=255)

class AccountInfo(BaseModel):
    user_id: str
    full_name: str
    user_type: UserType
    artist_band_name: Optional[str] = None

class AccountSelectionResponse(BaseModel):
    requires_account_selection: bool
    accounts: List[AccountInfo] = []
    message: str

class AccountLoginRequest(BaseModel):
    user_id: str = Field(..., description="User ID to login with")
    email: str = Field(..., description="Email address")
    password: str = Field(..., description="Password")

class AccountSwitchRequest(BaseModel):
    target_user_id: str = Field(..., description="Target user ID to switch to") 