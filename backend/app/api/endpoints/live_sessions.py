from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlmodel.ext.asyncio.session import AsyncSession
from app.db.database import get_db
from app.crud.dependencies import get_current_user
from app.models.user import User
from app.crud.live_session import (
    create_live_session,
    get_live_session_by_id,
    get_user_live_sessions,
    update_live_session,
    end_live_session,
    delete_live_session,
    get_active_live_session
)
from app.schemas.live_session import (
    LiveSessionCreate,
    LiveSessionUpdate,
    LiveSessionResponse,
    LiveSessionListResponse
)
from datetime import datetime, timezone
import logging

logger = logging.getLogger(__name__)

router = APIRouter()

@router.post("/", response_model=LiveSessionResponse, status_code=status.HTTP_201_CREATED)
async def create_session(
    session_data: LiveSessionCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Create a new live tracking session"""
    try:
        live_session = await create_live_session(db, current_user.id, session_data)
        return live_session
    except Exception as e:
        logger.error(f"Error creating live session: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create live session"
        )

@router.get("/", response_model=LiveSessionListResponse)
async def get_sessions(
    page: int = Query(1, ge=1, description="Page number"),
    per_page: int = Query(20, ge=1, le=100, description="Items per page"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get all live sessions for the current user"""
    try:
        skip = (page - 1) * per_page
        sessions = await get_user_live_sessions(db, current_user.id, skip, per_page)
        
        # Get total count for pagination
        total_sessions = await get_user_live_sessions(db, current_user.id, 0, 1000)
        total = len(total_sessions)
        
        return LiveSessionListResponse(
            sessions=sessions,
            total=total,
            page=page,
            per_page=per_page
        )
    except Exception as e:
        logger.error(f"Error fetching live sessions: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch live sessions"
        )

@router.get("/{session_id}", response_model=LiveSessionResponse)
async def get_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get a specific live session"""
    try:
        live_session = await get_live_session_by_id(db, session_id, current_user.id)
        if not live_session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Live session not found"
            )
        return live_session
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching live session: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch live session"
        )

@router.put("/{session_id}", response_model=LiveSessionResponse)
async def update_session(
    session_id: str,
    update_data: LiveSessionUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Update a live session"""
    try:
        live_session = await update_live_session(db, session_id, current_user.id, update_data)
        if not live_session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Live session not found"
            )
        return live_session
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating live session: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update live session"
        )

@router.post("/{session_id}/end", response_model=LiveSessionResponse)
async def end_session(
    session_id: str,
    duration_seconds: int = Query(..., ge=0, description="Session duration in seconds"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """End a live session"""
    try:
        live_session = await end_live_session(db, session_id, current_user.id, duration_seconds)
        if not live_session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Live session not found"
            )
        return live_session
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error ending live session: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to end live session"
        )

@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Delete a live session"""
    try:
        success = await delete_live_session(db, session_id, current_user.id)
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Live session not found"
            )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting live session: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete live session"
        )

@router.get("/active/current", response_model=LiveSessionResponse)
async def get_current_active_session(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get the currently active live session for the user"""
    try:
        live_session = await get_active_live_session(db, current_user.id)
        if not live_session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No active live session found"
            )
        return live_session
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching active live session: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch active live session"
        ) 