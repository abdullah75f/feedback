from pydantic import BaseModel, Field
from typing import Optional

class UserLogin(BaseModel):
    username: str = Field(..., min_length=1, max_length=50)
    password: str = Field(..., min_length=1)

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds
    user_id: str
    username: str

class TokenData(BaseModel):
    user_id: Optional[str] = None
    username: Optional[str] = None

class PasswordResetRequest(BaseModel):
    # No fields needed - token will be extracted from Authorization header
    pass

class PasswordReset(BaseModel):
    email: str = Field(..., description="Email address")
    code: str = Field(..., min_length=6, max_length=6, description="6-digit verification code")
    new_password: str = Field(..., min_length=8, max_length=255)

class PasswordResetConfirm(BaseModel):
    code: str = Field(..., min_length=6, max_length=6, description="6-digit verification code")
    new_password: str = Field(..., min_length=8, max_length=255) 