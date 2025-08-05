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

      console.log('Requesting microphone permission...');
      
      // This will trigger the browser permission popup
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: true,
        video: false 
      });
      
      console.log('Microphone permission granted!');
      
      // Stop the stream immediately after getting permission
      stream.getTracks().forEach(track => track.stop());
      
      setPermissions(prev => ({ ...prev, microphone: 'granted' }));
      setError(null);
      return true;
    } catch (err: any) {
      console.error('Microphone error:', err.name, err.message);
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

      console.log('Requesting location permission...');

      // This will trigger the browser permission popup
      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            console.log('Location permission granted!');
            // Success - permission granted
            setPermissions(prev => ({ ...prev, location: 'granted' }));
            setError(null);
            resolve(true);
          },
          (err) => {
            console.error('Location error:', err.code, err.message);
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
            } else {
              // Timeout or other error
              setPermissions(prev => ({ ...prev, location: 'denied' }));
              setError('Location access timeout. Please try again.');
              resolve(false);
            }
          },
          { 
            timeout: 10000, 
            enableHighAccuracy: false,
            maximumAge: 300000
          }
        );
      });
    } catch (err: any) {
      setPermissions(prev => ({ ...prev, location: 'denied' }));
      setError('Location access is not supported in this browser');
      return false;
    }
  };

  const requestAllPermissions = async (): Promise<boolean> => {
    setIsRequesting(true);
    setError(null);

    try {
      // Request microphone permission first
      const micGranted = await requestMicrophonePermission();
      
      if (!micGranted) {
        setIsRequesting(false);
        return false;
      }

      // Then request location permission
      const locationGranted = await requestLocationPermission();
      
      if (!locationGranted) {
        setIsRequesting(false);
        return false;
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