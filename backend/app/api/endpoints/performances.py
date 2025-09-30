from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session
from typing import List, Optional
import httpx
import logging

logger = logging.getLogger(__name__)

from ...db.database import get_db
from ...crud.performance import PerformanceCRUD
from ...crud.dependencies import get_current_user
from ...schemas.performance import (
    PerformanceCreate, 
    PerformanceResponse, 
    VenueLookupResponse
)
from ...services.venue_service import VenueService
from ...models.performance import Performance
from ...models.user import User

router = APIRouter()
venue_service = VenueService()

@router.post("/", response_model=PerformanceResponse)
async def create_performance(
    performance_data: PerformanceCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new performance record with all related data"""
    logger.info(f"🎯 Received performance creation request from user {current_user.id}: {performance_data}")
    try:
        performance = await PerformanceCRUD.create_performance(db, performance_data, current_user.id)
        logger.info(f"✅ Performance created successfully with ID: {performance.id} for user: {current_user.id}")
        return PerformanceResponse(
            id=performance.id,
            recording_id=performance.recording_id,
            venue_name=performance.venue_name,
            venue_address=performance.venue_address,
            venue_lat=performance.venue_lat,
            venue_lng=performance.venue_lng,
            gross_ticket_sales=performance.gross_ticket_sales,
            additional_income=performance.additional_income,
            total_incomes=performance.total_incomes,
            show_type=performance.show_type,
            currency=performance.currency,
            submit_lpr=performance.submit_lpr,
            is_completed=performance.is_completed,
            created_at=performance.created_at,
            updated_at=performance.updated_at
        )
    except Exception as e:
        logger.error(f"❌ Error creating performance: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create performance: {str(e)}"
        )

@router.get("/{performance_id}", response_model=PerformanceResponse)
async def get_performance(
    performance_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a performance by ID (user can only access their own performances)"""
    performance = await PerformanceCRUD.get_performance(db, performance_id)
    if not performance:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Performance not found"
        )
    
    # Check if the performance belongs to the current user
    if performance.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: You can only access your own performances"
        )
    
    return PerformanceResponse(
        id=performance.id,
        recording_id=performance.recording_id,
        venue_name=performance.venue_name,
        venue_address=performance.venue_address,
        venue_lat=performance.venue_lat,
        venue_lng=performance.venue_lng,
        gross_ticket_sales=performance.gross_ticket_sales,
        additional_income=performance.additional_income,
        show_type=performance.show_type,
        currency=performance.currency,
        submit_lpr=performance.submit_lpr,
        is_completed=performance.is_completed,
        created_at=performance.created_at,
        updated_at=performance.updated_at
    )

@router.get("/", response_model=List[PerformanceResponse])
async def get_user_performances(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all performances for the current user"""
    performances = await PerformanceCRUD.get_user_performances(db, current_user.id)
    return [
        PerformanceResponse(
            id=p.id,
            recording_id=p.recording_id,
            venue_name=p.venue_name,
            venue_address=p.venue_address,
            venue_lat=p.venue_lat,
            venue_lng=p.venue_lng,
            gross_ticket_sales=p.gross_ticket_sales,
            additional_income=p.additional_income,
            show_type=p.show_type,
            currency=p.currency,
            submit_lpr=p.submit_lpr,
            is_completed=p.is_completed,
            created_at=p.created_at,
            updated_at=p.updated_at
        ) for p in performances
    ]

@router.get("/recording/{recording_id}", response_model=Optional[PerformanceResponse])
async def get_performance_by_recording(
    recording_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a performance by recording ID (user can only access their own performances)"""
    performance = await PerformanceCRUD.get_performance_by_recording(db, recording_id)
    if not performance:
        return None
    
    # Check if the performance belongs to the current user
    if performance.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: You can only access your own performances"
        )
    
    return PerformanceResponse(
        id=performance.id,
        recording_id=performance.recording_id,
        venue_name=performance.venue_name,
        venue_address=performance.venue_address,
        venue_lat=performance.venue_lat,
        venue_lng=performance.venue_lng,
            gross_ticket_sales=performance.gross_ticket_sales,
            additional_income=performance.additional_income,
            total_incomes=performance.total_incomes,
            show_type=performance.show_type,
            currency=performance.currency,
        submit_lpr=performance.submit_lpr,
        is_completed=performance.is_completed,
        created_at=performance.created_at,
        updated_at=performance.updated_at
    )









@router.get("/venues/lookup", response_model=Optional[VenueLookupResponse])
async def lookup_venue(
    lat: float,
    lng: float,
    current_user: User = Depends(get_current_user)
):
    """Lookup venue information using coordinates"""
    venue_data = await venue_service.lookup_venue(lat, lng)
    return venue_data
