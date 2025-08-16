import httpx
from typing import Optional, Dict, Any
import os
from ..schemas.performance import VenueLookupResponse

class VenueService:
    
    def __init__(self):
        # Foursquare API configuration
        self.foursquare_api_key = os.getenv("FOURSQUARE_API_KEY", "fsq3/G30XXRAPAYB2YGSKQJN300TZ1JL0YV3Z0D1T2GMAK0P44YRI")
        self.foursquare_base_url = "https://api.foursquare.com/v3"
        
        # BigDataCloud API (fallback)
        self.bigdatacloud_base_url = "https://api.bigdatacloud.net/data/reverse-geocode-client"
    
    async def lookup_venue(self, lat: float, lng: float) -> Optional[VenueLookupResponse]:
        """Lookup venue information using Foursquare API with BigDataCloud fallback"""
        
        # Try Foursquare API first
        venue_data = await self._lookup_with_foursquare(lat, lng)
        if venue_data:
            return venue_data
        
        # Fallback to BigDataCloud
        venue_data = await self._lookup_with_bigdatacloud(lat, lng)
        if venue_data:
            return venue_data
        
        return None
    
    async def _lookup_with_foursquare(self, lat: float, lng: float) -> Optional[VenueLookupResponse]:
        """Lookup venue using Foursquare Places API"""
        try:
            # Check if API key is configured
            if not self.foursquare_api_key or self.foursquare_api_key == "fsq3/your_api_key_here":
                print("⚠️ Foursquare API key not configured, skipping...")
                return None
            
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.foursquare_base_url}/places/nearby",
                    params={
                        "ll": f"{lat},{lng}",
                        "radius": 100,
                        "categories": "13000,13002,13003,13004,13005",  # Music venues, bars, etc.
                        "limit": 5
                    },
                    headers={
                        "Authorization": self.foursquare_api_key,
                        "Accept": "application/json"
                    },
                    timeout=10.0
                )
                
                if response.status_code == 200:
                    data = response.json()
                    
                    if data.get("results") and len(data["results"]) > 0:
                        venue = data["results"][0]  # Get the closest venue
                        
                        return VenueLookupResponse(
                            name=venue["name"],
                            address=self._format_foursquare_address(venue),
                            lat=lat,
                            lng=lng,
                            place_id=venue.get("fsq_id"),
                            country=venue.get("location", {}).get("country")
                        )
                
                return None
                
        except Exception as e:
            print(f"❌ Foursquare lookup failed: {e}")
            return None
    
    async def _lookup_with_bigdatacloud(self, lat: float, lng: float) -> Optional[VenueLookupResponse]:
        """Lookup venue using BigDataCloud API (fallback)"""
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    self.bigdatacloud_base_url,
                    params={
                        "latitude": lat,
                        "longitude": lng,
                        "localityLanguage": "en"
                    },
                    timeout=10.0
                )
                
                if response.status_code == 200:
                    data = response.json()
                    
                    # Extract venue information
                    venue_name = self._extract_venue_name(data)
                    address = self._extract_address(data)
                    
                    if venue_name:
                        return VenueLookupResponse(
                            name=venue_name,
                            address=address,
                            lat=lat,
                            lng=lng,
                            country=data.get("countryName")
                        )
                    
                    # Fallback: use locality and country
                    if data.get("locality") and data.get("countryName"):
                        return VenueLookupResponse(
                            name=f"{data['locality']}, {data['countryName']}",
                            address=address,
                            lat=lat,
                            lng=lng,
                            country=data.get("countryName")
                        )
                
                return None
                
        except Exception as e:
            print(f"❌ BigDataCloud lookup failed: {e}")
            return None
    
    def _format_foursquare_address(self, venue: Dict[str, Any]) -> str:
        """Format Foursquare venue address"""
        parts = []
        
        location = venue.get("location", {})
        if location.get("address"):
            parts.append(location["address"])
        if location.get("city"):
            parts.append(location["city"])
        if location.get("state"):
            parts.append(location["state"])
        if location.get("country"):
            parts.append(location["country"])
        
        return ", ".join(parts) if parts else "Address not available"
    
    def _extract_venue_name(self, data: Dict[str, Any]) -> Optional[str]:
        """Extract venue name from BigDataCloud response"""
        possible_venue_fields = [
            data.get("venue"),
            data.get("building"),
            data.get("amenity"),
            data.get("landmark"),
            data.get("neighbourhood"),
            data.get("suburb")
        ]
        
        for field in possible_venue_fields:
            if field and isinstance(field, str) and field.strip():
                return field.strip()
        
        return None
    
    def _extract_address(self, data: Dict[str, Any]) -> str:
        """Extract formatted address from BigDataCloud response"""
        parts = []
        
        if data.get("street"):
            parts.append(data["street"])
        if data.get("city"):
            parts.append(data["city"])
        if data.get("countryName"):
            parts.append(data["countryName"])
        
        return ", ".join(parts) if parts else "Address not available"
