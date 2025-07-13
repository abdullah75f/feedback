from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel.ext.asyncio.session import AsyncSession
from app.db.database import get_db
from app.crud.user import create_user, get_user_by_email, get_user_by_username, get_all_users
from app.schemas.user import UserSignup, UserResponse
from typing import List

router = APIRouter()

@router.post("/signup", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def signup_user(
    user_data: UserSignup,
    session: AsyncSession = Depends(get_db)
):
    """Sign up a new user"""
    
    # Collect all validation errors
    validation_errors = []
    
    # Check if email already exists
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
    return user

@router.get("/", response_model=List[UserResponse])
async def get_users(session: AsyncSession = Depends(get_db)):
    """Get all users"""
    users = await get_all_users(session)
    return users 