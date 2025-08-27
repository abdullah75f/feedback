interface IPLocationData {
  latitude: number;
  longitude: number;
  city?: string;
  country?: string;
  region?: string;
}

interface IPGeolocationService {
  name: string;
  url: string;
  parseResponse: (data: any) => IPLocationData | null;
}

const IP_GEOLOCATION_SERVICES: IPGeolocationService[] = [
  {
    name: 'ipapi.co',
    url: 'https://ipapi.co/json/',
    parseResponse: (data) => {
      if (data.latitude && data.longitude) {
        return {
          latitude: parseFloat(data.latitude),
          longitude: parseFloat(data.longitude),
          city: data.city,
          country: data.country_name,
          region: data.region
        };
      }
      return null;
    }
  },
  {
    name: 'ipapi.com',
    url: 'https://ipapi.com/ip_api.php?ip=',
    parseResponse: (data) => {
      if (data.latitude && data.longitude) {
        return {
          latitude: parseFloat(data.latitude),
          longitude: parseFloat(data.longitude),
          city: data.city,
          country: data.country_name,
          region: data.region
        };
      }
      return null;
    }
  },
  {
    name: 'ipgeolocation.io',
    url: 'https://api.ipgeolocation.io/ipgeo?apiKey=free',
    parseResponse: (data) => {
      if (data.latitude && data.longitude) {
        return {
          latitude: parseFloat(data.latitude),
          longitude: parseFloat(data.longitude),
          city: data.city,
          country: data.country_name,
          region: data.state_prov
        };
      }
      return null;
    }
  },
  {
    name: 'ip-api.com',
    url: 'http://ip-api.com/json/',
    parseResponse: (data) => {
      if (data.lat && data.lon) {
        return {
          latitude: parseFloat(data.lat),
          longitude: parseFloat(data.lon),
          city: data.city,
          country: data.country,
          region: data.regionName
        };
      }
      return null;
    }
  }
];

export const getIPBasedLocation = async (): Promise<IPLocationData | null> => {
  console.log('🌐 Trying IP-based geolocation services...');
  
  for (const service of IP_GEOLOCATION_SERVICES) {
    try {
      console.log(`📍 Trying ${service.name}...`);
      
      const response = await fetch(service.url, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        const locationData = service.parseResponse(data);
        
        if (locationData) {
          console.log(`✅ Location obtained from ${service.name}:`, locationData);
          
          // Try to enhance the location data with Google reverse geocoding
          try {
            const enhancedLocation = await getGoogleReverseGeocode(
              locationData.latitude,
              locationData.longitude
            );
            
            if (enhancedLocation && enhancedLocation.city && enhancedLocation.country) {
              console.log('✅ Enhanced IP location with Google data:', enhancedLocation);
              return enhancedLocation;
            }
          } catch (googleError) {
            console.log('⚠️ Google reverse geocoding failed for IP location, using original data');
          }
          
          return locationData;
        }
      }
    } catch (error) {
      console.log(`❌ ${service.name} failed:`, error);
      continue;
    }
  }
  
  console.log('❌ All IP-based geolocation services failed');
  return null;
};

export const getGoogleReverseGeocode = async (latitude: number, longitude: number): Promise<IPLocationData | null> => {
  try {
    console.log('📍 Getting location details from Google Geocoding API...');
    
    const response = await fetch(`/api/v1/places/geocode?lat=${latitude}&lng=${longitude}`);
    
    if (response.ok) {
      const data = await response.json();
      
      if (data.status === 'OK' && data.results && data.results.length > 0) {
        const result = data.results[0];
        console.log('✅ Google reverse geocoding successful:', result);
        
        return {
          latitude: latitude,
          longitude: longitude,
          city: result.city || null,
          country: result.country || null,
          region: result.region || null
        };
      }
    }
    
    console.log('❌ Google reverse geocoding failed, returning coordinates only');
    return {
      latitude: latitude,
      longitude: longitude
    };
    
  } catch (error) {
    console.error('❌ Error in Google reverse geocoding:', error);
    return {
      latitude: latitude,
      longitude: longitude
    };
  }
};

export const getLocationWithFallback = async (): Promise<IPLocationData | null> => {
  // First try browser geolocation
  if (navigator.geolocation) {
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        const timeoutId = setTimeout(() => {
          reject(new Error('Geolocation timeout'));
        }, 8000);
        
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            clearTimeout(timeoutId);
            resolve(pos);
          },
          (err) => {
            clearTimeout(timeoutId);
            reject(err);
          },
          {
            timeout: 8000,
            enableHighAccuracy: false,
            maximumAge: 300000 // 5 minutes cache
          }
        );
      });
      
      console.log('✅ Browser geolocation successful:', position.coords);
      
      // Use Google reverse geocoding to get city/country information
      const locationData = await getGoogleReverseGeocode(
        position.coords.latitude,
        position.coords.longitude
      );
      
      return locationData;
      
    } catch (error) {
      console.log('❌ Browser geolocation failed, IP-based fallback commented out...');
    }
  }
  
  // IP-based geolocation commented out
  // return await getIPBasedLocation();
  return null;
};
