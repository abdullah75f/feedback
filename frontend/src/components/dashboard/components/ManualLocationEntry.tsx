import React, { useState, useEffect } from 'react';

interface LocationData {
  latitude: number;
  longitude: number;
  city?: string;
  country?: string;
  source: 'gps' | 'manual' | 'ip';
}

interface ManualLocationEntryProps {
  onLocationSet: (location: LocationData) => void;
  onCancel: () => void;
  isVisible: boolean;
  currentLocation?: LocationData | null;
}

export const ManualLocationEntry: React.FC<ManualLocationEntryProps> = ({
  onLocationSet,
  onCancel,
  isVisible,
  currentLocation
}) => {
  const [coordinates, setCoordinates] = useState({
    latitude: '',
    longitude: ''
  });
  const [cityCountry, setCityCountry] = useState({
    city: '',
    country: ''
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  // Pre-fill with current location if available
  useEffect(() => {
    if (currentLocation && isVisible) {
      setCoordinates({
        latitude: currentLocation.latitude.toString(),
        longitude: currentLocation.longitude.toString()
      });
      setCityCountry({
        city: currentLocation.city || '',
        country: currentLocation.country || ''
      });
    }
  }, [currentLocation, isVisible]);

  const validateCoordinates = (lat: string, lon: string): string[] => {
    const errors: string[] = [];
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lon);

    if (isNaN(latitude) || latitude < -90 || latitude > 90) {
      errors.push('Latitude must be between -90 and 90');
    }
    if (isNaN(longitude) || longitude < -180 || longitude > 180) {
      errors.push('Longitude must be between -180 and 180');
    }

    return errors;
  };

  const searchLocation = async (query: string) => {
    if (!query || query.length < 3) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      // Use Nominatim (OpenStreetMap) for geocoding - free and no API key required
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(query)}`
      );
      
      if (response.ok) {
        const results = await response.json();
        setSearchResults(results.map((result: any) => ({
          display_name: result.display_name,
          lat: parseFloat(result.lat),
          lon: parseFloat(result.lon),
          city: result.address?.city || result.address?.town || result.address?.village || '',
          country: result.address?.country || ''
        })));
      }
    } catch (error) {
      console.error('Location search failed:', error);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearchQueryChange = (query: string) => {
    setSearchQuery(query);
    // Debounce search
    const timeoutId = setTimeout(() => {
      searchLocation(query);
    }, 500);

    return () => clearTimeout(timeoutId);
  };

  const selectSearchResult = (result: any) => {
    setCoordinates({
      latitude: result.lat.toString(),
      longitude: result.lon.toString()
    });
    setCityCountry({
      city: result.city,
      country: result.country
    });
    setSearchQuery(result.display_name);
    setSearchResults([]);
    setErrors([]);
  };

  const handleSubmit = () => {
    const validationErrors = validateCoordinates(coordinates.latitude, coordinates.longitude);
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    const location: LocationData = {
      latitude: parseFloat(coordinates.latitude),
      longitude: parseFloat(coordinates.longitude),
      city: cityCountry.city || undefined,
      country: cityCountry.country || undefined,
      source: 'manual'
    };

    onLocationSet(location);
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

      setCoordinates({
        latitude: position.coords.latitude.toString(),
        longitude: position.coords.longitude.toString()
      });
      setErrors([]);

      // Try to get city/country from reverse geocoding
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${position.coords.latitude}&lon=${position.coords.longitude}`
        );
        if (response.ok) {
          const data = await response.json();
          setCityCountry({
            city: data.address?.city || data.address?.town || data.address?.village || '',
            country: data.address?.country || ''
          });
        }
      } catch (error) {
        console.error('Reverse geocoding failed:', error);
      }
    } catch (error) {
      setErrors(['Failed to get current location. Please enter coordinates manually.']);
    }
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Set Location Manually
            </h3>
            <button
              onClick={onCancel}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>

          <p className="text-sm text-gray-600 mb-4">
            GPS location is not available. Please search for your location or enter coordinates manually.
          </p>

          {/* Try GPS Again Button */}
          <button
            onClick={getCurrentLocationManually}
            className="w-full mb-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
          >
            🌍 Try GPS Again
          </button>

          {/* Location Search */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Search for a location
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchQueryChange(e.target.value)}
                placeholder="e.g., Madison Square Garden, New York"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {isSearching && (
                <div className="absolute right-3 top-2.5">
                  <svg className="animate-spin h-4 w-4 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                  </svg>
                </div>
              )}
            </div>

            {/* Search Results */}
            {searchResults.length > 0 && (
              <div className="mt-2 border border-gray-300 rounded-lg max-h-48 overflow-y-auto">
                {searchResults.map((result, index) => (
                  <button
                    key={index}
                    onClick={() => selectSearchResult(result)}
                    className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 border-b border-gray-200 last:border-b-0"
                  >
                    <div className="font-medium text-gray-900 truncate">
                      {result.display_name}
                    </div>
                    <div className="text-gray-500 text-xs">
                      {result.lat.toFixed(4)}, {result.lon.toFixed(4)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Manual Coordinates */}
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Latitude (-90 to 90)
              </label>
              <input
                type="number"
                step="0.000001"
                value={coordinates.latitude}
                onChange={(e) => setCoordinates(prev => ({ ...prev, latitude: e.target.value }))}
                placeholder="e.g., 40.750580"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Longitude (-180 to 180)
              </label>
              <input
                type="number"
                step="0.000001"
                value={coordinates.longitude}
                onChange={(e) => setCoordinates(prev => ({ ...prev, longitude: e.target.value }))}
                placeholder="e.g., -73.993584"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  City (optional)
                </label>
                <input
                  type="text"
                  value={cityCountry.city}
                  onChange={(e) => setCityCountry(prev => ({ ...prev, city: e.target.value }))}
                  placeholder="New York"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Country (optional)
                </label>
                <input
                  type="text"
                  value={cityCountry.country}
                  onChange={(e) => setCityCountry(prev => ({ ...prev, country: e.target.value }))}
                  placeholder="United States"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Errors */}
          {errors.length > 0 && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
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
              onClick={onCancel}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!coordinates.latitude || !coordinates.longitude}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              Set Location
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ManualLocationEntry;