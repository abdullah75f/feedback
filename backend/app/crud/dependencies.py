from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlmodel.ext.asyncio.session import AsyncSession
from app.db.database import get_db
from app.core.security import verify_token
from .user import get_user_by_id
from app.schemas.auth import TokenData
from app.models.user import User
from typing import Optional

# HTTP Bearer token scheme
security = HTTPBearer()

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    session: AsyncSession = Depends(get_db)
) -> User:
    """
    Get current authenticated user from JWT token
    Args:
        credentials: HTTP Bearer credentials
        session: Database session
    Returns:
        Current user object
    Raises:
        HTTPException: If token is invalid or user not found
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        # Verify and decode JWT token
        payload = verify_token(credentials.credentials)
        if payload is None:
            raise credentials_exception
        
        user_id = payload.get("user_id")
        full_name = payload.get("full_name")
        
        if user_id is None or full_name is None:
            raise credentials_exception
        
        token_data = TokenData(user_id=str(user_id), full_name=str(full_name))
        
    except Exception:
        raise credentials_exception
    
    # Get user from database
    user = await get_user_by_id(session, str(token_data.user_id))
    if user is None:
        raise credentials_exception
    
    # Check if user is active (includes deleted accounts)
    if not user.is_active:
        # Check if this is a deleted account by looking for deletion markers
        if (user.email.startswith("ANON_") or user.full_name.startswith("ANON_") or 
            user.email.startswith("DELETED_") or user.full_name.startswith("DELETED_")):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account has been permanently deleted. Authentication revoked."
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Account is inactive. Authentication revoked."
            )
    
    return user



async def get_current_verified_user(current_user: User = Depends(get_current_user)) -> User:
    """
    Get current verified user (for endpoints requiring verification)
    Args:
        current_user: Current user from get_current_user
    Returns:
        Current verified user
    Raises:
        HTTPException: If user is not verified
    """
    if current_user.verified.value != "verified":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account not verified"
        )
    return current_user 