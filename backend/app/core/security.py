from passlib.context import CryptContext
import re
from typing import Tuple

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