from fastapi import APIRouter, HTTPException, Query
import httpx
import logging
from ...core.config import settings

logger = logging.getLogger(__name__)
router = APIRouter()

GOOGLE_API_KEY = settings.GOOGLE_PLACES_API_KEY
if not GOOGLE_API_KEY:
    raise ValueError("GOOGLE_PLACES_API_KEY environment variable is required")

@router.get("/search")
async def search_places(query: str = Query(..., description="Search query for places")):
    """
    Proxy endpoint for Google Places API Text Search
    """
    try:
        async with httpx.AsyncClient() as client:
            url = f"https://maps.googleapis.com/maps/api/place/textsearch/json"
            params = {
                "query": query,
                "key": GOOGLE_API_KEY
            }
            
            response = await client.get(url, params=params)
            response.raise_for_status()
            
            data = response.json()
            
            # Check if Google API returned an error
            if data.get("status") != "OK":
                logger.warning(f"Google Places API error: {data.get('status')} - {data.get('error_message', 'Unknown error')}")
                raise HTTPException(status_code=400, detail=f"Places API error: {data.get('status')}")
            
            return data
            
    except httpx.RequestError as e:
        logger.error(f"Request error calling Google Places API: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to call Places API")
    except Exception as e:
        logger.error(f"Unexpected error in places search: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error")

@router.get("/geocode")
async def reverse_geocode(lat: float = Query(..., description="Latitude"), lng: float = Query(..., description="Longitude")):
    """
    Proxy endpoint for Google Geocoding API (reverse geocoding)
    """
    try:
        async with httpx.AsyncClient() as client:
            url = f"https://maps.googleapis.com/maps/api/geocode/json"
            params = {
                "latlng": f"{lat},{lng}",
                "key": GOOGLE_API_KEY
            }
            
            response = await client.get(url, params=params)
            response.raise_for_status()
            
            data = response.json()
            
            # Check if Google API returned an error
            if data.get("status") != "OK":
                logger.warning(f"Google Geocoding API error: {data.get('status')} - {data.get('error_message', 'Unknown error')}")
                raise HTTPException(status_code=400, detail=f"Geocoding API error: {data.get('status')}")
            
            return data
            
    except httpx.RequestError as e:
        logger.error(f"Request error calling Google Geocoding API: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to call Geocoding API")
    except Exception as e:
        logger.error(f"Unexpected error in reverse geocoding: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error")

@router.get("/venue")
async def search_venue(lat: float = Query(..., description="Latitude"), lng: float = Query(..., description="Longitude")):
    """
    Proxy endpoint for Google Places API to find nearby venues
    """
    try:
        async with httpx.AsyncClient() as client:
            url = f"https://maps.googleapis.com/maps/api/place/nearbysearch/json"
            params = {
                "location": f"{lat},{lng}",
                "radius": 100,  # 100 meters radius
                "type": "establishment",  # Look for businesses/venues
                "key": GOOGLE_API_KEY
            }
            
            response = await client.get(url, params=params)
            response.raise_for_status()
            
            data = response.json()
            
            # Check if Google API returned an error
            if data.get("status") != "OK" and data.get("status") != "ZERO_RESULTS":
                logger.warning(f"Google Places Nearby Search API error: {data.get('status')} - {data.get('error_message', 'Unknown error')}")
                raise HTTPException(status_code=400, detail=f"Venue search API error: {data.get('status')}")
            
            # Process results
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
            
    except httpx.RequestError as e:
        logger.error(f"Request error calling Google Places Nearby Search API: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to call Venue Search API")
    except Exception as e:
        logger.error(f"Unexpected error in venue search: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error")
