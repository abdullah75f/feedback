"""
Royalty Calculation Service
Modular service for calculating performance royalties based on country tariffs
"""
from typing import Optional, Dict, Tuple
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from app.models.country_tariff import CountryTariff
from app.models.eu_admin_fee_matrix import EUAdminFeeMatrix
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
        
        Note: Multiple tariffs may exist per country (different tariff types, conditions).
        This currently returns the first match. Future enhancement: Add logic to select
        based on capacity, revenue, or tariff type.
        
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
            else:
                logger.info(f"Using tariff: {tariff.tariff_name} ({tariff.tariff_amount}%) for {country}")
            
            return tariff
        except Exception as e:
            logger.error(f"Error retrieving tariff for {country}: {e}")
            return None
    
    def calculate_gross_pool(
        self, 
        gross_ticket_sales: float, 
        additional_income: float, 
        tariff_rate: float
    ) -> Tuple[float, float]:
        """
        Step 1: Calculate the gross pool
        Formula: Gross_Pool = (Gross_Ticket_Sales + Additional_Income) * Tariff_Rate
        
        Args:
            gross_ticket_sales: Total ticket sales revenue
            additional_income: Additional income (merchandise, etc.)
            tariff_rate: Country-specific tariff rate (as percentage, e.g., 4.20 for 4.20%)
            
        Returns:
            Tuple of (gross_revenue, gross_pool)
        """
        gross_revenue = gross_ticket_sales + additional_income
        # Convert percentage to decimal (e.g., 4.20% → 0.0420)
        tariff_rate_decimal = tariff_rate / 100.0
        gross_pool = gross_revenue * tariff_rate_decimal
        
        logger.info(f"Gross Pool Calculation: ({gross_ticket_sales} + {additional_income}) * {tariff_rate}% = {gross_pool}")
        
        return gross_revenue, gross_pool
    
    def calculate_net_pool(self, gross_pool: float, admin_fee: float) -> Tuple[float, float]:
        """
        Step 2: Calculate the net pool after admin fees
        Formula: Net_Pool = Gross_Pool * (1 - Admin_Fee)
        
        Args:
            gross_pool: The gross pool amount
            admin_fee: Country-specific admin fee (as percentage, e.g., 23.00 for 23%)
            
        Returns:
            Tuple of (net_pool, admin_fee_amount)
        """
        # Convert percentage to decimal (e.g., 23.00% → 0.23)
        admin_fee_decimal = admin_fee / 100.0
        admin_fee_amount = gross_pool * admin_fee_decimal
        net_pool = gross_pool * (1 - admin_fee_decimal)
        
        logger.info(f"Net Pool Calculation: {gross_pool} * (1 - {admin_fee}%) = {net_pool} (Admin Fee Amount: {admin_fee_amount})")
        
        return net_pool, admin_fee_amount
    
    async def get_international_admin_fee(
        self, 
        user_pro: Optional[str], 
        local_pro: str
    ) -> float:
        """
        Lookup international admin fee from the matrix
        
        Args:
            user_pro: User's PRO (collection_society from user table)
            local_pro: Local PRO (from country_tariff.pro)
            
        Returns:
            International admin fee percentage (0.0 if same PRO or not found)
        """
        # If no user PRO or same as local PRO, no international fee
        # Convert enum to string if needed
        user_pro_str = str(user_pro.value) if hasattr(user_pro, 'value') else str(user_pro) if user_pro else None
        local_pro_str = str(local_pro)
        
        if not user_pro_str or user_pro_str.upper() == local_pro_str.upper():
            logger.info(f"No international admin fee: User PRO ({user_pro_str}) matches local PRO ({local_pro_str})")
            return 0.0
        
        try:
            # Normalize PRO names for lookup
            user_pro_normalized = user_pro_str.upper().replace(" ", "_")
            local_pro_normalized = local_pro_str.upper().replace(" ", "_")
            
            # Query the matrix for the user's PRO row
            statement = select(EUAdminFeeMatrix).where(
                EUAdminFeeMatrix.row_pro == user_pro_normalized
            )
            result = await self.session.exec(statement)
            matrix_row = result.first()
            
            if not matrix_row:
                logger.warning(f"No international admin fee matrix row found for PRO: {user_pro_normalized}")
                return 0.0
            
            # Map local PRO to column name
            pro_column_map = {
                "PRS": "prs_uk",
                "PRS_UK": "prs_uk",
                "ASCAP": "ascap",
                "BMI": "bmi",
                "APRA": "apra_amcos",
                "APRA_AMCOS": "apra_amcos",
                "IMRO": "imro_ireland",
                "IMRO_IRELAND": "imro_ireland",
                "SACEM": "sacem_france",
                "SACEM_FRANCE": "sacem_france",
                "GEMA": "gema_germany",
                "GEMA_GERMANY": "gema_germany",
                "SIAE": "siae_italy",
                "SIAE_ITALY": "siae_italy",
                "BUMA_STEMRA": "buma_stemra_netherlands",
                "BUMA_STEMRA_NETHERLANDS": "buma_stemra_netherlands",
                "SABAM": "sabam_belgium",
                "SABAM_BELGIUM": "sabam_belgium",
                "SUISA": "suisa_switzerland",
                "SUISA_SWITZERLAND": "suisa_switzerland"
            }
            
            column_name = pro_column_map.get(local_pro_normalized)
            if not column_name:
                logger.warning(f"No column mapping found for local PRO: {local_pro_normalized}")
                return 0.0
            
            # Get the fee value from the matrix
            fee_value = getattr(matrix_row, column_name, None)
            if fee_value is None or fee_value == 0:
                logger.info(f"No international admin fee between {user_pro_normalized} and {local_pro_normalized}")
                return 0.0
            
            fee_float = float(fee_value)
            logger.info(f"International admin fee: {user_pro_normalized} → {local_pro_normalized} = {fee_float}%")
            return fee_float
            
        except Exception as e:
            logger.error(f"Error retrieving international admin fee: {e}")
            return 0.0
    
    def calculate_international_admin_pool(
        self, 
        net_pool: float, 
        international_admin_fee: float
    ) -> Tuple[float, float]:
        """
        Step 2B: Calculate pool after international admin fee
        Formula: International_Pool = Net_Pool * (1 - International_Admin_Fee)
        
        Args:
            net_pool: The net pool after local PRO admin fee
            international_admin_fee: International admin fee (as percentage, e.g., 8.00 for 8%)
            
        Returns:
            Tuple of (international_pool, international_admin_fee_amount)
        """
        if international_admin_fee == 0:
            logger.info("No international admin fee to apply")
            return net_pool, 0.0
        
        # Convert percentage to decimal (e.g., 8.00% → 0.08)
        international_admin_fee_decimal = international_admin_fee / 100.0
        international_admin_fee_amount = net_pool * international_admin_fee_decimal
        international_pool = net_pool * (1 - international_admin_fee_decimal)
        
        logger.info(f"International Admin Pool: {net_pool} * (1 - {international_admin_fee}%) = {international_pool} (International Fee: {international_admin_fee_amount})")
        
        return international_pool, international_admin_fee_amount
    
    def calculate_adjusted_net_pool(
        self, 
        net_pool: float, 
        cultural_deduction: float
    ) -> Tuple[float, float]:
        """
        Step 3: Calculate the adjusted net pool after cultural deductions
        Formula: Adjusted_Net_Pool = Net_Pool * (1 - Cultural_Deduction)
        
        Args:
            net_pool: The net pool amount
            cultural_deduction: Country-specific cultural deduction rate (as percentage, e.g., 10.00 for 10%)
            
        Returns:
            Tuple of (adjusted_net_pool, cultural_deduction_amount)
        """
        # Convert percentage to decimal (e.g., 10.00% → 0.10)
        cultural_deduction_decimal = cultural_deduction / 100.0
        cultural_deduction_amount = net_pool * cultural_deduction_decimal
        adjusted_net_pool = net_pool * (1 - cultural_deduction_decimal)
        
        logger.info(f"Adjusted Net Pool Calculation: {net_pool} * (1 - {cultural_deduction}%) = {adjusted_net_pool} (Cultural Deduction: {cultural_deduction_amount})")
        
        return adjusted_net_pool, cultural_deduction_amount
    
    def calculate_artist_share(
        self, 
        adjusted_net_pool: float, 
        show_type: str,
        headliner_percentage: float,
        support_percentage: float
    ) -> float:
        """
        Step 4: Calculate artist share based on show type
        Formula: Artist_Share = Adjusted_Net_Pool * (Headliner% or Support%)
        
        Args:
            adjusted_net_pool: The adjusted net pool amount
            show_type: Show type ("HEADLINE" or "SUPPORT")
            headliner_percentage: Headliner percentage from tariff (e.g., 80.00 for 80%)
            support_percentage: Support percentage from tariff (e.g., 20.00 for 20%)
            
        Returns:
            Artist share amount
        """
        # Determine which percentage to use
        if show_type.upper() == "HEADLINE":
            artist_percentage = headliner_percentage
        elif show_type.upper() == "SUPPORT":
            artist_percentage = support_percentage
        else:
            logger.warning(f"Unknown show type: {show_type}. Defaulting to HEADLINE.")
            artist_percentage = headliner_percentage
        
        # Convert percentage to decimal (e.g., 80.00% → 0.80)
        artist_percentage_decimal = artist_percentage / 100.0
        artist_share = adjusted_net_pool * artist_percentage_decimal
        
        logger.info(f"Artist Share Calculation: {adjusted_net_pool} * {artist_percentage}% ({show_type}) = {artist_share}")
        
        return artist_share
    
    def calculate_payment_per_song(self, artist_share: float, songs_count: int) -> float:
        """
        Step 5: Calculate payment per song
        Formula: Payment_Per_Song = Artist_Share / Count_of_Songs
        
        Args:
            artist_share: The artist's share of royalties
            songs_count: Number of songs performed
            
        Returns:
            Payment amount per song
        """
        if songs_count <= 0:
            logger.warning("Songs count must be greater than 0")
            return 0.0
        
        payment_per_song = artist_share / songs_count
        
        logger.info(f"Payment Per Song: {artist_share} / {songs_count} = {payment_per_song}")
        
        return payment_per_song
    
    async def calculate_performance_royalty(
        self,
        gross_ticket_sales: float,
        additional_income: float,
        country: str,
        songs_count: int,
        show_type: str = "HEADLINE",
        user_pro: Optional[str] = None
    ) -> Optional[RoyaltyBreakdown]:
        """
        Complete royalty calculation for a performance
        
        Args:
            gross_ticket_sales: Total ticket sales
            additional_income: Additional income
            country: Country where performance took place
            songs_count: Number of songs performed
            show_type: Show type ("HEADLINE" or "SUPPORT")
            user_pro: User's PRO (collection_society) for international fee lookup
            
        Returns:
            RoyaltyBreakdown with detailed calculation or None if tariff not found
        """
        # Get country tariff (for now, just get the first one - can be enhanced later)
        tariff = await self.get_country_tariff(country)
        if not tariff:
            logger.error(f"Cannot calculate royalty: No tariff data for country {country}")
            return None
        
        logger.info(f"Calculating royalty for {country} ({show_type}): Gross=${gross_ticket_sales}, Additional=${additional_income}, Songs={songs_count}")
        
        # Step 1: Calculate gross pool
        gross_revenue, gross_pool = self.calculate_gross_pool(
            gross_ticket_sales, 
            additional_income, 
            float(tariff.tariff_amount)
        )
        
        # Apply maximum charge cap if applicable
        if tariff.max_admin_charge:
            try:
                max_charge = float(tariff.max_admin_charge)
                if gross_pool > max_charge:
                    logger.info(f"⚠️ Gross Pool ${gross_pool} exceeds maximum charge ${max_charge}. Applying cap.")
                    gross_pool = max_charge
            except (ValueError, TypeError):
                pass  # max_admin_charge might not be a number
        
        # Step 2: Calculate net pool (after admin fees)
        net_pool, admin_fee_amount = self.calculate_net_pool(
            gross_pool, 
            float(tariff.pro_admin_fee)
        )
        
        # Step 2B: Calculate international admin fee (if applicable)
        international_admin_fee_pct = await self.get_international_admin_fee(
            user_pro, 
            tariff.pro
        )
        international_pool, international_admin_fee_amount = self.calculate_international_admin_pool(
            net_pool,
            international_admin_fee_pct
        )
        
        # Step 3: Calculate adjusted net pool (after cultural deductions)
        adjusted_net_pool, cultural_deduction_amount = self.calculate_adjusted_net_pool(
            international_pool,  # Use international_pool instead of net_pool
            float(tariff.cultural_deduction)
        )
        
        # Step 4: Calculate artist share based on show type
        artist_share = self.calculate_artist_share(
            adjusted_net_pool,
            show_type,
            float(tariff.headliner),
            float(tariff.support)
        )
        
        # Step 5: Calculate payment per song
        payment_per_song = self.calculate_payment_per_song(artist_share, songs_count)
        
        # Create breakdown
        breakdown = RoyaltyBreakdown(
            gross_revenue=gross_revenue,
            tariff_pool=gross_pool,
            admin_fee_amount=admin_fee_amount,
            net_pool=net_pool,
            international_admin_fee_amount=international_admin_fee_amount,  # New field
            cultural_deduction_amount=cultural_deduction_amount,
            royalty_pool=artist_share,  # Artist share is the final royalty pool for the artist
            songs_count=songs_count,
            royalty_per_song=payment_per_song
        )
        
        logger.info(f"Final Royalty Calculation Complete: {artist_share} artist share, {payment_per_song} per song")
        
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
    admin_fee: float,
    cultural_deduction: float,
    artist_percentage: float,
    songs_count: int
) -> Dict[str, float]:
    """
    Quick royalty calculation without database lookup
    Useful for estimates or when tariff data is already known
    
    Args:
        gross_ticket_sales: Total ticket sales
        additional_income: Additional income
        tariff_rate: Tariff rate as percentage (e.g., 4.20 for 4.20%)
        admin_fee: Admin fee as percentage (e.g., 23.00 for 23%)
        cultural_deduction: Cultural deduction as percentage (e.g., 10.00 for 10%)
        artist_percentage: Artist share percentage (e.g., 80.00 for 80% headliner)
        songs_count: Number of songs
    
    Returns:
        Dictionary with calculation breakdown
    """
    # Step 1: Gross Pool
    gross_revenue = gross_ticket_sales + additional_income
    gross_pool = gross_revenue * (tariff_rate / 100.0)
    
    # Step 2: Net Pool
    admin_fee_amount = gross_pool * (admin_fee / 100.0)
    net_pool = gross_pool - admin_fee_amount
    
    # Step 3: Adjusted Net Pool
    cultural_deduction_amount = net_pool * (cultural_deduction / 100.0)
    adjusted_net_pool = net_pool - cultural_deduction_amount
    
    # Step 4: Artist Share
    artist_share = adjusted_net_pool * (artist_percentage / 100.0)
    
    # Step 5: Payment Per Song
    payment_per_song = artist_share / songs_count if songs_count > 0 else 0
    
    return {
        "gross_revenue": gross_revenue,
        "gross_pool": gross_pool,
        "admin_fee_amount": admin_fee_amount,
        "net_pool": net_pool,
        "cultural_deduction_amount": cultural_deduction_amount,
        "adjusted_net_pool": adjusted_net_pool,
        "artist_share": artist_share,
        "songs_count": songs_count,
        "payment_per_song": payment_per_song
    }

