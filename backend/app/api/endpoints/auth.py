from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlmodel.ext.asyncio.session import AsyncSession
from app.db.database import get_db
from app.crud.user import (
    authenticate_user, update_failed_login_attempt, reset_failed_login_attempts,
    get_user_by_email_for_reset, update_user_password, get_user_by_username,
    check_and_reset_expired_lockout
)
from app.schemas.auth import UserLogin, Token, PasswordResetConfirm
from app.core.security import (
    create_access_token, generate_password_reset_token, verify_password_reset_token,
    is_account_locked, validate_password_strength
)
from app.services.email_service import send_password_reset_email
from app.models.user import User
from app.crud.dependencies import get_current_user
from datetime import timedelta
import logging

logger = logging.getLogger(__name__)
router = APIRouter()

@router.post("/login", response_model=Token)
async def login(
    user_credentials: UserLogin,
    session: AsyncSession = Depends(get_db)
):
    """
    Authenticate user and return JWT token
    - Validates username and password
    - Handles account lockouts after 3 failed attempts
    - Returns JWT token valid for 24 hours
    """
    
    # Get user from database
    user = await get_user_by_username(session, user_credentials.username)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )
    
    # Check if user is active
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account is deactivated"
        )
    
    # Authenticate user
    authenticated_user = await authenticate_user(session, user_credentials.username, user_credentials.password)
    if not authenticated_user:
   
        updated_user = await update_failed_login_attempt(session, user)

        if is_account_locked(updated_user.failed_login_attempts, updated_user.last_failed_login, updated_user.account_locked_until):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Account temporarily locked due to too many failed attempts. Please try again later."
            )
        
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )
    
    await reset_failed_login_attempts(session, authenticated_user)
    
    # Create access token
    access_token = create_access_token(
        data={"user_id": authenticated_user.id, "username": authenticated_user.username}
    )
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        expires_in=1440 * 60,  
        user_id=str(authenticated_user.id),
        username=authenticated_user.username
    )

@router.post("/forgot-password")
async def forgot_password(
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """
    Send password reset email to authenticated user
    - Requires JWT authentication
    - Generates secure JWT reset token
    - Sends email with reset link
    """
    

    reset_token = generate_password_reset_token(current_user.email)
    

    background_tasks.add_task(
        send_password_reset_email,
        current_user.email,
        current_user.username,
        reset_token
    )
    
    return {"message": "Password reset link has been sent to your email."}

@router.post("/reset-password")
async def reset_password(
    reset_data: PasswordResetConfirm,
    session: AsyncSession = Depends(get_db)
):
    """
    Reset password using JWT token from email
    - Validates JWT reset token (cryptographic verification)
    - Validates new password strength
    - Updates user password
    """
    

    is_valid, error_message = validate_password_strength(reset_data.new_password)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=error_message
        )

    email = verify_password_reset_token(reset_data.token)
    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset token"
        )
    

    user = await get_user_by_email_for_reset(session, email)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset token"
        )
    

    await update_user_password(session, user, reset_data.new_password)
    await reset_failed_login_attempts(session, user)
    
    return {"message": "Password reset successfully. Account lockout cleared."}

@router.post("/logout")
async def logout():
    """
    Logout endpoint (client-side token removal)
    - In a stateless JWT system, logout is primarily client-side
    - Could be extended with token blacklisting if needed
    """
    return {"message": "Logged out successfully"} 