import type { VenueData } from '../components/dashboard/types';
import { lookupVenue } from '../api/api';

// Venue lookup using backend API (which uses Foursquare + BigDataCloud)
export const lookupVenueFromCoordinates = async (
  latitude: number, 
  longitude: number
): Promise<VenueData | null> => {
  try {
    console.log('📍 Looking up venue for coordinates:', latitude, longitude);
    
    // Use backend API for venue lookup
    const response = await lookupVenue(latitude, longitude);
    
    if (response.ok && response.data) {
      const venueData = response.data;
      return {
        name: venueData.name,
        address: venueData.address,
        coordinates: { lat: venueData.lat, lng: venueData.lng },
        isManualEntry: false
      };
    }
    
    // Log the error response for debugging
    if (!response.ok) {
      console.error('❌ Venue lookup failed');
      console.error('❌ Response:', response);
    }
    
    return null;
  } catch (error) {
    console.error('❌ Venue lookup failed:', error);
    return null;
  }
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

// Get Foursquare API setup instructions
export const getFoursquareSetupInstructions = () => {
  return {
    title: 'Foursquare API Setup (Recommended)',
    steps: [
      '1. Visit https://developer.foursquare.com/',
      '2. Sign up for a free account',
      '3. Create a new project',
      '4. Get your API key',
      '5. Replace FOURSQUARE_API_KEY in venueService.ts',
      '6. Free tier: 950 requests/day'
    ],
    benefits: [
      'Excellent venue detection',
      'Real venue names (not just city/country)',
      'Venue categories and details',
      'Reliable and fast'
    ]
  };
};
