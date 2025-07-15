from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlmodel.ext.asyncio.session import AsyncSession
from app.db.database import get_db
from app.crud.user import create_user, get_user_by_email, get_user_by_username, get_all_users
from app.schemas.user import UserSignup, UserResponse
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
    
    existing_user = await get_user_by_email(session, user_data.email)
    if existing_user:
        validation_errors.append("Email already registered")
    
    # Check if username already exists
    existing_username = await get_user_by_username(session, user_data.username)
    if existing_username:
        validation_errors.append("Username already taken")
    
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
        user.username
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
        "message": f"Welcome to your dashboard, {current_user.username}!",
        "user_id": current_user.id,
        "verified": current_user.verified.value,
        "created_at": current_user.created_at
    } 