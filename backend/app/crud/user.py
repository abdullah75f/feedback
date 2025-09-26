from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession
from app.models.user import User, VerificationStatus
from app.schemas.user import UserSignup
from app.schemas.auth import UserLogin
from app.core.security import hash_password, verify_password, is_account_locked, calculate_lockout_until, is_verification_code_expired
from typing import Optional
from datetime import datetime, timezone

async def create_user(session: AsyncSession, user_data: UserSignup) -> User:
    """Create a new user in the database"""
    user = User(
        full_name=user_data.full_name,
        user_type=user_data.user_type,
        dob=user_data.dob,
        address=user_data.address,
        ipi_number=user_data.ipi_number,
        collection_society=user_data.collection_society,
        artist_band_name=user_data.artist_band_name,
        email=user_data.email,
        password=hash_password(user_data.password),  # Hash the password
        verified=VerificationStatus.VERIFIED  # Explicitly set verification status
    )
    session.add(user)
    await session.commit()
    await session.refresh(user)
    return user

async def get_user_by_email(session: AsyncSession, email: str) -> Optional[User]:
    """Get user by email address"""
    result = await session.exec(select(User).where(User.email == email))
    return result.first()

async def get_all_users_by_email(session: AsyncSession, email: str) -> list[User]:
    """Get all users by email address (for Publishers/Managers with multiple accounts)"""
    result = await session.exec(select(User).where(User.email == email))
    return list(result.all())


async def get_user_by_id(session: AsyncSession, user_id: str) -> Optional[User]:
    """Get user by ID"""
    result = await session.exec(select(User).where(User.id == user_id))
    return result.first()

async def get_all_users(session: AsyncSession) -> list[User]:
    """Get all users"""
    result = await session.exec(select(User))
    return list(result.all()) 

# Authentication Functions
async def authenticate_user(session: AsyncSession, email: str, password: str) -> Optional[User]:
    """
    Authenticate user with email and password
    Args:
        session: Database session
        email: User's email
        password: Plain text password
    Returns:
        User object if authentication successful, None otherwise
    """
    user = await get_user_by_email(session, email)
    if not user:
        return None
    
    if not verify_password(password, user.password):
        return None
    
    return user

async def authenticate_user_by_id(session: AsyncSession, user_id: str, password: str) -> Optional[User]:
    """
    Authenticate user by user ID and password
    Args:
        session: Database session
        user_id: User's ID
        password: Plain text password
    Returns:
        User object if authentication successful, None otherwise
    """
    user = await get_user_by_id(session, user_id)
    if not user:
        return None
    
    if not verify_password(password, user.password):
        return None
    
    return user

async def update_failed_login_attempt(session: AsyncSession, user: User) -> User:
    """
    Update user's failed login attempt count and lockout status
    Args:
        session: Database session
        user: User object
    Returns:
        Updated user object
    """
    user.failed_login_attempts += 1
    user.last_failed_login = datetime.now(timezone.utc).replace(tzinfo=None)
    
    # Lock account if max attempts reached
    from app.core.config import settings
    if user.failed_login_attempts >= settings.MAX_LOGIN_ATTEMPTS:
        user.account_locked_until = calculate_lockout_until().replace(tzinfo=None)
    
    session.add(user)
    await session.commit()
    await session.refresh(user)
    return user

async def reset_failed_login_attempts(session: AsyncSession, user: User) -> User:
    """
    Reset user's failed login attempts after successful login
    Args:
        session: Database session
        user: User object
    Returns:
        Updated user object
    """
    user.failed_login_attempts = 0
    user.last_failed_login = None
    user.account_locked_until = None
    
    session.add(user)
    await session.commit()
    await session.refresh(user)
    return user

async def check_and_reset_expired_lockout(session: AsyncSession, user: User) -> User:
    """
    Check if account lockout has expired and reset if necessary
    Args:
        session: Database session
        user: User object
    Returns:
        Updated user object
    """
    from app.core.security import is_account_locked
    
    # Check if lockout has expired
    if not is_account_locked(user.failed_login_attempts, user.last_failed_login, user.account_locked_until):
        # Lockout has expired, reset the attempts
        user.failed_login_attempts = 0
        user.last_failed_login = None
        user.account_locked_until = None
        
        session.add(user)
        await session.commit()
        await session.refresh(user)
    
    return user

async def update_user_password(session: AsyncSession, user: User, new_password: str) -> User:
    """
    Update user's password
    Args:
        session: Database session
        user: User object
        new_password: New plain text password
    Returns:
        Updated user object
    """
    user.password = hash_password(new_password)
    await session.commit()
    await session.refresh(user)
    return user

async def store_verification_code(session: AsyncSession, email: str, code: str, expires_at: datetime) -> bool:
    """
    Store verification code for password reset
    Args:
        session: Database session
        email: User's email
        code: 6-digit verification code
        expires_at: Expiration timestamp
    Returns:
        True if stored successfully, False if user not found
    """
    user = await get_user_by_email(session, email)
    if not user:
        return False
    
    user.reset_code = code
    user.reset_code_expires = expires_at
    await session.commit()
    return True

async def verify_reset_code(session: AsyncSession, email: str, code: str) -> Optional[User]:
    """
    Verify reset code and return user if valid
    Args:
        session: Database session
        email: User's email
        code: 6-digit verification code
    Returns:
        User object if code is valid, None if invalid/expired
    """
    user = await get_user_by_email(session, email)
    if not user:
        return None
    
    # Check if code matches and is not expired
    if (user.reset_code == code and 
        user.reset_code_expires and 
        not is_verification_code_expired(user.reset_code_expires)):
        return user
    
    return None

async def clear_reset_code(session: AsyncSession, user: User) -> None:
    """
    Clear reset code after successful password reset
    Args:
        session: Database session
        user: User object
    """
    user.reset_code = None
    user.reset_code_expires = None
    await session.commit()

async def get_user_by_email_for_reset(session: AsyncSession, email: str) -> Optional[User]:
    """
    Get user by email for password reset (only active users)
    Args:
        session: Database session
        email: User's email
    Returns:
        User object if found and active, None otherwise
    """
    result = await session.exec(
        select(User).where(User.email == email, User.is_active == True)
    )
    return result.first() 