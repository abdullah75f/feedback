import type { VenueData } from '../components/dashboard/types';

// Interface for venue data from API
interface VenueApiData {
  name: string;
  address: string;
  lat: number;
  lng: number;
  types: string[];
  rating: number | null;
  place_id: string;
}

// Venue lookup using Google Places API via backend proxy - returns all venues
export const lookupAllVenuesFromCoordinates = async (
  latitude: number, 
  longitude: number
): Promise<VenueData[]> => {
  try {
    console.log('📍 Looking up venues for coordinates:', latitude, longitude);
    
    // Use Google Places API via backend proxy
    const response = await fetch(`/api/v1/places/venue?lat=${latitude}&lng=${longitude}`);
    
    if (response.ok) {
      const data = await response.json();
      
      if (data.status === 'success' && data.venues && data.venues.length > 0) {
        // Convert all venues to VenueData format
        return data.venues.map((venue: VenueApiData) => ({
          name: venue.name,
          address: venue.address,
          coordinates: { lat: venue.lat, lng: venue.lng },
          isManualEntry: false,
          rating: venue.rating,
          types: venue.types,
          placeId: venue.place_id
        }));
      }
    }
    
    // Log the error response for debugging
    if (!response.ok) {
      console.error('❌ Venue lookup failed');
      console.error('❌ Response:', response);
    }
    
    return [];
  } catch (error) {
    console.error('❌ Venue lookup failed:', error);
    return [];
  }
};

// Backward compatibility - returns first venue only
export const lookupVenueFromCoordinates = async (
  latitude: number, 
  longitude: number
): Promise<VenueData | null> => {
  const venues = await lookupAllVenuesFromCoordinates(latitude, longitude);
  return venues.length > 0 ? venues[0] : null;
};

// Validate manual venue entry
export const validateVenueEntry = (name: string, address: string): boolean => {
  return name.trim().length > 0 && address.trim().length > 0;
};

// Format venue display name
export const formatVenueDisplay = (venue: VenueData): string => {
  if (venue.isManualEntry) {
    return `${venue.name} (Manual Entry)`;
  }
  return venue.name;
};

// Format venue types for display
export const formatVenueTypes = (types: string[]): string => {
  if (!types || types.length === 0) return '';
  
  // Filter out generic types and format the rest
  const displayTypes = types
    .filter(type => !['point_of_interest', 'establishment', 'locality', 'political'].includes(type))
    .map(type => type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()));
  
  return displayTypes.slice(0, 2).join(' • ');
};

// Get Google Places API setup instructions
export const getGooglePlacesSetupInstructions = () => {
  return {
    title: 'Google Places API Setup (Currently Active)',
    steps: [
      '1. Visit https://console.cloud.google.com/',
      '2. Create a new project or select existing',
      '3. Enable Places API and Geocoding API',
      '4. Create API credentials',
      '5. Add GOOGLE_PLACES_API_KEY to .env file',
      '6. Free tier: $200 credit/month'
    ],
    benefits: [
      'World-class venue detection',
      'Real venue names and addresses',
      'Venue ratings and details',
      'Highly reliable and accurate',
      'Global coverage'
    ]
  };
};
