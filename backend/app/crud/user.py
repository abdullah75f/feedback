from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession
from app.models.user import User, VerificationStatus
from app.schemas.user import UserSignup
from app.core.security import hash_password
from typing import Optional

async def create_user(session: AsyncSession, user_data: UserSignup) -> User:
    """Create a new user in the database"""
    user = User(
        username=user_data.username,
        dob=user_data.dob,
        address=user_data.address,
        ipi_number=user_data.ipi_number,
        collection_society=user_data.collection_society,
        artist_band_name=user_data.artist_band_name,
        email=user_data.email,
        phone_number=user_data.phone_number,
        password=hash_password(user_data.password),  # Hash the password
        verified=VerificationStatus.PENDING  # Explicitly set verification status
    )
    session.add(user)
    await session.commit()
    await session.refresh(user)
    return user

async def get_user_by_email(session: AsyncSession, email: str) -> Optional[User]:
    """Get user by email address"""
    result = await session.exec(select(User).where(User.email == email))
    return result.first()

async def get_user_by_username(session: AsyncSession, username: str) -> Optional[User]:
    """Get user by username"""
    result = await session.exec(select(User).where(User.username == username))
    return result.first()

async def get_user_by_id(session: AsyncSession, user_id: str) -> Optional[User]:
    """Get user by ID"""
    result = await session.exec(select(User).where(User.id == user_id))
    return result.first()

async def get_all_users(session: AsyncSession) -> list[User]:
    """Get all users"""
    result = await session.exec(select(User))
    return list(result.all()) 