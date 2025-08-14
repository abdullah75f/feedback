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
      return {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude
      };
    } catch (error) {
      console.log('❌ Browser geolocation failed, trying IP-based fallback...');
    }
  }
  
  // Fallback to IP-based geolocation
  return await getIPBasedLocation();
};
