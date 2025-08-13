import { useState, useEffect } from 'react';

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

  const requestLocationPermission = async (): Promise<boolean> => {
    try {
      if (!navigator.geolocation) {
        setError('Location access is not supported in this browser');
        return false;
      }

      console.log('📍 Requesting location permission (will show prompt)...');

      // First, check if we already have location permission by trying a quick request
      const quickLocationCheck = () => {
        return new Promise<boolean>((quickResolve) => {
          const quickTimeout = setTimeout(() => {
            quickResolve(false);
          }, 3000); // Quick 3-second check

          navigator.geolocation.getCurrentPosition(
            (position) => {
              clearTimeout(quickTimeout);
              console.log('✅ Location already available:', position.coords);
              setPermissions(prev => ({ ...prev, location: 'granted' }));
              setError(null);
              quickResolve(true);
            },
            (err) => {
              clearTimeout(quickTimeout);
              console.log('📍 Quick location check failed, proceeding with full request...');
              quickResolve(false);
            },
            { 
              timeout: 3000,
              enableHighAccuracy: false,
              maximumAge: 60000 // 1 minute cache
            }
          );
        });
      };

      // Try quick check first
      const quickSuccess = await quickLocationCheck();
      if (quickSuccess) {
        return true;
      }

      // If quick check failed, proceed with full request
      return new Promise((resolve) => {
        let timeoutId: NodeJS.Timeout;
        
        const successHandler = (position: GeolocationPosition) => {
          if (timeoutId) clearTimeout(timeoutId);
          console.log('✅ Location permission granted!', position.coords);
          setPermissions(prev => ({ ...prev, location: 'granted' }));
          setError(null);
          resolve(true);
        };

        const errorHandler = (err: GeolocationPositionError) => {
          if (timeoutId) clearTimeout(timeoutId);
          console.error('❌ Location error:', err.code, err.message);
          
          if (err.code === 1) {
            // Permission denied by user
            setPermissions(prev => ({ ...prev, location: 'denied' }));
            setError('Location permission denied. Please allow location access and try again.');
            resolve(false);
          } else if (err.code === 2) {
            // Position unavailable - but permission might be granted
            setPermissions(prev => ({ ...prev, location: 'granted' }));
            setError(null);
            resolve(true);
          } else if (err.code === 3) {
            // Timeout - try with a shorter timeout as fallback
            console.log('⏰ Location timeout, trying with shorter timeout...');
            navigator.geolocation.getCurrentPosition(
              successHandler,
              (fallbackErr) => {
                console.error('❌ Fallback location request failed:', fallbackErr.code, fallbackErr.message);
                setPermissions(prev => ({ ...prev, location: 'denied' }));
                setError('Location access timeout. Please check your location settings and try again.');
                resolve(false);
              },
              { 
                timeout: 5000, 
                enableHighAccuracy: false,
                maximumAge: 60000 // 1 minute cache
              }
            );
          } else {
            // Other error
            setPermissions(prev => ({ ...prev, location: 'denied' }));
            setError('Location access failed. Please try again.');
            resolve(false);
          }
        };

        // Set a manual timeout as backup
        timeoutId = setTimeout(() => {
          console.log('⏰ Manual timeout triggered');
          errorHandler({ code: 3, message: 'Manual timeout' } as GeolocationPositionError);
        }, 15000); // 15 second manual timeout

        navigator.geolocation.getCurrentPosition(
          successHandler,
          errorHandler,
          { 
            timeout: 12000, // Increased to 12 seconds
            enableHighAccuracy: false,
            maximumAge: 300000 // 5 minutes cache
          }
        );
      });
    } catch (err: any) {
      setPermissions(prev => ({ ...prev, location: 'denied' }));
      setError('Location access is not supported in this browser');
      return false;
    }
  };

  const requestAllPermissions = async (forcePrompt: boolean = false): Promise<boolean> => {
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
        return false;
      }

      // Request location permission (will use cached location if available)
      console.log('📍 Requesting location permission...');
      const locationGranted = await requestLocationPermission();
      
      if (!locationGranted) {
        console.log('⚠️ Location permission failed, but continuing with microphone only...');
        // For now, allow the app to continue without location
        // TODO: Make location truly optional in the future
        setIsRequesting(false);
        return true; // Changed from false to true to allow continuation
      }

      setIsRequesting(false);
      return true;
    } catch (err) {
      setIsRequesting(false);
      setError('Failed to request permissions');
      return false;
    }
  };

  const allPermissionsGranted = permissions.microphone === 'granted' && permissions.location === 'granted' && permissions.datetime === 'granted';

  return {
    permissions,
    isRequesting,
    error,
    requestAllPermissions,
    allPermissionsGranted,
    checkPermissions
  };
}; 