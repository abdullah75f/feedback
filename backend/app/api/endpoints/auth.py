from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlmodel.ext.asyncio.session import AsyncSession
from app.db.database import get_db
from app.crud.user import (
    authenticate_user, update_failed_login_attempt, reset_failed_login_attempts,
    get_user_by_email_for_reset, update_user_password, get_user_by_username,
    check_and_reset_expired_lockout, create_user, get_user_by_email,
    store_verification_code, verify_reset_code, clear_reset_code
)
from app.schemas.auth import UserLogin, Token, PasswordResetConfirm, PasswordResetRequest
from app.schemas.user import UserSignup
from app.core.security import (
    create_access_token, generate_password_reset_token, verify_password_reset_token,
    is_account_locked, validate_password_strength, hash_password,
    generate_verification_code
)
from app.services.email_service import send_password_reset_email
from app.models.user import User
from app.crud.dependencies import get_current_user
from app.core.config import settings
from datetime import timedelta, datetime, timezone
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
    user = await get_user_by_email(session, user_credentials.email)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    # Check if user is active (includes deleted accounts)
    if not user.is_active:
        # Check if this is a deleted account by looking for deletion markers
        if (user.email.startswith("ANON_") or user.username.startswith("ANON_") or 
            user.email.startswith("DELETED_") or user.username.startswith("DELETED_")):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account has been permanently deleted and cannot be restored. Please create a new account if needed."
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Account is deactivated. Please contact support for assistance."
            )
    
    # Authenticate user
    authenticated_user = await authenticate_user(session, user_credentials.email, user_credentials.password)
    if not authenticated_user:
   
        updated_user = await update_failed_login_attempt(session, user)

        if is_account_locked(updated_user.failed_login_attempts, updated_user.last_failed_login, updated_user.account_locked_until):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Account temporarily locked due to too many failed attempts. Please try again later."
            )
        
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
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
    reset_request: PasswordResetRequest,
    background_tasks: BackgroundTasks,
    session: AsyncSession = Depends(get_db)
):
    """
    Send password reset email with 6-digit verification code
    - Accepts email in request body
    - Generates 6-digit verification code
    - Sends email with code
    """
    
    # Get user by email
    user = await get_user_by_email(session, reset_request.email)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Generate 6-digit verification code
    verification_code = generate_verification_code()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES)
    # Convert to timezone-naive datetime for database storage
    expires_at = expires_at.replace(tzinfo=None)
    
    # Store verification code in database
    success = await store_verification_code(session, user.email, verification_code, expires_at)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to store verification code"
        )
    
    # Send email with verification code
    background_tasks.add_task(
        send_password_reset_email,
        user.email,
        user.username,
        verification_code
    )
    
    return {"message": "Verification code has been sent to your email."}

@router.post("/reset-password")
async def reset_password(
    reset_data: PasswordResetConfirm,
    session: AsyncSession = Depends(get_db)
):
    """
    Reset password using 6-digit verification code
    - Accepts email in request body
    - Validates 6-digit verification code
    - Validates new password strength
    - Updates user password
    """
    
    # Get user by email
    user = await get_user_by_email(session, reset_data.email)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Validate password strength
    is_valid, error_message = validate_password_strength(reset_data.new_password)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=error_message
        )

    # Verify the 6-digit code
    user = await verify_reset_code(session, user.email, reset_data.code)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification code"
        )
    
    # Update password and clear reset code
    await update_user_password(session, user, reset_data.new_password)
    await clear_reset_code(session, user)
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
