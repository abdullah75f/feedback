from sqlmodel import Session, select
from typing import List, Optional
from datetime import datetime, timezone
import uuid
import logging

logger = logging.getLogger(__name__)

from ..models.performance import Performance
from ..models.confirmed_song import ConfirmedSong
from ..schemas.performance import PerformanceCreate
from ..services.geocoding_service import geocoding_service

class PerformanceCRUD:
    
    @staticmethod
    async def create_performance(db: Session, performance_data: PerformanceCreate, user_id: str) -> Performance:
        """Create a new performance record with all related data"""
        logger.info(f"📝 Creating performance record for user: {user_id}")
        
        # Calculate total incomes
        total_incomes = performance_data.financial.gross_ticket_sales + performance_data.financial.additional_income
        
        # Use country from request if provided (pre-recorded uploads), otherwise derive from GPS
        if performance_data.venue.country:
            country = performance_data.venue.country
            logger.info(f"📍 Using country from request (pre-recorded upload): {country}")
        else:
            country = await geocoding_service.determine_country(
                lat=performance_data.venue.lat,
                lng=performance_data.venue.lng,
                address=performance_data.venue.address
            )
            logger.info(f"📍 Determined country from GPS coordinates: {country}")
        
        # Use number_of_works from request if provided (manual uploads), otherwise count from confirmed_songs
        if performance_data.number_of_works is not None:
            number_of_works = performance_data.number_of_works
            logger.info(f"🎵 Using number of works from request (manual upload): {number_of_works}")
        else:
            number_of_works = len(performance_data.confirmed_songs) if performance_data.confirmed_songs else 0
            logger.info(f"🎵 Counted number of works from confirmed_songs: {number_of_works}")
        
        # Create performance record
        performance = Performance(
            user_id=user_id,
            recording_id=performance_data.recording_id or None,
            venue_name=performance_data.venue.name,
            venue_address=performance_data.venue.address,
            venue_lat=performance_data.venue.lat,
            venue_lng=performance_data.venue.lng,
            country=country,
            performance_date=datetime.now(timezone.utc).replace(tzinfo=None),
            number_of_works=number_of_works if number_of_works > 0 else None,
            gross_ticket_sales=performance_data.financial.gross_ticket_sales,
            additional_income=performance_data.financial.additional_income,
            total_incomes=total_incomes,
            show_type=performance_data.financial.show_type,
            currency=performance_data.financial.currency,
            submit_lpr=performance_data.lpr_submission.submit_lpr,
            is_completed=True
        )
        
        logger.info(f"📝 Adding performance to database...")
        db.add(performance)
        logger.info(f"📝 Committing to database...")
        await db.commit()
        logger.info(f"📝 Refreshing performance object...")
        await db.refresh(performance)
        logger.info(f"📝 Performance created with ID: {performance.id}")
        
        # Create confirmed songs
        for song_data in performance_data.confirmed_songs:
            confirmed_song = ConfirmedSong(
                performance_id=performance.id,
                detected_song_id=song_data.detected_song_id or None,
                final_song_name=song_data.final_song_name,
                final_artist_name=song_data.final_artist_name,
                is_included=song_data.is_included
            )
            db.add(confirmed_song)
        
        await db.commit()
        return performance
    
    @staticmethod
    async def get_performance(db: Session, performance_id: str) -> Optional[Performance]:
        """Get a performance by ID"""
        statement = select(Performance).where(Performance.id == performance_id)
        result = await db.exec(statement)
        return result.first()
    
    @staticmethod
    async def get_performance_by_recording(db: Session, recording_id: str) -> Optional[Performance]:
        """Get a performance by recording ID"""
        statement = select(Performance).where(Performance.recording_id == recording_id)
        result = await db.exec(statement)
        return result.first()

