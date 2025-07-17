from passlib.context import CryptContext
import re
from typing import Tuple, Optional
from datetime import datetime, timedelta, timezone
from jose import JWTError, jwt
from app.core.config import settings
import secrets

# Password hashing context using Argon2id
pwd_context = CryptContext(schemes=["argon2"], deprecated="auto")


def hash_password(password: str) -> str:
    """Hash a password using Argon2id"""
    return pwd_context.hash(password)

def verify_password(plain_password:str, hashed_password:str) -> bool:
    """Verify a password against its hash"""
    return pwd_context.verify(plain_password, hashed_password)

def validate_password_strength(password: str) -> Tuple[bool, str]:
    """
    Validate password strength
    Returns: (is_valid, error_message)
    
    Password Requirements:
    1. Minimum 8 characters long
    2. At least one uppercase letter (A-Z)
    3. At least one lowercase letter (a-z) 
    4. At least one number (0-9)
    5. At least one special character: !@#$%^&*(),.?":{}|<>
    6. Cannot be common passwords like "password", "123456", "admin", etc.
    """
    if len(password) < 8:
        return False, "Password must be at least 8 characters long"
    
    if not re.search(r"[A-Z]", password):
        return False, "Password must contain at least one uppercase letter"
    
    if not re.search(r"[a-z]", password):
        return False, "Password must contain at least one lowercase letter"
    
    if not re.search(r"\d", password):
        return False, "Password must contain at least one number"
    
    if not re.search(r"[!@#$%^&*(),.?\":{}|<>]", password):
        return False, "Password must contain at least one special character"
    
    # Check for common passwords (basic check)
    common_passwords = [
        "password", "123456", "123456789", "qwerty", "abc123",
        "password123", "admin"
    ]
    
    if password.lower() in common_passwords:
        return False, "Password is too common, please choose a stronger password"
    
    return True, "Password is strong" 


# JWT Token Functions
def create_access_token(data:dict) -> str:
    """
       Create a JWT access token
    Args:
        data: Dictionary containing user data (user_id, username)
    Returns:
        JWT token string
    """
    to_encode= data.copy()

    expire = datetime.now(timezone.utc) + timedelta(settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    to_encode.update({"exp": expire})

    encoded_jwt = jwt.encode(to_encode,settings.SECRET_KEY,algorithm=settings.ALGORITHM)

    return encoded_jwt
    


def verify_token(token: str) -> Optional[dict]:
    """
    Verify and decode a JWT token
    Args:
        token: JWT token string
    Returns:
        Decoded token data or None if invalid
    """
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload
    except JWTError:
        return None

# Password Reset Token Functions
def generate_password_reset_token(email: str) -> str:
    """
    Generate a secure JWT-based password reset token
    Args:
        email: User's email address
    Returns:
        Secure JWT token string with embedded email and expiration
    """
    payload = {
        "email": email,
        "type": "password_reset",
        "exp": datetime.now(timezone.utc) + timedelta(minutes=settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES)
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

def verify_password_reset_token(token: str) -> Optional[str]:
    """
    verify password reset token and extract email
    Args:
        token: Reset token to verify
    Returns:
        Email if token is valid, None if invalid/expired
    """
    try:
        # Decode and verify JWT token
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        
        # Check if it's a password reset token
        if payload.get("type") != "password_reset":
            return None
        
        # Return the email
        return payload.get("email")
        
    except JWTError:
        return None

# 6-Digit Verification Code Functions
def generate_verification_code() -> str:
    """
    Generate a random 6-digit verification code
    Returns:
        6-digit string code
    """
    return str(secrets.randbelow(1000000)).zfill(6)

def is_verification_code_expired(expires_at: datetime) -> bool:
    """
    Check if verification code has expired
    Args:
        expires_at: Expiration timestamp
    Returns:
        True if expired, False if still valid
    """
    current_time = datetime.now(timezone.utc)
    # Convert timezone-naive datetime to timezone-aware for comparison
    if expires_at.tzinfo is None:
        expires_at_aware = expires_at.replace(tzinfo=timezone.utc)
    else:
        expires_at_aware = expires_at
    
    return current_time > expires_at_aware

# Account Lockout Functions
def is_account_locked(failed_attempts: int, last_failed_login: Optional[datetime], 
                     account_locked_until: Optional[datetime]) -> bool:
    """
    Check if an account is locked due to too many failed login attempts
    
    Args:
        failed_attempts: Number of failed login attempts
        last_failed_login: Timestamp of last failed login (can be None)
        account_locked_until: Timestamp until account is locked (can be None)
    Returns:
        True if account is locked, False otherwise
    """
    current_time = datetime.now(timezone.utc)
    
    # If account is explicitly locked with a timestamp, check if lockout period is still active
    if account_locked_until:
        # Convert timezone-naive datetime to timezone-aware for comparison
        if account_locked_until.tzinfo is None:
            account_locked_until_aware = account_locked_until.replace(tzinfo=timezone.utc)
        else:
            account_locked_until_aware = account_locked_until
        
        # If current time is before lockout end time, account is still locked
        if current_time < account_locked_until_aware:
            return True
        # If lockout period has expired, account is no longer locked
        else:
            return False
    
    # If no explicit lockout timestamp, check if failed attempts exceed threshold
    return failed_attempts >= settings.MAX_LOGIN_ATTEMPTS

def calculate_lockout_until() -> datetime:
    """
    Calculate when the account lockout should end
    
    Returns:
        Timestamp when lockout ends (current time + lockout duration)
    """
    return datetime.now(timezone.utc) + timedelta(minutes=settings.LOCKOUT_DURATION_MINUTES)

