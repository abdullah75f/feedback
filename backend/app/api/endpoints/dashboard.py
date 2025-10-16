"""
Dashboard API endpoints for royalty statistics and analytics
"""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select, func, and_
from typing import Optional, List
from datetime import datetime, timedelta
from app.db.database import get_db
from app.crud.dependencies import get_current_user
from app.models.user import User
from app.models.performance import Performance
from app.models.confirmed_song import ConfirmedSong
from app.models.manual_upload_song import ManualUploadSong
from app.schemas.royalty import (
    DashboardDetailedResponse,
    DashboardStatsResponse,
    MonthlyRoyaltyData,
    RoyaltiesByTerritoryResponse,
    RoyaltiesBySongResponse
)
from app.services.royalty_service import RoyaltyCalculationService
import logging
from collections import defaultdict

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/stats", response_model=DashboardDetailedResponse)
async def get_dashboard_stats(
    start_date: Optional[str] = Query(None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="End date (YYYY-MM-DD)"),
    territory: Optional[str] = Query(None, description="Filter by territory/country"),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """
    Get comprehensive dashboard statistics including:
    - Total shows and cumulative royalties
    - Monthly royalty breakdown
    - Royalties by territory
    - Royalties by song/work
    """
    try:
        royalty_service = RoyaltyCalculationService(session)
        
        # Build base query for performances
        query_filters = [Performance.user_id == current_user.id]
        
        # Add date filters if provided
        if start_date:
            start_dt = datetime.fromisoformat(start_date)
            query_filters.append(Performance.performance_date >= start_dt)
        
        if end_date:
            end_dt = datetime.fromisoformat(end_date)
            # Add 1 day to include the entire end date
            end_dt = end_dt + timedelta(days=1)
            query_filters.append(Performance.performance_date < end_dt)
        
        # Add territory filter if provided
        if territory and territory != "All Territories":
            query_filters.append(Performance.country == territory)
        
        # Get all performances for the user with filters
        statement = select(Performance).where(and_(*query_filters))
        result = await session.exec(statement)
        performances = result.all()
        
        # Calculate statistics
        total_shows = len(performances)
        cumulative_royalties = 0.0
        monthly_data = defaultdict(float)
        territory_data = defaultdict(lambda: {"amount": 0.0, "count": 0})
        song_data = defaultdict(lambda: {"amount": 0.0, "count": 0, "artist": ""})
        
        # Calculate royalties for each performance
        for performance in performances:
            # Calculate royalty for this performance
            breakdown = await royalty_service.calculate_performance_royalty(
                gross_ticket_sales=performance.gross_ticket_sales or 0.0,
                additional_income=performance.additional_income or 0.0,
                country=performance.country or "Unknown",
                songs_count=performance.number_of_works or 1,
                show_type=performance.show_type.value if hasattr(performance.show_type, 'value') else str(performance.show_type),
                user_pro=current_user.collection_society if hasattr(current_user, 'collection_society') else None
            )
            
            if breakdown:
                royalty_amount = breakdown.royalty_pool
                cumulative_royalties += royalty_amount
                
                # Monthly breakdown
                month_key = performance.performance_date.strftime("%b %Y")
                monthly_data[month_key] += royalty_amount
                
                # Territory breakdown
                territory_data[performance.country]["amount"] += royalty_amount
                territory_data[performance.country]["count"] += 1
                
                # Get songs for this performance (both confirmed and manual upload songs)
                confirmed_song_statement = select(ConfirmedSong).where(
                    ConfirmedSong.performance_id == performance.id
                )
                confirmed_song_result = await session.exec(confirmed_song_statement)
                confirmed_songs = confirmed_song_result.all()
                
                manual_upload_statement = select(ManualUploadSong).where(
                    ManualUploadSong.performance_id == performance.id
                )
                manual_upload_result = await session.exec(manual_upload_statement)
                manual_upload_songs = manual_upload_result.all()
                
                # Combine both song lists
                all_songs = list(confirmed_songs) + list(manual_upload_songs)
                
                # Distribute royalty among songs
                if all_songs:
                    royalty_per_song = royalty_amount / len(all_songs)
                    for song in all_songs:
                        song_key = f"{song.final_artist_name}/{song.final_song_name}"
                        song_data[song_key]["amount"] += royalty_per_song
                        song_data[song_key]["count"] += 1
                        song_data[song_key]["artist"] = song.final_artist_name
        
        # Determine period label
        if start_date and end_date:
            period_label = f"{start_date} to {end_date}"
        elif start_date:
            period_label = f"Since {start_date}"
        else:
            # Default to current quarter
            now = datetime.now()
            quarter = (now.month - 1) // 3 + 1
            period_label = f"Q{quarter} {now.year}"
        
        # Find top earner
        top_earner_work = None
        top_earner_amount = None
        if song_data:
            top_song = max(song_data.items(), key=lambda x: x[1]["amount"])
            top_earner_work = top_song[0].split("/")[1]  # Extract title
            top_earner_amount = top_song[1]["amount"]
        
        # Build stats response
        stats = DashboardStatsResponse(
            total_shows=total_shows,
            total_shows_period=period_label,
            cumulative_royalties=round(cumulative_royalties, 2),
            cumulative_currency="GBP",  # TODO: Make this dynamic based on user preference
            top_earner_work=top_earner_work,
            top_earner_amount=round(top_earner_amount, 2) if top_earner_amount else None
        )
        
        # Build monthly royalties (sorted by date)
        monthly_royalties = []
        for month_str, amount in sorted(monthly_data.items()):
            try:
                date_obj = datetime.strptime(month_str, "%b %Y")
                monthly_royalties.append(MonthlyRoyaltyData(
                    month=date_obj.strftime("%b"),
                    year=date_obj.year,
                    amount=round(amount, 2)
                ))
            except:
                pass
        
        # Build royalties by territory
        total_territory_amount = sum(t["amount"] for t in territory_data.values())
        royalties_by_territory = [
            RoyaltiesByTerritoryResponse(
                territory=territory,
                amount=round(data["amount"], 2),
                percentage=round((data["amount"] / total_territory_amount * 100) if total_territory_amount > 0 else 0, 1),
                shows_count=data["count"]
            )
            for territory, data in sorted(territory_data.items(), key=lambda x: x[1]["amount"], reverse=True)
        ]
        
        # Build royalties by song
        royalties_by_song = [
            RoyaltiesBySongResponse(
                song_title=song_key.split("/")[1],
                artist=data["artist"],
                amount=round(data["amount"], 2),
                performances_count=data["count"]
            )
            for song_key, data in sorted(song_data.items(), key=lambda x: x[1]["amount"], reverse=True)[:10]  # Top 10
        ]
        
        return DashboardDetailedResponse(
            stats=stats,
            monthly_royalties=monthly_royalties,
            royalties_by_territory=royalties_by_territory,
            royalties_by_song=royalties_by_song
        )
        
    except Exception as e:
        logger.error(f"Error fetching dashboard stats: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error fetching dashboard stats: {str(e)}"
        )


@router.get("/territories", response_model=List[str])
async def get_available_territories(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db)
):
    """Get list of territories where user has performances"""
    try:
        statement = select(Performance.country).where(
            Performance.user_id == current_user.id
        ).distinct()
        result = await session.exec(statement)
        territories = result.all()
        return ["All Territories"] + sorted([t for t in territories if t])
    except Exception as e:
        logger.error(f"Error fetching territories: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error fetching territories"
        )
