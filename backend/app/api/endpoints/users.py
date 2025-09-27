from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlmodel.ext.asyncio.session import AsyncSession
from app.db.database import get_db
from app.crud.user import create_user, get_user_by_email, get_all_users, get_all_users_by_email
from app.schemas.user import UserSignup, UserResponse
from app.schemas.auth import AccountInfo
from app.crud.dependencies import get_current_user
from app.models.user import User
from app.services.email_service import send_welcome_email
from typing import List

router = APIRouter()

@router.post("/signup", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def signup_user(
    user_data: UserSignup,
    background_tasks: BackgroundTasks,
    session: AsyncSession = Depends(get_db)
):
    """Sign up a new user"""
    
    # Collect all validation errors
    validation_errors = []
    
    # Check for existing users with this email
    existing_users = await get_all_users_by_email(session, user_data.email)
    
    if existing_users:
        # For Songwriter and Other: only one account per email allowed
        if user_data.user_type.value in ["Songwriter", "Other"]:
            existing_user_type = existing_users[0].user_type.value
            validation_errors.append(f"Email already registered as {existing_user_type}")
        else:
            # For Publisher/Manager: check if there's a different user type
            for existing_user in existing_users:
                if existing_user.user_type != user_data.user_type:
                    validation_errors.append(f"Email already registered as {existing_user.user_type.value}. Cannot create {user_data.user_type.value} account with the same email.")
                    break
    
    # Check if terms were accepted
    if not user_data.terms_accepted:
        validation_errors.append("You must accept the terms of service to create an account")
    
    # If there are any validation errors, raise them all together
    if validation_errors:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"errors": validation_errors}
        )
    
    # Create the user
    user = await create_user(session, user_data)
    
    # Send welcome email in background
    background_tasks.add_task(
        send_welcome_email,
        user.email,
        user.full_name
    )
    
    return user

@router.get("/all-users", response_model=List[UserResponse])
async def get_users(session: AsyncSession = Depends(get_db)):
    """Get all users"""
    users = await get_all_users(session)
    return users 



@router.get("/me", response_model=UserResponse)
async def get_current_user_profile(current_user: User = Depends(get_current_user)):
    """Get current user's profile (protected endpoint)"""
    return current_user

@router.get("/dashboard")
async def get_dashboard(current_user: User = Depends(get_current_user)):
    """Get user dashboard data (protected endpoint example)"""
    return {
        "message": f"Welcome to your dashboard, {current_user.full_name}!",
        "user_id": current_user.id,
        "verified": current_user.verified.value,
        "created_at": current_user.created_at
    }

@router.get("/accounts", response_model=List[AccountInfo])
async def get_user_accounts(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """Get all accounts associated with the current user's email"""
    
    # Get all users with the same email
    users = await get_all_users_by_email(session, current_user.email)
    
    # Filter active users only
    active_users = [user for user in users if user.is_active]
    
    # Convert to AccountInfo format
    accounts = []
    for user in active_users:
        accounts.append(AccountInfo(
            user_id=user.id,
            full_name=user.full_name,
            user_type=user.user_type,
            artist_band_name=user.artist_band_name
        ))
    
    return accounts 