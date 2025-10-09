"""
Royalty Calculation Service
Modular service for calculating performance royalties based on country tariffs
"""
from typing import Optional, Dict, Tuple
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from app.models.country_tariff import CountryTariff
from app.schemas.royalty import RoyaltyBreakdown
import logging

logger = logging.getLogger(__name__)


class RoyaltyCalculationService:
    """Service for calculating royalties based on country-specific tariffs"""
    
    def __init__(self, session: AsyncSession):
        self.session = session
    
    async def get_country_tariff(self, country: str) -> Optional[CountryTariff]:
        """
        Retrieve tariff information for a specific country
        
        Args:
            country: Country name or code
            
        Returns:
            CountryTariff object or None if not found
        """
        try:
            statement = select(CountryTariff).where(CountryTariff.country == country)
            result = await self.session.exec(statement)
            tariff = result.first()
            
            if not tariff:
                logger.warning(f"No tariff found for country: {country}")
            
            return tariff
        except Exception as e:
            logger.error(f"Error retrieving tariff for {country}: {e}")
            return None
    
    def calculate_tariff_pool(
        self, 
        gross_ticket_sales: float, 
        additional_income: float, 
        tariff_rate: float
    ) -> float:
        """
        Step 1: Calculate the tariff pool
        Formula: Tariff_Pool = (Gross_Ticket_Sales + Additional_Income) * TARIFF[COUNTRY]
        
        Args:
            gross_ticket_sales: Total ticket sales revenue
            additional_income: Additional income (merchandise, etc.)
            tariff_rate: Country-specific tariff rate (decimal)
            
        Returns:
            Tariff pool amount
        """
        gross_revenue = gross_ticket_sales + additional_income
        tariff_pool = gross_revenue * tariff_rate
        
        logger.info(f"Tariff Pool Calculation: ({gross_ticket_sales} + {additional_income}) * {tariff_rate} = {tariff_pool}")
        
        return tariff_pool
    
    def calculate_net_pool(self, tariff_pool: float, admin_rate: float) -> Tuple[float, float]:
        """
        Step 2: Calculate the net pool after admin fees
        Formula: Net_Pool = Tariff_Pool * (1 - Admin_Fee[COUNTRY])
        
        Args:
            tariff_pool: The tariff pool amount
            admin_rate: Country-specific admin fee rate (decimal)
            
        Returns:
            Tuple of (net_pool, admin_fee_amount)
        """
        admin_fee_amount = tariff_pool * admin_rate
        net_pool = tariff_pool * (1 - admin_rate)
        
        logger.info(f"Net Pool Calculation: {tariff_pool} * (1 - {admin_rate}) = {net_pool} (Admin Fee: {admin_fee_amount})")
        
        return net_pool, admin_fee_amount
    
    def calculate_royalty_pool(
        self, 
        net_pool: float, 
        cultural_deduction: float
    ) -> Tuple[float, float]:
        """
        Step 3: Calculate the royalty pool after cultural deductions
        Formula: Royalty_Pool = Net_Pool * (1 - Cultural_Deduction[COUNTRY])
        
        Args:
            net_pool: The net pool amount
            cultural_deduction: Country-specific cultural deduction rate (decimal)
            
        Returns:
            Tuple of (royalty_pool, cultural_deduction_amount)
        """
        cultural_deduction_amount = net_pool * cultural_deduction
        royalty_pool = net_pool * (1 - cultural_deduction)
        
        logger.info(f"Royalty Pool Calculation: {net_pool} * (1 - {cultural_deduction}) = {royalty_pool} (Cultural Deduction: {cultural_deduction_amount})")
        
        return royalty_pool, cultural_deduction_amount
    
    def calculate_royalty_per_song(self, royalty_pool: float, songs_count: int) -> float:
        """
        Step 4: Calculate royalty per song
        Formula: Royalty_Per_Song = Royalty_Pool / Count_of_Songs_Identified
        
        Args:
            royalty_pool: The total royalty pool
            songs_count: Number of songs performed
            
        Returns:
            Royalty amount per song
        """
        if songs_count <= 0:
            logger.warning("Songs count must be greater than 0")
            return 0.0
        
        royalty_per_song = royalty_pool / songs_count
        
        logger.info(f"Royalty Per Song: {royalty_pool} / {songs_count} = {royalty_per_song}")
        
        return royalty_per_song
    
    async def calculate_performance_royalty(
        self,
        gross_ticket_sales: float,
        additional_income: float,
        country: str,
        songs_count: int
    ) -> Optional[RoyaltyBreakdown]:
        """
        Complete royalty calculation for a performance
        
        Args:
            gross_ticket_sales: Total ticket sales
            additional_income: Additional income
            country: Country where performance took place
            songs_count: Number of songs performed
            
        Returns:
            RoyaltyBreakdown with detailed calculation or None if tariff not found
        """
        # Get country tariff
        tariff = await self.get_country_tariff(country)
        if not tariff:
            logger.error(f"Cannot calculate royalty: No tariff data for country {country}")
            return None
        
        logger.info(f"Calculating royalty for {country}: Gross=${gross_ticket_sales}, Additional=${additional_income}, Songs={songs_count}")
        
        # Step 1: Calculate tariff pool
        gross_revenue = gross_ticket_sales + additional_income
        tariff_pool = self.calculate_tariff_pool(gross_ticket_sales, additional_income, tariff.tariff_rate)
        
        # Apply maximum charge cap if applicable
        if tariff.maximum_charge and tariff_pool > tariff.maximum_charge:
            logger.info(f"⚠️ Tariff Pool ${tariff_pool} exceeds maximum charge ${tariff.maximum_charge}. Applying cap.")
            tariff_pool = tariff.maximum_charge
        
        # Step 2: Calculate net pool (after admin fees)
        net_pool, admin_fee_amount = self.calculate_net_pool(tariff_pool, tariff.admin_rate)
        
        # Step 3: Calculate royalty pool (after cultural deductions)
        royalty_pool, cultural_deduction_amount = self.calculate_royalty_pool(net_pool, tariff.cultural_deduction)
        
        # Step 4: Calculate royalty per song
        royalty_per_song = self.calculate_royalty_per_song(royalty_pool, songs_count)
        
        # Create breakdown
        breakdown = RoyaltyBreakdown(
            gross_revenue=gross_revenue,
            tariff_pool=tariff_pool,
            admin_fee_amount=admin_fee_amount,
            net_pool=net_pool,
            cultural_deduction_amount=cultural_deduction_amount,
            royalty_pool=royalty_pool,
            songs_count=songs_count,
            royalty_per_song=royalty_per_song
        )
        
        logger.info(f"Final Royalty Calculation Complete: {royalty_pool} total, {royalty_per_song} per song")
        
        return breakdown
    
    async def calculate_total_royalty_for_user(
        self,
        user_id: str,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None
    ) -> float:
        """
        Calculate cumulative royalties for a user across all performances
        
        Args:
            user_id: User ID
            start_date: Optional start date filter (ISO format)
            end_date: Optional end date filter (ISO format)
            
        Returns:
            Total cumulative royalties
        """
        # This will be implemented with Performance model queries
        # Placeholder for now
        logger.info(f"Calculating total royalty for user {user_id} from {start_date} to {end_date}")
        return 0.0


# Utility functions for quick calculations
def quick_royalty_calculation(
    gross_ticket_sales: float,
    additional_income: float,
    tariff_rate: float,
    admin_rate: float,
    cultural_deduction: float,
    songs_count: int
) -> Dict[str, float]:
    """
    Quick royalty calculation without database lookup
    Useful for estimates or when tariff data is already known
    
    Returns:
        Dictionary with calculation breakdown
    """
    gross_revenue = gross_ticket_sales + additional_income
    tariff_pool = gross_revenue * tariff_rate
    admin_fee = tariff_pool * admin_rate
    net_pool = tariff_pool - admin_fee
    cultural_deduction_amount = net_pool * cultural_deduction
    royalty_pool = net_pool - cultural_deduction_amount
    royalty_per_song = royalty_pool / songs_count if songs_count > 0 else 0
    
    return {
        "gross_revenue": gross_revenue,
        "tariff_pool": tariff_pool,
        "admin_fee": admin_fee,
        "net_pool": net_pool,
        "cultural_deduction_amount": cultural_deduction_amount,
        "royalty_pool": royalty_pool,
        "songs_count": songs_count,
        "royalty_per_song": royalty_per_song
    }

