import { useState, useEffect } from 'react';
// import { getLocationWithFallback } from '../../../services/ipGeolocationService';
import { getGoogleEnhancedLocation } from '../../../services/googleGeolocationService';

interface PermissionStatus {
  microphone: 'granted' | 'denied' | 'prompt' | 'not-supported';
  location: 'granted' | 'denied' | 'prompt' | 'not-supported';
  datetime: 'granted' | 'denied' | 'prompt' | 'not-supported';
}

export const usePermissions = () => {
  const [permissions, setPermissions] = useState<PermissionStatus>({
    microphone: 'prompt',
    location: 'prompt',
    datetime: 'granted' // Date & Time is auto-accessed
  });
  const [isRequesting, setIsRequesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locationData, setLocationData] = useState<any>(null);

  // Check initial permission status
  useEffect(() => {
    checkPermissions();
  }, []);

  const checkPermissions = async () => {
    try {
      // Check microphone permission
      if (navigator.permissions && navigator.permissions.query) {
        try {
          const micPermission = await navigator.permissions.query({ name: 'microphone' as PermissionName });
          setPermissions(prev => ({ ...prev, microphone: micPermission.state }));
        } catch (err) {
          // Microphone permission query not supported
        }
      }

      // Check location permission
      if (navigator.permissions && navigator.permissions.query) {
        try {
          const locationPermission = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
          setPermissions(prev => ({ ...prev, location: locationPermission.state }));
        } catch (err) {
          // Location permission query not supported
        }
      }

      // Date & Time is always available (auto-accessed)
      setPermissions(prev => ({ ...prev, datetime: 'granted' }));
    } catch (err) {
      // Error checking permissions
    }
  };

  const requestMicrophonePermission = async (): Promise<boolean> => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError('Microphone access is not supported in this browser');
        return false;
      }

      console.log('🎤 Requesting microphone permission (will show prompt)...');
      
      // This will ALWAYS trigger the browser permission popup if not already granted
      // Using a unique constraint each time to potentially bypass cache
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          // Add timestamp to make request unique
          channelCount: 1
        },
        video: false 
      });
      
      console.log('✅ Microphone permission granted!');
      
      // Stop the stream immediately after getting permission
      stream.getTracks().forEach(track => track.stop());
      
      setPermissions(prev => ({ ...prev, microphone: 'granted' }));
      setError(null);
      return true;
    } catch (err: any) {
      console.error('❌ Microphone error:', err.name, err.message);
      if (err.name === 'NotAllowedError') {
        setPermissions(prev => ({ ...prev, microphone: 'denied' }));
        setError('Microphone permission denied. Please allow microphone access and try again.');
      } else {
        setError('Microphone access is not supported in this browser');
      }
      return false;
    }
  };

  const requestLocationPermission = async (): Promise<{ granted: boolean; locationData?: any }> => {
    try {
      if (!navigator.geolocation) {
        setError('Location access is not supported in this browser');
        return { granted: false };
      }

      console.log('📍 Requesting location permission with Google enhanced geolocation...');

      // Try Google enhanced geolocation first
      try {
        const googleLocation = await getGoogleEnhancedLocation();
        console.log('✅ Google enhanced geolocation successful:', googleLocation);
        setPermissions(prev => ({ ...prev, location: 'granted' }));
        setError(null);
        setLocationData(googleLocation);
        return { granted: true, locationData: googleLocation };
      } catch (googleError) {
        console.log('❌ Google enhanced geolocation failed, trying fallback strategies...');
      }

      // Fallback to original strategies if Google enhanced fails
      const tryLocationWithStrategy = (strategy: 'quick' | 'standard' | 'fallback') => {
        const configs = {
          quick: { timeout: 2000, enableHighAccuracy: false, maximumAge: 300000 },
          standard: { timeout: 10000, enableHighAccuracy: false, maximumAge: 300000 },
          fallback: { timeout: 8000, enableHighAccuracy: true, maximumAge: 0 }
        };
        
        return new Promise<boolean>((resolve) => {
          const config = configs[strategy];
          const timeoutId = setTimeout(() => {
            console.log(`⏰ ${strategy} strategy timeout`);
            resolve(false);
          }, config.timeout + 1000);

          navigator.geolocation.getCurrentPosition(
            (position) => {
              clearTimeout(timeoutId);
              console.log(`✅ Location obtained with ${strategy} strategy:`, position.coords);
              setPermissions(prev => ({ ...prev, location: 'granted' }));
              setError(null);
              resolve(true);
            },
            (err) => {
              clearTimeout(timeoutId);
              console.log(`❌ ${strategy} strategy failed:`, err.code, err.message);
              resolve(false);
            },
            config
          );
        });
      };





      // Try different strategies for Chrome compatibility
      console.log('🔄 Trying location strategies...');
      
      // Strategy 1: Quick request (low accuracy, fast)
      const quickSuccess = await tryLocationWithStrategy('quick');
      if (quickSuccess) {
        return { granted: true };
      }
      
      // Strategy 2: Standard request
      const standardSuccess = await tryLocationWithStrategy('standard');
      if (standardSuccess) {
        return { granted: true };
      }
      
      // Strategy 3: Fallback with high accuracy (for Chrome CoreLocation issues)
      const fallbackSuccess = await tryLocationWithStrategy('fallback');
      if (fallbackSuccess) {
        return { granted: true };
      }
      
      // Strategy 4: IP-based geolocation (when CoreLocation fails) - COMMENTED OUT
      // console.log('🌐 CoreLocation failed, trying IP-based location...');
      // const ipLocation = await getLocationWithFallback();
      // if (ipLocation) {
      //   console.log('✅ IP-based location successful');
      //   console.log('📍 Storing location data in usePermissions:', ipLocation);
      //   // Store the location data
      //   setLocationData(ipLocation);
      //   // Set location permission as granted even though we're using IP-based location
      //   setPermissions(prev => ({ ...prev, location: 'granted' }));
      //   return { granted: true, locationData: ipLocation };
      // }
      
      // All strategies failed
      console.error('❌ All location strategies failed');
      setPermissions(prev => ({ ...prev, location: 'denied' }));
      
      // Provide specific guidance for different error scenarios
      const isMacOS = navigator.platform.includes('Mac');
      if (isMacOS) {
        setError('Location access failed. Please enable location services: System Preferences → Security & Privacy → Privacy → Location Services → Enable for your browser');
      } else {
        setError('Location access failed. Please check your location settings and try again.');
      }
      return { granted: false };
    } catch (err: any) {
      setPermissions(prev => ({ ...prev, location: 'denied' }));
      setError('Location access is not supported in this browser');
      return { granted: false };
    }
  };

  const requestAllPermissions = async (forcePrompt: boolean = false): Promise<{ success: boolean; locationData?: any }> => {
    setIsRequesting(true);
    setError(null);

    try {
      if (forcePrompt) {
        // Reset permission states to force new prompts
        setPermissions({
          microphone: 'prompt',
          location: 'prompt',
          datetime: 'granted'
        });
        console.log('🔄 Forcing fresh permission prompts...');
      }

      // Always request microphone permission (this will show prompt if not granted)
      console.log('🎤 Requesting microphone permission...');
      const micGranted = await requestMicrophonePermission();
      
      if (!micGranted) {
        setIsRequesting(false);
        return { success: false };
      }

      // Request location permission (will use cached location if available)
      console.log('📍 Requesting location permission...');
      const locationResult = await requestLocationPermission();
      
      if (!locationResult.granted) {
        // For now, allow the app to continue without location
        // Note: Location is currently required but could be made optional in the future
        setIsRequesting(false);
        return { success: true }; // Changed from false to true to allow continuation
      }

      setIsRequesting(false);
      return { success: true, locationData: locationResult.locationData };
    } catch (err) {
      setIsRequesting(false);
      setError('Failed to request permissions');
      return { success: false };
    }
  };

  const allPermissionsGranted = permissions.microphone === 'granted' && permissions.location === 'granted' && permissions.datetime === 'granted';

  return {
    permissions,
    isRequesting,
    error,
    locationData,
    requestAllPermissions,
    allPermissionsGranted,
    checkPermissions
  };
}; 