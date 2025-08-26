import aiohttp
import logging
from typing import Optional, Dict, Any
from app.core.config import settings

logger = logging.getLogger(__name__)

class GoogleLocationService:
    def __init__(self):
        self.api_key = settings.GOOGLE_PLACES_API_KEY
        self.base_url = "https://maps.googleapis.com/maps/api"
    
    async def reverse_geocode(self, latitude: float, longitude: float) -> Optional[Dict[str, Any]]:
        """
        Convert coordinates to address components using Google Geocoding API
        """
        if not self.api_key:
            logger.error("Google Places API key not configured")
            return None
        
        try:
            url = f"{self.base_url}/geocode/json"
            params = {
                'latlng': f"{latitude},{longitude}",
                'key': self.api_key,
                'result_type': 'country|locality'
            }
            
            async with aiohttp.ClientSession() as session:
                async with session.get(url, params=params) as response:
                    if response.status == 200:
                        data = await response.json()
                        
                        if data.get('status') == 'OK' and data.get('results'):
                            result = data['results'][0]
                            location_data = {
                                'latitude': latitude,
                                'longitude': longitude,
                                'formatted_address': result.get('formatted_address'),
                                'country': None,
                                'city': None,
                                'region': None
                            }
                            
                            # Extract address components
                            for component in result.get('address_components', []):
                                types = component.get('types', [])
                                
                                if 'country' in types:
                                    location_data['country'] = component.get('long_name')
                                elif 'locality' in types:
                                    location_data['city'] = component.get('long_name')
                                elif 'administrative_area_level_1' in types:
                                    location_data['region'] = component.get('long_name')
                            
                            logger.info(f"Reverse geocoding successful: {location_data}")
                            return location_data
                        else:
                            logger.warning(f"Google Geocoding API returned status: {data.get('status')}")
                            return None
                    else:
                        logger.error(f"Google Geocoding API request failed: {response.status}")
                        return None
                        
        except Exception as e:
            logger.error(f"Error in reverse geocoding: {e}")
            return None
    
    async def geocode(self, address: str) -> Optional[Dict[str, Any]]:
        """
        Convert address to coordinates using Google Geocoding API
        """
        if not self.api_key:
            logger.error("Google Places API key not configured")
            return None
        
        try:
            url = f"{self.base_url}/geocode/json"
            params = {
                'address': address,
                'key': self.api_key
            }
            
            async with aiohttp.ClientSession() as session:
                async with session.get(url, params=params) as response:
                    if response.status == 200:
                        data = await response.json()
                        
                        if data.get('status') == 'OK' and data.get('results'):
                            result = data['results'][0]
                            location = result['geometry']['location']
                            
                            location_data = {
                                'latitude': location['lat'],
                                'longitude': location['lng'],
                                'formatted_address': result.get('formatted_address'),
                                'country': None,
                                'city': None,
                                'region': None
                            }
                            
                            # Extract address components
                            for component in result.get('address_components', []):
                                types = component.get('types', [])
                                
                                if 'country' in types:
                                    location_data['country'] = component.get('long_name')
                                elif 'locality' in types:
                                    location_data['city'] = component.get('long_name')
                                elif 'administrative_area_level_1' in types:
                                    location_data['region'] = component.get('long_name')
                            
                            logger.info(f"Geocoding successful: {location_data}")
                            return location_data
                        else:
                            logger.warning(f"Google Geocoding API returned status: {data.get('status')}")
                            return None
                    else:
                        logger.error(f"Google Geocoding API request failed: {response.status}")
                        return None
                        
        except Exception as e:
            logger.error(f"Error in geocoding: {e}")
            return None
    
    async def search_places(self, query: str) -> Optional[list]:
        """
        Search for places using Google Places API
        """
        if not self.api_key:
            logger.error("Google Places API key not configured")
            return None
        
        try:
            url = f"{self.base_url}/place/textsearch/json"
            params = {
                'query': query,
                'key': self.api_key,
                'type': 'geocode'
            }
            
            async with aiohttp.ClientSession() as session:
                async with session.get(url, params=params) as response:
                    if response.status == 200:
                        data = await response.json()
                        
                        if data.get('status') == 'OK':
                            places = []
                            for place in data.get('results', []):
                                location = place['geometry']['location']
                                place_data = {
                                    'name': place.get('name'),
                                    'formatted_address': place.get('formatted_address'),
                                    'latitude': location['lat'],
                                    'longitude': location['lng'],
                                    'place_id': place.get('place_id')
                                }
                                places.append(place_data)
                            
                            logger.info(f"Places search successful: found {len(places)} places")
                            return places
                        else:
                            logger.warning(f"Google Places API returned status: {data.get('status')}")
                            return None
                    else:
                        logger.error(f"Google Places API request failed: {response.status}")
                        return None
                        
        except Exception as e:
            logger.error(f"Error in places search: {e}")
            return None

# Create a singleton instance
google_location_service = GoogleLocationService()
