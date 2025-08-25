import httpx
import logging
from typing import Optional, Dict, Any
from ..core.config import settings
from ..schemas.performance import VenueLookupResponse

logger = logging.getLogger(__name__)

class VenueService:
    
    def __init__(self):
        # Google Places API configuration - lazy load
        self._google_api_key = None
        self.google_places_url = "https://maps.googleapis.com/maps/api/place/nearbysearch/json"
    
    @property
    def google_api_key(self):
        """Lazy load the Google API key when needed"""
        if self._google_api_key is None:
            self._google_api_key = settings.GOOGLE_PLACES_API_KEY
            if not self._google_api_key:
                raise ValueError("GOOGLE_PLACES_API_KEY environment variable is required")
        return self._google_api_key
    
    async def lookup_venue(self, lat: float, lng: float) -> Optional[VenueLookupResponse]:
        """Lookup venue information using Google Places API"""
        
        # Use Google Places API
        venue_data = await self._lookup_with_google_places(lat, lng)
        if venue_data:
            return venue_data
        
        return None
    
    async def _lookup_with_google_places(self, lat: float, lng: float) -> Optional[VenueLookupResponse]:
        """Lookup venue using Google Places API"""
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    self.google_places_url,
                    params={
                        "location": f"{lat},{lng}",
                        "radius": 100,  # 100 meters radius
                        "type": "establishment",  # Look for businesses/venues
                        "key": self.google_api_key
                    },
                    timeout=10.0
                )
                
                if response.status_code == 200:
                    data = response.json()
                    
                    # Check for API errors
                    if data.get("status") != "OK" and data.get("status") != "ZERO_RESULTS":
                        logger.error(f"❌ Google Places API error: {data.get('status')} - {data.get('error_message', 'Unknown error')}")
                        return None
                    
                    if data.get("results") and len(data["results"]) > 0:
                        venue = data["results"][0]  # Get the closest venue
                        
                        return VenueLookupResponse(
                            name=venue.get("name", ""),
                            address=venue.get("vicinity", ""),
                            lat=venue.get("geometry", {}).get("location", {}).get("lat", lat),
                            lng=venue.get("geometry", {}).get("location", {}).get("lng", lng),
                            country=self._extract_country_from_google_venue(venue)
                        )
                
                return None
                
        except Exception as e:
            logger.error(f"❌ Google Places lookup failed: {e}")
            return None
    
    def _extract_country_from_google_venue(self, venue: Dict[str, Any]) -> Optional[str]:
        """Extract country from Google Places venue data"""
        # Try to get country from address components if available
        if venue.get("plus_code") and venue["plus_code"].get("compound_code"):
            # Parse compound code which often includes country
            compound_code = venue["plus_code"]["compound_code"]
            parts = compound_code.split()
            if len(parts) > 1:
                return parts[-1]  # Last part is usually country
        
        # Fallback: try to extract from vicinity
        vicinity = venue.get("vicinity", "")
        if vicinity:
            # Look for common country patterns in vicinity
            import re
            country_patterns = [
                r',\s*([A-Z]{2})$',  # Two-letter country codes
                r',\s*([A-Z][a-z]+)$'  # Country names
            ]
            
            for pattern in country_patterns:
                match = re.search(pattern, vicinity)
                if match:
                    return match.group(1)
        
        return None
