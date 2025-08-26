from fastapi import APIRouter, HTTPException, Query
import logging
from ...core.config import settings
from ...services.google_location_service import google_location_service

logger = logging.getLogger(__name__)
router = APIRouter()

@router.get("/search")
async def search_places(query: str = Query(..., description="Search query for places")):
    """
    Search for places using Google Places API
    """
    try:
        places = await google_location_service.search_places(query)
        
        if places is None:
            raise HTTPException(status_code=500, detail="Failed to search places")
        
        return {
            "status": "OK",
            "results": places
        }
        
    except Exception as e:
        logger.error(f"Error in places search: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error")

@router.get("/geocode")
async def reverse_geocode(lat: float = Query(..., description="Latitude"), lng: float = Query(..., description="Longitude")):
    """
    Reverse geocoding using Google Geocoding API
    """
    try:
        location_data = await google_location_service.reverse_geocode(lat, lng)
        
        if location_data is None:
            raise HTTPException(status_code=500, detail="Failed to reverse geocode")
        
        return {
            "status": "OK",
            "results": [location_data]
        }
        
    except Exception as e:
        logger.error(f"Error in reverse geocoding: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error")

@router.get("/venue")
async def search_venue(lat: float = Query(..., description="Latitude"), lng: float = Query(..., description="Longitude")):
    """
    Search for nearby venues using Google Places API
    """
    try:
        # For venue search, we'll use a different approach with the Places API
        if not settings.GOOGLE_PLACES_API_KEY:
            raise HTTPException(status_code=500, detail="Google Places API key not configured")
        
        import aiohttp
        
        url = "https://maps.googleapis.com/maps/api/place/nearbysearch/json"
        params = {
            "location": f"{lat},{lng}",
            "radius": 100,  # 100 meters radius
            "type": "establishment",  # Look for businesses/venues
            "key": settings.GOOGLE_PLACES_API_KEY
        }
        
        async with aiohttp.ClientSession() as session:
            async with session.get(url, params=params) as response:
                if response.status == 200:
                    data = await response.json()
                    
                    if data.get("status") in ["OK", "ZERO_RESULTS"]:
                        venues = []
                        if data.get("results"):
                            for place in data["results"][:3]:  # Limit to 3 venues
                                venue = {
                                    "name": place.get("name", ""),
                                    "address": place.get("vicinity", ""),
                                    "lat": place.get("geometry", {}).get("location", {}).get("lat", lat),
                                    "lng": place.get("geometry", {}).get("location", {}).get("lng", lng),
                                    "types": place.get("types", []),
                                    "rating": place.get("rating"),
                                    "place_id": place.get("place_id")
                                }
                                venues.append(venue)
                        
                        return {
                            "status": "success",
                            "venues": venues,
                            "total_found": len(venues)
                        }
                    else:
                        logger.warning(f"Google Places Nearby Search API error: {data.get('status')}")
                        raise HTTPException(status_code=400, detail=f"Venue search API error: {data.get('status')}")
                else:
                    raise HTTPException(status_code=500, detail="Failed to call Venue Search API")
        
    except Exception as e:
        logger.error(f"Error in venue search: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error")
