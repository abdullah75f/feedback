// Google Maps API types
declare global {
  interface Window {
    google: any;
  }
}

interface GoogleLocationData {
  latitude: number;
  longitude: number;
  accuracy?: number;
  timestamp?: number;
}

// Load Google Maps API dynamically
export const loadGoogleMapsAPI = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (isGoogleMapsLoaded()) {
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY}&libraries=places&loading=async`;
    script.async = true;
    script.onload = () => {
      console.log('✅ Google Maps API loaded successfully');
      resolve();
    };
    script.onerror = () => {
      console.error('❌ Failed to load Google Maps API');
      reject(new Error('Failed to load Google Maps API'));
    };
    document.head.appendChild(script);
  });
};

// Test if Google Maps API is loaded
export const isGoogleMapsLoaded = (): boolean => {
  return typeof window.google !== 'undefined' && window.google.maps;
};

// Test Google Maps API
export const testGoogleMapsAPI = (): void => {
  if (isGoogleMapsLoaded()) {
    console.log('✅ Google Maps API is loaded and available');
    console.log('Available services:', Object.keys(window.google.maps));
  } else {
    console.log('❌ Google Maps API is not loaded');
    console.log('Loading Google Maps API dynamically...');
    loadGoogleMapsAPI().then(() => {
      console.log('✅ Google Maps API loaded and available');
    }).catch((error) => {
      console.error('❌ Failed to load Google Maps API:', error);
    });
  }
};

export const getGoogleEnhancedLocation = async (): Promise<GoogleLocationData> => {
  // Ensure Google Maps API is loaded
  await loadGoogleMapsAPI();
  
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation not supported'));
      return;
    }

    // Use Google's enhanced geolocation with high accuracy
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const locationData: GoogleLocationData = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp
        };
        
        console.log('✅ Google enhanced geolocation successful:', locationData);
        resolve(locationData);
      },
      (error) => {
        console.error('❌ Google enhanced geolocation failed:', error);
        reject(error);
      },
      {
        enableHighAccuracy: true,  // Use GPS for highest accuracy
        timeout: 15000,           // 15 second timeout
        maximumAge: 0             // Don't use cached position
      }
    );
  });
};

export const getGoogleLocationWithFallback = async (): Promise<GoogleLocationData | null> => {
  try {
    // Try Google enhanced geolocation first
    console.log('📍 Trying Google enhanced geolocation...');
    const location = await getGoogleEnhancedLocation();
    return location;
  } catch (error) {
    console.log('❌ Google enhanced geolocation failed.');
    
    // IP-based fallback commented out
    // try {
    //   const { getLocationWithFallback } = await import('./ipGeolocationService');
    //   const ipLocation = await getLocationWithFallback();
    //   
    //   if (ipLocation) {
    //     return {
    //       latitude: ipLocation.latitude,
    //       longitude: ipLocation.longitude
    //     };
    //   }
    // } catch (fallbackError) {
    //   console.error('❌ IP-based fallback also failed:', fallbackError);
    // }
    
    return null;
  }
};
