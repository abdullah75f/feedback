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

@router.get("/history")
async def get_performance_history(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get detailed performance history with songs and royalty splits"""
    from datetime import datetime, timedelta
    from sqlmodel import select, and_
    from sqlalchemy.orm import selectinload
    from app.models.confirmed_song import ConfirmedSong
    from app.models.manual_upload_song import ManualUploadSong
    from app.services.royalty_service import RoyaltyCalculationService
    
    try:
        logger.info(f"📊 Fetching performance history for user {current_user.id}")
        
        # Build query filters
        query_filters = [Performance.user_id == current_user.id]
        
        if start_date:
            start_dt = datetime.fromisoformat(start_date)
            query_filters.append(Performance.performance_date >= start_dt)
        
        if end_date:
            end_dt = datetime.fromisoformat(end_date)
            end_dt = end_dt + timedelta(days=1)  # Include entire end date
            query_filters.append(Performance.performance_date < end_dt)
        
        # Get performances
        statement = select(Performance).where(and_(*query_filters)).order_by(Performance.performance_date.desc())
        result = await db.exec(statement)
        performances = result.all()
        
        logger.info(f"Found {len(performances)} performances")
        
        # Initialize royalty service
        royalty_service = RoyaltyCalculationService(db)
        
        # Build performance data with songs and splits
        performance_list = []
        total_royalties = 0.0
        all_songs_set = set()
        song_engagement_map = {}
        
        for perf in performances:
            # Calculate royalty for this performance
            breakdown = await royalty_service.calculate_performance_royalty(
                gross_ticket_sales=perf.gross_ticket_sales or 0.0,
                additional_income=perf.additional_income or 0.0,
                country=perf.country or "United Kingdom",
                songs_count=perf.number_of_works or 1,
                show_type=perf.show_type.value if hasattr(perf.show_type, 'value') else str(perf.show_type),
                user_pro=current_user.collection_society if hasattr(current_user, 'collection_society') else None
            )
            
            perf_royalty = breakdown.royalty_pool if breakdown else 0.0
            total_royalties += perf_royalty
            
            # Get songs for this performance
            confirmed_stmt = select(ConfirmedSong).where(ConfirmedSong.performance_id == perf.id)
            confirmed_result = await db.exec(confirmed_stmt)
            confirmed_songs = confirmed_result.all()
            
            # Load ManualUploadSong with original_song relationship
            manual_stmt = select(ManualUploadSong).where(ManualUploadSong.performance_id == perf.id).options(selectinload(ManualUploadSong.original_song))
            manual_result = await db.exec(manual_stmt)
            manual_songs = manual_result.all()
            
            all_songs = list(confirmed_songs) + list(manual_songs)
            songs_count = len(all_songs)
            
            # Build song details
            song_details = []
            for song in all_songs:
                song_title = song.final_song_name
                all_songs_set.add(song_title)
                
                # Calculate per-song royalty
                song_royalty = (perf_royalty / songs_count) if songs_count > 0 else 0.0
                
                # Track for most played calculation
                if song_title not in song_engagement_map:
                    song_engagement_map[song_title] = {'count': 0}
                song_engagement_map[song_title]['count'] += 1
                
                # Get ISWC from database
                iswc_code = None
                duration_str = None
                original_song = None
                
                if isinstance(song, ConfirmedSong):
                    # ConfirmedSong has iswc_code field
                    iswc_code = song.iswc_code
                elif isinstance(song, ManualUploadSong) and song.original_song_id:
                    # ManualUploadSong might reference an original Song
                    original_song = song.original_song
                    if original_song:
                        iswc_code = original_song.iswc
                        # Get duration from original song and convert to MM:SS format
                        if original_song.duration:
                            minutes = int(original_song.duration // 60)
                            seconds = int(original_song.duration % 60)
                            duration_str = f"{minutes}:{seconds:02d}"
                
                # Build splits based on available data
                splits = []
                
                # Add writer split if we have the data
                if isinstance(song, ConfirmedSong):
                    if song.rightsholder_name and song.song_split_percentage:
                        splits.append({
                            "name": song.rightsholder_name,
                            "role": "Writer",
                            "percentage": song.song_split_percentage,
                            "amount": song_royalty * (song.song_split_percentage / 100)
                        })
                        
                        # Add remaining percentage to publisher if not 100%
                        if song.song_split_percentage < 100:
                            remaining_percentage = 100 - song.song_split_percentage
                            splits.append({
                                "name": "Publisher",
                                "role": "Publisher",
                                "percentage": remaining_percentage,
                                "amount": song_royalty * (remaining_percentage / 100)
                            })
                    else:
                        # Default: Artist gets 100% if no split data
                        splits.append({
                            "name": song.final_artist_name or "Artist",
                            "role": "Writer",
                            "percentage": 100,
                            "amount": song_royalty
                        })
                elif isinstance(song, ManualUploadSong):
                    if original_song and original_song.songwriter_share:
                        splits.append({
                            "name": song.final_artist_name or "Songwriter",
                            "role": "Writer",
                            "percentage": original_song.songwriter_share,
                            "amount": song_royalty * (original_song.songwriter_share / 100)
                        })
                        
                        # Add remaining to publisher
                        if original_song.songwriter_share < 100:
                            remaining_percentage = 100 - original_song.songwriter_share
                            splits.append({
                                "name": "Publisher",
                                "role": "Publisher",
                                "percentage": remaining_percentage,
                                "amount": song_royalty * (remaining_percentage / 100)
                            })
                    else:
                        # Default: Artist gets 100%
                        splits.append({
                            "name": song.final_artist_name or "Artist",
                            "role": "Writer",
                            "percentage": 100,
                            "amount": song_royalty
                        })
                
                song_details.append({
                    "id": f"{perf.id}_{song_title}",
                    "title": song_title,
                    "iswc": iswc_code,
                    "duration": duration_str,
                    "performances_count": song_engagement_map[song_title]['count'],
                    "royalty_amount": song_royalty,
                    "splits": splits if splits else None
                })
            
            performance_list.append({
                "id": perf.id,
                "date": perf.performance_date.strftime("%a, %b %d, %Y"),
                "venue_name": perf.venue_name,
                "location": f"{perf.venue_address.split(',')[-1].strip() if ',' in perf.venue_address else perf.country or 'Unknown'}",
                "country": perf.country or "Unknown",
                "songs_count": songs_count,
                "total_royalty": perf_royalty,
                "songs": song_details
            })
        
        # Calculate stats
        unique_songs = len(all_songs_set)
        
        # Find most played song
        most_played = None
        if song_engagement_map:
            most_played_title = max(song_engagement_map.items(), key=lambda x: x[1]['count'])
            most_played = {
                "title": most_played_title[0],
                "count": most_played_title[1]['count']
            }
        
        response_data = {
            "stats": {
                "total_performances": len(performances),
                "unique_songs": unique_songs,
                "total_royalties": round(total_royalties, 2),
                "most_played_song": most_played
            },
            "performances": performance_list
        }
        
        return response_data
        
    except Exception as e:
        import traceback
        logger.error(f"❌ Error fetching performance history: {str(e)}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch performance history: {str(e)}"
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
