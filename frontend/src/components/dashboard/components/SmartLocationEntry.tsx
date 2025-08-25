import React, { useState, useEffect } from 'react';

interface LocationData {
  latitude: number;
  longitude: number;
  city?: string;
  country?: string;
  source: 'gps' | 'manual' | 'ip';
}

interface SmartLocationEntryProps {
  onLocationSet: (location: LocationData) => void;
  onCancel: () => void;
  isVisible: boolean;
  currentLocation?: LocationData | null;
}

interface LocationResult {
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  display_name: string;
  type: 'country_city' | 'city_only';
}

export const SmartLocationEntry: React.FC<SmartLocationEntryProps> = ({
  onLocationSet,
  onCancel,
  isVisible,
  currentLocation
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [locationSuggestions, setLocationSuggestions] = useState<LocationResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<LocationResult | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);

  // Function to reset all state when modal is closed/cancelled
  const resetState = () => {
    setSearchQuery('');
    setLocationSuggestions([]);
    setSelectedLocation(null);
    setErrors([]);
    setShowDropdown(false);
    setIsSearching(false);
  };

  // Handle cancel with state reset
  const handleCancel = () => {
    resetState();
    onCancel();
  };

  // API-based location search will replace hardcoded countries

  // Reset state when modal becomes invisible  
  useEffect(() => {
    if (!isVisible) {
      resetState();
    }
  }, [isVisible]);

  // Pre-fill with current location if available
  useEffect(() => {
    if (currentLocation && isVisible) {
      const locationText = `${currentLocation.city || ''}, ${currentLocation.country || ''}`.replace(/^, |, $/, '');
      setSearchQuery(locationText);
      setSelectedLocation({
        name: currentLocation.city || '',
        country: currentLocation.country || '',
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        display_name: locationText,
        type: 'city_only'
      });
    }
  }, [currentLocation, isVisible]);

  const searchLocations = async (query: string) => {
    if (!query || query.length < 2) {
      setLocationSuggestions([]);
      setShowDropdown(false);
      return;
    }

    setIsSearching(true);
    try {
      // Use Google Places API for high-quality location search (via backend proxy)
      const locations: LocationResult[] = [];

      // Google Places API - Text Search (via backend proxy)
      try {
        const placesResponse = await fetch(
          `/api/v1/places/search?query=${encodeURIComponent(query)}`
        );
        
        if (placesResponse.ok) {
          const placesData = await placesResponse.json();
          if (placesData.results && placesData.results.length > 0) {
            const placesLocations = placesData.results
              .slice(0, 8) // Limit to 8 results
              .map((place: any) => {
                // Extract city and country from formatted_address
                const addressParts = place.formatted_address?.split(', ') || [];
                let cityName = place.name;
                let countryName = '';
                
                // Try to get city and country from address components
                if (addressParts.length >= 2) {
                  countryName = addressParts[addressParts.length - 1];
                  // For cities, use the place name as city
                  if (place.types?.includes('locality') || place.types?.includes('administrative_area_level_1')) {
                    cityName = place.name;
                  }
                }
                
                return {
                  name: cityName,
                  country: countryName,
                  latitude: place.geometry?.location?.lat || 0,
                  longitude: place.geometry?.location?.lng || 0,
                  display_name: `${cityName}${countryName ? ', ' + countryName : ''}`,
                  type: 'country_city' as const
                };
              })
              .filter((location: any) => location.latitude !== 0 && location.longitude !== 0);

            locations.push(...placesLocations);
          }
        }
      } catch (placesError) {
        console.log('Google Places API failed, trying alternative...');
      }

      // Fallback: Use GeoNames API if Google Places didn't work
      if (locations.length < 3) {
        try {
          const geoNamesResponse = await fetch(
            `https://secure.geonames.org/searchJSON?q=${encodeURIComponent(query)}&maxRows=5&username=demo&style=full`
          );
          
          if (geoNamesResponse.ok) {
            const geoData = await geoNamesResponse.json();
            if (geoData.geonames) {
              const geoLocations = geoData.geonames
                .filter((place: any) => place.lat && place.lng && place.countryName)
                .map((place: any) => ({
                  name: place.name,
                  country: place.countryName,
                  latitude: parseFloat(place.lat),
                  longitude: parseFloat(place.lng),
                  display_name: `${place.name}, ${place.countryName}`,
                  type: 'country_city' as const
                }));
              locations.push(...geoLocations);
            }
          }
        } catch (geoError) {
          console.log('GeoNames API also failed');
        }
      }

      // Final fallback: Popular cities
      if (locations.length === 0) {
        const popularCities = [
          { name: 'New York', country: 'United States', lat: 40.7128, lng: -74.0060 },
          { name: 'London', country: 'United Kingdom', lat: 51.5074, lng: -0.1278 },
          { name: 'Tokyo', country: 'Japan', lat: 35.6762, lng: 139.6503 },
          { name: 'Paris', country: 'France', lat: 48.8566, lng: 2.3522 },
          { name: 'Berlin', country: 'Germany', lat: 52.5200, lng: 13.4050 },
          { name: 'Sydney', country: 'Australia', lat: -33.8688, lng: 151.2093 },
          { name: 'Toronto', country: 'Canada', lat: 43.6532, lng: -79.3832 },
          { name: 'Dubai', country: 'United Arab Emirates', lat: 25.2048, lng: 55.2708 }
        ].filter(city => 
          city.name.toLowerCase().includes(query.toLowerCase()) ||
          city.country.toLowerCase().includes(query.toLowerCase())
        );

        const fallbackLocations = popularCities.map(city => ({
          name: city.name,
          country: city.country,
          latitude: city.lat,
          longitude: city.lng,
          display_name: `${city.name}, ${city.country}`,
          type: 'country_city' as const
        }));
        
        locations.push(...fallbackLocations);
      }

      // Remove duplicates and limit results
      const uniqueLocations = locations
        .filter((location, index, self) => 
          index === self.findIndex(l => l.display_name === location.display_name)
        )
        .slice(0, 10);

      setLocationSuggestions(uniqueLocations);
      setShowDropdown(uniqueLocations.length > 0);
      
      // Only set error if no locations found AND no location is currently selected
      if (uniqueLocations.length === 0 && !selectedLocation) {
        setErrors(['No locations found. Try a different search term.']);
      } else if (uniqueLocations.length > 0) {
        setErrors([]); // Clear errors when we have results
      }
      
    } catch (error) {
      console.error('All location search APIs failed:', error);
      setLocationSuggestions([]);
      setShowDropdown(false);
      
      // Only show error if no location is currently selected
      if (!selectedLocation) {
        setErrors(['Location search failed. Please try again.']);
      }
    } finally {
      setIsSearching(false);
    }
  };

  // Debounced search for locations
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      searchLocations(searchQuery);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('.location-dropdown') && !target.closest('.location-input')) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const selectLocation = (location: LocationResult) => {
    setSelectedLocation(location);
    setSearchQuery(location.display_name);
    setShowDropdown(false);
    setLocationSuggestions([]);
    setErrors([]);

    // Immediately convert and set the location
    const locationData: LocationData = {
      latitude: location.latitude,
      longitude: location.longitude,
      city: location.name,
      country: location.country,
      source: 'manual'
    };

    // Immediately call onLocationSet to close modal
    onLocationSet(locationData);
  };



  const getCurrentLocationManually = async () => {
    if (!navigator.geolocation) {
      setErrors(['Geolocation is not supported by this browser']);
      return;
    }

    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          timeout: 10000,
          enableHighAccuracy: true
        });
      });

      // Try to get city/country from reverse geocoding using Google (via backend proxy)
      try {
        const response = await fetch(
          `/api/v1/places/geocode?lat=${position.coords.latitude}&lng=${position.coords.longitude}`
        );
        
        if (response.ok) {
          const data = await response.json();
          if (data.results && data.results.length > 0) {
            const result = data.results[0];
            let city = '';
            let country = '';
            
            // Extract city and country from address components
            result.address_components?.forEach((component: any) => {
              if (component.types.includes('locality')) {
                city = component.long_name;
              } else if (component.types.includes('administrative_area_level_1') && !city) {
                city = component.long_name;
              } else if (component.types.includes('country')) {
                country = component.long_name;
              }
            });
            
            const locationData: LocationData = {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              city: city || 'Current Location',
              country: country || 'Unknown',
              source: 'gps'
            };
            
            onLocationSet(locationData);
            return;
          }
        }
        
        // Fallback: Just use coordinates without city/country
        const locationData: LocationData = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          city: 'Current Location',
          country: 'Unknown',
          source: 'gps'
        };
        
        onLocationSet(locationData);
        
      } catch (error) {
        // Fallback: Just use coordinates
        const locationData: LocationData = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          city: 'Current Location',
          country: 'Unknown',
          source: 'gps'
        };
        
        onLocationSet(locationData);
      }
    } catch (error) {
      setErrors(['Failed to get current location. Please select manually.']);
    }
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Blurred Background Overlay */}
      <div className="absolute inset-0 bg-white/90 backdrop-blur-lg" />
      
      {/* Modal Content */}
      <div className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Set Your Location
            </h3>
            <button
              onClick={handleCancel}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>

          <p className="text-sm text-gray-600 mb-4">
            GPS location is not available. Please search for your location below.
          </p>

          {/* Try GPS Again Button */}
          <button
            onClick={getCurrentLocationManually}
            className="w-full mb-6 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium flex items-center justify-center"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Try GPS Again
          </button>

          {/* Single Location Search Field */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Search Location
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  if (searchQuery && locationSuggestions.length > 0) {
                    setShowDropdown(true);
                  }
                }}
                placeholder="Type country or city (e.g., 'United States', 'London', 'Tokyo')..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 location-input"
              />
              {isSearching && (
                <div className="absolute right-3 top-2.5">
                  <svg className="animate-spin h-4 w-4 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                  </svg>
                </div>
              )}
            </div>

            {/* Location Suggestions */}
            {showDropdown && locationSuggestions.length > 0 && (
              <div className="mt-2 border border-gray-300 rounded-lg max-h-48 overflow-y-auto bg-white shadow-lg location-dropdown">
                {locationSuggestions.map((location, index) => (
                  <button
                    key={index}
                    onClick={() => selectLocation(location)}
                    className="w-full px-3 py-2 text-left text-sm hover:bg-blue-50 border-b border-gray-200 last:border-b-0 transition-colors"
                  >
                    <div className="font-medium text-gray-900">
                      {location.display_name}
                    </div>
                    <div className="text-gray-500 text-xs">
                      📍 {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Quick Examples */}
            <div className="mt-2">
              <p className="text-xs text-gray-500 mb-2">Try searching for:</p>
              <div className="flex flex-wrap gap-1">
                {[
                  'New York', 'London', 'Tokyo', 'Berlin', 'Sydney'
                ].map((example) => (
                  <button
                    key={example}
                    onClick={() => setSearchQuery(example)}
                    className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          </div>



          {/* Errors */}
          {errors.length > 0 && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <ul className="text-sm text-red-700 space-y-1">
                {errors.map((error, index) => (
                  <li key={index}>• {error}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-3 mt-6">
            <button
              onClick={handleCancel}
              className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SmartLocationEntry;
