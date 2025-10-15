from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlmodel.ext.asyncio.session import AsyncSession
from app.db.database import get_db
from app.crud.user import (
    authenticate_user, authenticate_user_by_id, update_failed_login_attempt, update_failed_login_attempts_for_all_users, reset_failed_login_attempts, reset_failed_login_attempts_for_all_users,
    get_user_by_email_for_reset, update_user_password, update_user_password_for_all_users,
    check_and_reset_expired_lockout, create_user, get_user_by_email, get_all_users_by_email, get_user_by_id,
    store_verification_code, verify_reset_code, clear_reset_code
)
from app.schemas.auth import UserLogin, Token, PasswordResetConfirm, PasswordResetRequest, AccountSelectionResponse, AccountInfo, AccountLoginRequest, AccountSwitchRequest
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
    - Validates email and password
    - Handles multiple accounts for Publishers/Managers
    - Returns JWT token valid for 24 hours
    """
    
    # Get all users with this email
    users = await get_all_users_by_email(session, user_credentials.email)
    if not users:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    # Filter active users only
    active_users = [user for user in users if user.is_active]
    if not active_users:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account is deactivated. Please contact support for assistance."
        )
    
    # Check for deleted accounts
    for user in active_users:
        if (user.email.startswith("ANON_") or user.full_name.startswith("ANON_") or 
            user.email.startswith("DELETED_") or user.full_name.startswith("DELETED_")):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account has been permanently deleted and cannot be restored. Please create a new account if needed."
            )
    
    # Try to authenticate with each user
    authenticated_user = None
    # Check if ANY user is locked BEFORE attempting authentication
    if active_users:
        for user in active_users:
            if is_account_locked(user.failed_login_attempts, user.last_failed_login, user.account_locked_until):
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Account temporarily locked due to too many failed attempts. Please try again later."
                )

    for user in active_users:
        if await authenticate_user_by_id(session, user.id, user_credentials.password):
            authenticated_user = user
            break
    
    if not authenticated_user:
        # Update failed login attempts for ALL users with this email
        updated_users = await update_failed_login_attempts_for_all_users(session, user_credentials.email)
        
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    # Create access token
    access_token = create_access_token(
        data={
            "user_id": authenticated_user.id, 
            "full_name": authenticated_user.full_name,
            "ipi_number": authenticated_user.ipi_number
        }
    )
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        expires_in=1440 * 60,  
        user_id=str(authenticated_user.id),
        full_name=authenticated_user.full_name,
        ipi_number=authenticated_user.ipi_number
    )

@router.post("/login-with-account-selection", response_model=AccountSelectionResponse)
async def login_with_account_selection(
    user_credentials: UserLogin,
    session: AsyncSession = Depends(get_db)
):
    """
    Login endpoint that returns account selection if multiple accounts exist
    - Returns list of accounts for Publishers/Managers with same email
    - Returns single account for Songwriters/Others
    """
    
    # Get all users with this email
    users = await get_all_users_by_email(session, user_credentials.email)
    if not users:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    # Filter active users only
    active_users = [user for user in users if user.is_active]
    if not active_users:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Account is deactivated. Please contact support for assistance."
            )
    
    # Check for deleted accounts
    for user in active_users:
        if (user.email.startswith("ANON_") or user.full_name.startswith("ANON_") or 
            user.email.startswith("DELETED_") or user.full_name.startswith("DELETED_")):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account has been permanently deleted and cannot be restored. Please create a new account if needed."
            )
    
    # Check if ANY user is locked BEFORE attempting authentication
    for user in active_users:
        if is_account_locked(user.failed_login_attempts, user.last_failed_login, user.account_locked_until):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Account temporarily locked due to too many failed attempts. Please try again later."
            )

    # Try to authenticate with each user
    authenticated_users = []
    password_verified = False
    for user in active_users:
        if await authenticate_user_by_id(session, user.id, user_credentials.password):
            authenticated_users.append(user)
            password_verified = True
    
    # If password is correct, reset failed login attempts for ALL users
    if password_verified:
        # Only reset if lockout has expired for all users
        for user in authenticated_users:
            await check_and_reset_expired_lockout(session, user)
    
    if not authenticated_users:
        # Update failed login attempts for ALL users with this email
        updated_users = await update_failed_login_attempts_for_all_users(session, user_credentials.email)
        
        # Check if any user is locked (use the first one for lockout check)
        if updated_users and is_account_locked(updated_users[0].failed_login_attempts, updated_users[0].last_failed_login, updated_users[0].account_locked_until):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Account temporarily locked due to too many failed attempts. Please try again later."
            )
        
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    # If only one account, return it directly
    if len(authenticated_users) == 1:
        return AccountSelectionResponse(
            requires_account_selection=False,
            accounts=[],
            message="Single account found"
        )
    
    # Multiple accounts - return account selection
    accounts = []
    for user in authenticated_users:
        accounts.append(AccountInfo(
            user_id=user.id,
            full_name=user.full_name,
            user_type=user.user_type,
            artist_band_name=user.artist_band_name
        ))
    
    return AccountSelectionResponse(
        requires_account_selection=True,
        accounts=accounts,
        message=f"Found {len(accounts)} accounts. Please select one to continue."
    )

@router.post("/login-with-specific-account", response_model=Token)
async def login_with_specific_account(
    account_request: AccountLoginRequest,
    session: AsyncSession = Depends(get_db)
):
    """
    Login with a specific account ID
    - Used after account selection
    - Returns JWT token for the selected account
    """
    
    # Get the specific user
    user = await get_user_by_id(session, account_request.user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid account"
        )
    
    # Verify email matches
    if user.email != account_request.email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid account"
        )
    
    # Check if user is active
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account is deactivated. Please contact support for assistance."
        )
    
    # Check for deleted accounts
    if (user.email.startswith("ANON_") or user.full_name.startswith("ANON_") or 
        user.email.startswith("DELETED_") or user.full_name.startswith("DELETED_")):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been permanently deleted and cannot be restored. Please create a new account if needed."
        )
    
    # Check if user is locked BEFORE attempting authentication
    if is_account_locked(user.failed_login_attempts, user.last_failed_login, user.account_locked_until):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account temporarily locked due to too many failed attempts. Please try again later."
        )
    
    # Authenticate user
    authenticated_user = await authenticate_user_by_id(session, account_request.user_id, account_request.password)
    if not authenticated_user:
        # Update failed login attempts for ALL users with this email
        updated_users = await update_failed_login_attempts_for_all_users(session, user.email)
   
        # Check if any user is locked (use the first one for lockout check)
        if updated_users and is_account_locked(updated_users[0].failed_login_attempts, updated_users[0].last_failed_login, updated_users[0].account_locked_until):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Account temporarily locked due to too many failed attempts. Please try again later."
            )
        
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid password"
        )
    
    # Only reset if lockout has expired
    await check_and_reset_expired_lockout(session, authenticated_user)
    
    # Create access token
    access_token = create_access_token(
        data={
            "user_id": authenticated_user.id, 
            "full_name": authenticated_user.full_name,
            "ipi_number": authenticated_user.ipi_number
        }
    )
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        expires_in=1440 * 60,  
        user_id=str(authenticated_user.id),
        full_name=authenticated_user.full_name,
        ipi_number=authenticated_user.ipi_number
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
    
    # Get users by email (check if any user exists with this email)
    users = await get_all_users_by_email(session, reset_request.email)
    if not users:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Use the first user for email sending (all users have the same email)
    user = users[0]
    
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
        user.full_name,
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
    
    # Get users by email (check if any user exists with this email)
    users = await get_all_users_by_email(session, reset_data.email)
    if not users:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Use the first user for verification (all users have the same email)
    user = users[0]
    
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
    
    # Update password for ALL users with this email and clear reset code
    await update_user_password_for_all_users(session, user.email, reset_data.new_password)
    await clear_reset_code(session, user)
    await reset_failed_login_attempts_for_all_users(session, user.email)
    
    return {"message": "Password reset successfully for all accounts. Account lockout cleared for all accounts."}

@router.post("/switch-account", response_model=Token)
async def switch_account(
    switch_request: AccountSwitchRequest,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """
    Switch to a different account without password verification
    - User must be authenticated
    - Target account must be associated with the same email
    - Returns new JWT token for the target account
    """
    
    # Get the target user
    target_user = await get_user_by_id(session, switch_request.target_user_id)
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Target account not found"
        )
    
    # Verify that the target account has the same email as current user
    if target_user.email != current_user.email:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot switch to account with different email"
        )
    
    # Check if target user is active
    if not target_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Target account is deactivated"
        )
    
    # Check for deleted accounts
    if (target_user.email.startswith("ANON_") or target_user.full_name.startswith("ANON_") or 
        target_user.email.startswith("DELETED_") or target_user.full_name.startswith("DELETED_")):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Target account has been permanently deleted"
        )
    
    # Create new access token for the target account
    access_token = create_access_token(
        data={"user_id": target_user.id, "full_name": target_user.full_name}
    )
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        expires_in=1440 * 60,  
        user_id=str(target_user.id),
        full_name=target_user.full_name
    )

@router.post("/logout")
async def logout():
    """
    Logout endpoint (client-side token removal)
    - In a stateless JWT system, logout is primarily client-side
    - Could be extended with token blacklisting if needed
    """
    return {"message": "Logged out successfully"}
