from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select, update, delete
from typing import List, Optional
from app.models.live_session import LiveSession, LiveSessionStatus
from app.schemas.live_session import LiveSessionCreate, LiveSessionUpdate
from datetime import datetime, timezone
import logging

logger = logging.getLogger(__name__)

async def create_live_session(
    session: AsyncSession, 
    user_id: str, 
    session_data: LiveSessionCreate
) -> LiveSession:
    """Create a new live session"""
    live_session = LiveSession(
        user_id=user_id,
        title=session_data.title,
        description=session_data.description,
        latitude=session_data.latitude,
        longitude=session_data.longitude,
        country=session_data.country,
        city=session_data.city,
        locality=session_data.locality,
        session_date=session_data.session_date,
        session_time=session_data.session_time,
        timezone_offset=session_data.timezone_offset,
        started_at=datetime.now(timezone.utc).replace(tzinfo=None)
    )
    
    session.add(live_session)
    await session.commit()
    await session.refresh(live_session)
    return live_session

async def get_live_session_by_id(
    session: AsyncSession, 
    session_id: str, 
    user_id: str
) -> Optional[LiveSession]:
    """Get a live session by ID for a specific user"""
    statement = select(LiveSession).where(
        LiveSession.id == session_id, 
        LiveSession.user_id == user_id
    )
    result = await session.exec(statement)
    return result.first()

async def get_user_live_sessions(
    session: AsyncSession, 
    user_id: str, 
    skip: int = 0, 
    limit: int = 100
) -> List[LiveSession]:
    """Get all live sessions for a user with pagination"""
    statement = select(LiveSession).where(
        LiveSession.user_id == user_id
    ).order_by(LiveSession.created_at.desc()).offset(skip).limit(limit)
    
    result = await session.exec(statement)
    return result.all()

async def update_live_session(
    session: AsyncSession, 
    session_id: str, 
    user_id: str, 
    update_data: LiveSessionUpdate
) -> Optional[LiveSession]:
    """Update a live session"""
    # Get the session first
    live_session = await get_live_session_by_id(session, session_id, user_id)
    if not live_session:
        return None
    
    # Update fields
    update_dict = update_data.dict(exclude_unset=True)
    if update_dict:
        update_dict["updated_at"] = datetime.now(timezone.utc).replace(tzinfo=None)
        
        statement = (
            update(LiveSession)
            .where(LiveSession.id == session_id, LiveSession.user_id == user_id)
            .values(**update_dict)
        )
        await session.exec(statement)
        await session.commit()
        
        # Refresh the session object
        await session.refresh(live_session)
    
    return live_session

async def end_live_session(
    session: AsyncSession, 
    session_id: str, 
    user_id: str, 
    duration_seconds: int
) -> Optional[LiveSession]:
    """End a live session and set duration"""
    live_session = await get_live_session_by_id(session, session_id, user_id)
    if not live_session:
        return None
    
    ended_at = datetime.now(timezone.utc).replace(tzinfo=None)
    
    statement = (
        update(LiveSession)
        .where(LiveSession.id == session_id, LiveSession.user_id == user_id)
        .values(
            status=LiveSessionStatus.COMPLETED,
            duration_seconds=duration_seconds,
            ended_at=ended_at,
            updated_at=ended_at
        )
    )
    await session.exec(statement)
    await session.commit()
    
    await session.refresh(live_session)
    return live_session

async def delete_live_session(
    session: AsyncSession, 
    session_id: str, 
    user_id: str
) -> bool:
    """Delete a live session"""
    live_session = await get_live_session_by_id(session, session_id, user_id)
    if not live_session:
        return False
    
    statement = delete(LiveSession).where(
        LiveSession.id == session_id, 
        LiveSession.user_id == user_id
    )
    await session.exec(statement)
    await session.commit()
    return True

async def get_active_live_session(
    session: AsyncSession, 
    user_id: str
) -> Optional[LiveSession]:
    """Get the currently active live session for a user"""
    statement = select(LiveSession).where(
        LiveSession.user_id == user_id,
        LiveSession.status == LiveSessionStatus.ACTIVE
    ).order_by(LiveSession.created_at.desc())
    
    result = await session.exec(statement)
    return result.first() 