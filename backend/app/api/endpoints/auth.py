from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks, Request
from fastapi.responses import RedirectResponse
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
import httpx
import json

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

@router.get("/google/url")
async def get_google_auth_url():
    """
    Get Google OAuth URL for frontend to redirect to
    """
    google_auth_url = f"https://accounts.google.com/o/oauth2/v2/auth"
    params = {
        "client_id": settings.GOOGLE_CLIENT_ID,
        "redirect_uri": settings.GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "offline",
        "prompt": "consent"
    }
    
    # Build URL with parameters
    param_string = "&".join([f"{k}={v}" for k, v in params.items()])
    full_url = f"{google_auth_url}?{param_string}"
    
    return {"auth_url": full_url}

@router.post("/google/callback")
async def google_auth_callback(
    request: Request,
    session: AsyncSession = Depends(get_db)
):
    """
    Handle Google OAuth callback
    - Receives authorization code from Google
    - Exchanges code for access token
    - Gets user info from Google
    - Creates or logs in user
    """
    try:
        # Get the authorization code from request body
        body = await request.json()
        code = body.get("code")
        
        if not code:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Authorization code is required"
            )
        
        # Exchange code for access token
        token_url = "https://oauth2.googleapis.com/token"
        token_data = {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "code": code,
            "grant_type": "authorization_code",
            "redirect_uri": settings.GOOGLE_REDIRECT_URI
        }
        
        async with httpx.AsyncClient() as client:
            token_response = await client.post(token_url, data=token_data)
            token_response.raise_for_status()
            token_info = token_response.json()
        
        access_token = token_info.get("access_token")
        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to get access token from Google"
            )
        
        # Get user info from Google
        user_info_url = "https://www.googleapis.com/oauth2/v2/userinfo"
        headers = {"Authorization": f"Bearer {access_token}"}
        
        async with httpx.AsyncClient() as client:
            user_response = await client.get(user_info_url, headers=headers)
            user_response.raise_for_status()
            user_info = user_response.json()
        
        # Extract user data
        google_id = user_info.get("id")
        email = user_info.get("email")
        name = user_info.get("name", "")
        given_name = user_info.get("given_name", "")
        family_name = user_info.get("family_name", "")
        
        if not email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email not provided by Google"
            )
        
        # Check if user already exists
        existing_user = await get_user_by_email(session, email)
        
        if existing_user:
            # Check if the existing user account is deleted
            if not existing_user.is_active:
                if (existing_user.email.startswith("ANON_") or existing_user.username.startswith("ANON_") or 
                    existing_user.email.startswith("DELETED_") or existing_user.username.startswith("DELETED_")):
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="This account has been permanently deleted and cannot be restored. Please create a new account if needed."
                    )
                else:
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Account is deactivated. Please contact support for assistance."
                    )
            
            # User exists and is active, log them in
            user = existing_user
        else:
            # Create new user
            username = email.split("@")[0]  # Use email prefix as username
            # Ensure username is unique
            counter = 1
            original_username = username
            while await get_user_by_username(session, username):
                username = f"{original_username}{counter}"
                counter += 1
            
            # Create user data
            user_data = UserSignup(
                username=username,
                email=email,
                password=hash_password(f"google_{google_id}"),  # Generate a secure password
                dob="1900-01-01",  # Default date
                address="Not provided",  # Default address for Google users
                phone_number="Not provided",  # Default phone for Google users
                ipi_number=None,
                collection_society=None,
                artist_band_name=None
            )
            
            user = await create_user(session, user_data)
        
        # Create JWT token
        access_token = create_access_token(
            data={"user_id": user.id, "username": user.username}
        )
        
        return Token(
            access_token=access_token,
            token_type="bearer",
            expires_in=1440 * 60,
            user_id=str(user.id),
            username=user.username
        )
        
    except httpx.HTTPStatusError as e:
        logger.error(f"HTTP error during Google OAuth: {e}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to authenticate with Google"
        )
    except Exception as e:
        logger.error(f"Error during Google OAuth: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error during Google authentication"
        )

@router.get("/google/callback")
async def google_callback_get(request: Request):
    """
    Handle the initial GET request from Google OAuth callback
    - Google sends the authorization code as a GET request with query parameters
    - This endpoint redirects to the frontend with the code
    """
    code = request.query_params.get("code")
    if not code:
        return {"error": "No authorization code provided"}, 400
    
    # Redirect to frontend with the authorization code
    # The frontend will then POST this code to /api/auth/google/callback
    from app.core.config import settings
    frontend_url = f"{settings.FRONTEND_URL}/auth/google/callback"
    redirect_url = f"{frontend_url}?code={code}"
    
    return RedirectResponse(url=redirect_url) 