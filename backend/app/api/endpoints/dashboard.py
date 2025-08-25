from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select, func
from typing import List, Optional
from datetime import datetime, timezone, timedelta
from collections import Counter
import logging

logger = logging.getLogger(__name__)

from ...db.database import get_db
from ...models.user import User
from ...models.performance import Performance
from ...models.confirmed_song import ConfirmedSong
from ...crud.dependencies import get_current_user
from ...schemas.dashboard import (
    DashboardSummary,
    PerformanceHistoryItem,
    PerformanceDetail,
    SongDetail
)

router = APIRouter()

@router.get("/summary", response_model=DashboardSummary)
async def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get dashboard summary statistics"""
    
    current_year = datetime.now().year
    year_start = datetime(current_year, 1, 1)  # Remove tzinfo=timezone.utc
    year_end = datetime(current_year + 1, 1, 1)  # Remove tzinfo=timezone.utc
    
    # Total performances this year
    performances_result = await db.exec(
        select(func.count(Performance.id))
        .where(Performance.user_id == current_user.id)
        .where(Performance.created_at >= year_start)
        .where(Performance.created_at < year_end)
    )
    performances_this_year = performances_result.first() or 0
    
    # Total works performed this year
    works_result = await db.exec(
        select(func.count(ConfirmedSong.id))
        .join(Performance)
        .where(Performance.user_id == current_user.id)
        .where(Performance.created_at >= year_start)
        .where(Performance.created_at < year_end)
        .where(ConfirmedSong.is_included == True)
    )
    works_performed_this_year = works_result.first() or 0
    
    # Most performed work this year
    most_performed_result = await db.exec(
        select(ConfirmedSong.final_song_name, func.count(ConfirmedSong.id).label('count'))
        .join(Performance)
        .where(Performance.user_id == current_user.id)
        .where(Performance.created_at >= year_start)
        .where(Performance.created_at < year_end)
        .where(ConfirmedSong.is_included == True)
        .group_by(ConfirmedSong.final_song_name)
        .order_by(func.count(ConfirmedSong.id).desc())
        .limit(1)
    )
    most_performed_work = most_performed_result.first()
    most_performed_work_name = most_performed_work[0] if most_performed_work else None
    
    # Calculate total royalties (simplified calculation for now)
    # In real implementation, this would integrate with ASCAP/BMI/SESAC APIs
    total_royalties = 0.0  # Placeholder for now
    
    return DashboardSummary(
        total_performances_this_year=performances_this_year,
        total_works_performed_this_year=works_performed_this_year,
        total_royalties_calculated=total_royalties,
        most_performed_work=most_performed_work_name
    )

@router.get("/history", response_model=List[PerformanceHistoryItem])
async def get_performance_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    limit: int = 50,
    offset: int = 0
):
    """Get performance history with pagination"""
    
    performances_result = await db.exec(
        select(Performance)
        .where(Performance.user_id == current_user.id)
        .order_by(Performance.created_at.desc())
        .offset(offset)
        .limit(limit)
    )
    performances = performances_result.all()
    
    history_items = []
    for performance in performances:
        # Count works performed for this performance
        works_result = await db.exec(
            select(func.count(ConfirmedSong.id))
            .where(ConfirmedSong.performance_id == performance.id)
            .where(ConfirmedSong.is_included == True)
        )
        works_count = works_result.first() or 0
        
        # Derive country from coordinates if available, otherwise use "Unknown"
        country = "Unknown"
        if performance.venue_lat and performance.venue_lng:
            try:
                # Use venue service to get country from coordinates
                from ...services.venue_service import VenueService
                venue_service = VenueService()
                venue_data = await venue_service.lookup_venue(performance.venue_lat, performance.venue_lng)
                if venue_data and venue_data.country:
                    country = venue_data.country
            except Exception as e:
                logger.error(f"Failed to lookup country for performance {performance.id}: {e}")
        
        history_items.append(PerformanceHistoryItem(
            id=performance.id,
            date=performance.created_at,
            venue=performance.venue_name,
            country=country,
            gross_ticket_sales=performance.gross_ticket_sales,
            currency=performance.currency.value,
            works_performed=works_count
        ))
    
    return history_items

@router.get("/performance/{performance_id}/detail", response_model=PerformanceDetail)
async def get_performance_detail(
    performance_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get detailed view of a specific performance"""
    
    # Get performance and verify ownership
    performance_result = await db.exec(
        select(Performance)
        .where(Performance.id == performance_id)
        .where(Performance.user_id == current_user.id)
    )
    performance = performance_result.first()
    
    if not performance:
        raise HTTPException(status_code=404, detail="Performance not found")
    
    # Get confirmed songs for this performance
    confirmed_songs_result = await db.exec(
        select(ConfirmedSong)
        .where(ConfirmedSong.performance_id == performance_id)
        .where(ConfirmedSong.is_included == True)
        .order_by(ConfirmedSong.created_at)
    )
    confirmed_songs = confirmed_songs_result.all()
    
    song_details = []
    for song in confirmed_songs:
        song_details.append(SongDetail(
            title=song.final_song_name,
            artist=song.final_artist_name,
            iswc_code=song.iswc_code,
            song_split_percentage=song.song_split_percentage,
            rightsholder_name=song.rightsholder_name
        ))
    
    # Derive country from coordinates if available, otherwise use "Unknown"
    country = "Unknown"
    if performance.venue_lat and performance.venue_lng:
        try:
            # Use venue service to get country from coordinates
            from ...services.venue_service import VenueService
            venue_service = VenueService()
            venue_data = await venue_service.lookup_venue(performance.venue_lat, performance.venue_lng)
            if venue_data and venue_data.country:
                country = venue_data.country
        except Exception as e:
            logger.error(f"Failed to lookup country for performance {performance.id}: {e}")
    
    return PerformanceDetail(
        id=performance.id,
        date=performance.created_at,
        venue=performance.venue_name,
        country=country,
        gross_ticket_sales=performance.gross_ticket_sales,
        currency=performance.currency.value,
        songs=song_details
    )
