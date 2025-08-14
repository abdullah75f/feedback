import type { VenueData } from '../components/dashboard/types';

// Foursquare API configuration (FREE tier: 950 requests/day)
const FOURSQUARE_API_KEY = 'fsq3/G30XXRAPAYB2YGSKQJN300TZ1JL0YV3Z0D1T2GMAK0P44YRI'; // You'll need to get a free API key
const FOURSQUARE_BASE_URL = 'https://api.foursquare.com/v3';

// Venue lookup using Foursquare Places API (best free option)
export const lookupVenueFromCoordinates = async (
  latitude: number, 
  longitude: number
): Promise<VenueData | null> => {
  try {
    console.log('📍 Looking up venue for coordinates:', latitude, longitude);
    
    // Try Foursquare API first for venue detection
    const venueData = await lookupVenueWithFoursquare(latitude, longitude);
    if (venueData) {
      return venueData;
    }
    
    // Fallback to BigDataCloud for basic location info
    const fallbackData = await lookupVenueWithBigDataCloud(latitude, longitude);
    if (fallbackData) {
      return fallbackData;
    }
    
    return null;
  } catch (error) {
    console.error('❌ Venue lookup failed:', error);
    return null;
  }
};

// Foursquare Places API lookup
const lookupVenueWithFoursquare = async (lat: number, lng: number): Promise<VenueData | null> => {
  try {
    // Note: You'll need to get a free Foursquare API key
    // Visit: https://developer.foursquare.com/
    if (!FOURSQUARE_API_KEY || FOURSQUARE_API_KEY.includes('your_api_key_here')) {
      console.log('⚠️ Foursquare API key not configured, skipping...');
      return null;
    }

    const response = await fetch(
      `${FOURSQUARE_BASE_URL}/places/nearby?ll=${lat},${lng}&radius=100&categories=13000,13002,13003,13004,13005&limit=5`,
      {
        headers: {
          'Authorization': FOURSQUARE_API_KEY,
          'Accept': 'application/json'
        }
      }
    );

    if (!response.ok) {
      throw new Error('Foursquare API request failed');
    }

    const data = await response.json();
    console.log('📍 Foursquare response:', data);

    if (data.results && data.results.length > 0) {
      const venue = data.results[0]; // Get the closest venue
      return {
        name: venue.name,
        address: formatFoursquareAddress(venue),
        coordinates: { lat, lng },
        placeId: venue.fsq_id,
        isManualEntry: false
      };
    }

    return null;
  } catch (error) {
    console.error('❌ Foursquare lookup failed:', error);
    return null;
  }
};

// Format Foursquare address
const formatFoursquareAddress = (venue: any): string => {
  const parts = [];
  
  if (venue.location?.address) parts.push(venue.location.address);
  if (venue.location?.city) parts.push(venue.location.city);
  if (venue.location?.state) parts.push(venue.location.state);
  if (venue.location?.country) parts.push(venue.location.country);
  
  return parts.length > 0 ? parts.join(', ') : 'Address not available';
};

// BigDataCloud fallback (existing implementation)
const lookupVenueWithBigDataCloud = async (lat: number, lng: number): Promise<VenueData | null> => {
  try {
    const response = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
    );
    
    if (!response.ok) {
      throw new Error('BigDataCloud API request failed');
    }
    
    const data = await response.json();
    console.log('📍 BigDataCloud fallback response:', data);
    
    // Extract venue information from BigDataCloud response
    const venueName = extractVenueName(data);
    const address = extractAddress(data);
    
    if (venueName) {
      return {
        name: venueName,
        address: address,
        coordinates: { lat, lng },
        isManualEntry: false
      };
    }
    
    // Fallback: use locality and country if no specific venue found
    if (data.locality && data.countryName) {
      return {
        name: `${data.locality}, ${data.countryName}`,
        address: address,
        coordinates: { lat, lng },
        isManualEntry: false
      };
    }
    
    return null;
  } catch (error) {
    console.error('❌ BigDataCloud fallback failed:', error);
    return null;
  }
};

// Extract venue name from BigDataCloud response
const extractVenueName = (data: any): string | null => {
  // Try different fields that might contain venue information
  const possibleVenueFields = [
    data.venue,
    data.building,
    data.amenity,
    data.landmark,
    data.neighbourhood,
    data.suburb
  ];
  
  for (const field of possibleVenueFields) {
    if (field && typeof field === 'string' && field.trim()) {
      return field.trim();
    }
  }
  
  return null;
};

// Extract formatted address from BigDataCloud response
const extractAddress = (data: any): string => {
  const parts = [];
  
  if (data.street) parts.push(data.street);
  if (data.city) parts.push(data.city);
  if (data.countryName) parts.push(data.countryName);
  
  return parts.length > 0 ? parts.join(', ') : 'Address not available';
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
