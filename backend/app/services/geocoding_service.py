"""
Geocoding Service
Converts GPS coordinates to country information
"""
import httpx
import logging
from typing import Optional

logger = logging.getLogger(__name__)


class GeocodingService:
    """Service for reverse geocoding GPS coordinates to country"""
    
    @staticmethod
    async def get_country_from_coordinates(lat: float, lng: float) -> Optional[str]:
        """
        Get country name from GPS coordinates using Google Geocoding API
        
        Args:
            lat: Latitude
            lng: Longitude
            
        Returns:
            Country name or None if not found
        """
        try:
            # Using Google Maps Geocoding API via backend
            # Note: This assumes you have a /places/geocode endpoint set up
            # Alternatively, you can call Google API directly with your API key
            
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"http://localhost:8000/api/v1/places/geocode",
                    params={"lat": lat, "lng": lng},
                    timeout=10.0
                )
                
                if response.status_code == 200:
                    data = response.json()
                    # The response format is: {"status": "OK", "results": [location_data]}
                    if data.get("status") == "OK" and data.get("results") and len(data["results"]) > 0:
                        location_data = data["results"][0]
                        country = location_data.get("country")
                        
                        if country:
                            logger.info(f"📍 Derived country from GPS ({lat}, {lng}): {country}")
                            return country
                
                logger.warning(f"Could not derive country from coordinates ({lat}, {lng}), response: {data if response.status_code == 200 else 'HTTP error'}")
                return None
                
        except Exception as e:
            logger.error(f"Error in reverse geocoding: {e}")
            return None
    
    @staticmethod
    def get_country_from_address(address: str) -> Optional[str]:
        """
        Extract country from address string
        Simple fallback method when GPS lookup fails
        
        Args:
            address: Full address string
            
        Returns:
            Country name or None
        """
        # List of common countries to look for in address
        common_countries = [
            "United Kingdom", "UK", "England", "Scotland", "Wales", "Northern Ireland",
            "United States", "USA", "US",
            "France", "Germany", "Spain", "Italy", "Portugal",
            "Australia", "Canada", "Ireland", "Netherlands", "Belgium",
            "Sweden", "Norway", "Denmark", "Finland",
            "Austria", "Switzerland", "Poland", "Czech Republic"
        ]
        
        address_upper = address.upper()
        
        # Check for UK variants
        if any(uk in address_upper for uk in ["UK", "UNITED KINGDOM", "ENGLAND", "SCOTLAND", "WALES"]):
            return "United Kingdom"
        
        # Check for US variants
        if any(us in address_upper for us in ["USA", "UNITED STATES", "US"]):
            return "United States"
        
        # Check other countries
        for country in common_countries:
            if country.upper() in address_upper:
                return country
        
        logger.warning(f"Could not extract country from address: {address}")
        return None
    
    @staticmethod
    async def determine_country(
        lat: Optional[float],
        lng: Optional[float],
        address: Optional[str] = None
    ) -> str:
        """
        Determine country from GPS coordinates or address
        Falls back to Unknown if unable to determine
        
        Args:
            lat: Latitude (optional)
            lng: Longitude (optional)
            address: Address string (optional)
            
        Returns:
            Country name (defaults to "Unknown")
        """
        # Try GPS lookup first
        if lat is not None and lng is not None:
            country = await GeocodingService.get_country_from_coordinates(lat, lng)
            if country:
                return country
        
        # Try address extraction as fallback
        if address:
            country = GeocodingService.get_country_from_address(address)
            if country:
                return country
        
        # Default to Unknown if unable to determine
        logger.info("⚠️ Could not determine country from coordinates or address, returning Unknown")
        return "Unknown"


# Create singleton instance
geocoding_service = GeocodingService()

