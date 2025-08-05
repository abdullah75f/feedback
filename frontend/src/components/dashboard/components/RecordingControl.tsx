import { useState, useEffect, memo } from 'react';
import { GradientMic } from './GradientMic';
import { LiveAudioVisualizer } from './AudioVisualizer';
import { useRecording } from '../hooks/useRecording';
import { usePermissions } from '../hooks/usePermissions';

// Simple location display component
const LocationDisplay = ({ location }: { location: string }) => {
  return <span>{location}</span>;
};

export const RecordingControl = () => {
  const { isRecording, recordingTime, handleToggleRecording } = useRecording();
  const { permissions, isRequesting, error, requestAllPermissions, allPermissionsGranted } = usePermissions();
  const [location, setLocation] = useState<string>('Getting location...');



  // Location effect - only run once
  useEffect(() => {
    if (!navigator.geolocation) {
      setLocation('Location not supported');
      return;
    }

    const getLocationName = async (latitude: number, longitude: number) => {
      try {
        // Using a CORS-friendly geocoding service
        const response = await fetch(
          `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
        );
        const data = await response.json();
        
        if (data.city && data.countryName) {
          return `${data.city}, ${data.countryName} (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
        } else if (data.locality && data.countryName) {
          return `${data.locality}, ${data.countryName} (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
        }
        return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
      } catch (error) {
        // Fallback to coordinates if geocoding fails
        return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
      }
    };

    const tryGetLocation = async (attempt = 1, maxAttempts = 3) => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          const locationName = await getLocationName(latitude, longitude);
          setLocation(locationName);
        },
        (err) => {
          if (err.code === 1) {
            setLocation('Location access denied');
          } else if (err.code === 2 && attempt < maxAttempts) {
            // Position unavailable - try again after delay
            setTimeout(() => {
              tryGetLocation(attempt + 1, maxAttempts);
            }, attempt * 2000); // 2s, 4s, 6s delays
          } else if (err.code === 2) {
            setLocation('Location unavailable');
          } else if (err.code === 3) {
            setLocation('Location timeout');
          } else {
            setLocation(`Location error (${err.code})`);
          }
        },
        { 
          timeout: 15000,
          enableHighAccuracy: false,
          maximumAge: 600000
        }
      );
    };

    tryGetLocation();
  }, []);

  return (
    <div className="bg-gray-50 rounded-lg border border-gray-200 p-6 md:p-4">
      <div className="text-center">
        {/* Gradient Mic Button */}
        <div className="flex justify-center mb-6 md:mb-3">
          <GradientMic 
            recording={isRecording} 
            onToggle={handleToggleRecording}
          />
        </div>

        {/* Audio Bars Icon */}
        <div className="flex justify-center mb-6 md:mb-3">
          <LiveAudioVisualizer isRecording={isRecording} />
        </div>

        {/* Title */}
        <h2 className="text-xl md:text-xl font-semibold text-gray-900 mb-3 md:mb-2">
          Track Your Set
        </h2>

        {/* Status */}
        <p className="text-sm md:text-sm text-gray-500 mb-6 md:mb-3">
          {isRecording ? 'Recording in progress...' : 'Ready to track'}
        </p>

        {/* Timer */}
        <div className="text-4xl md:text-3xl font-bold text-gray-900 mb-4 md:mb-2">
          {recordingTime}
        </div>

        {/* Location */}
        <div className="flex items-center justify-center mb-4 md:mb-2">
          <div className="flex items-center space-x-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
            <svg className="w-4 h-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="text-sm font-medium text-blue-700">
              <LocationDisplay location={location} />
            </span>
          </div>
        </div>
        
        {/* Location Help */}
        <p className="text-xs text-gray-400 mb-4">
          {navigator.platform.includes('Mac') && location === 'Location unavailable' && (
            <div>
              <span>
                💡 On macOS: System Preferences → Security & Privacy → Privacy → Location Services → Enable for your browser
              </span>
              <br />
              <button 
                onClick={async () => {
                  setLocation('Getting location...');
                  
                  const getLocationName = async (latitude: number, longitude: number) => {
                    try {
                      const response = await fetch(
                        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
                      );
                      const data = await response.json();
                      
                      if (data.city && data.countryName) {
                        return `${data.city}, ${data.countryName} (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
                      } else if (data.locality && data.countryName) {
                        return `${data.locality}, ${data.countryName} (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
                      }
                      return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
                    } catch (error) {
                      return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
                    }
                  };

                  navigator.geolocation.getCurrentPosition(
                    async (position) => {
                      const { latitude, longitude } = position.coords;
                      const locationName = await getLocationName(latitude, longitude);
                      setLocation(locationName);
                    },
                    (err) => {
                      setLocation('Location unavailable');
                    },
                    { timeout: 10000, enableHighAccuracy: false, maximumAge: 0 }
                  );
                }}
                className="mt-2 text-blue-500 hover:text-blue-700 underline text-xs"
              >
                🔄 Retry Location
              </button>
            </div>
          )}
          {location === 'Location unavailable' && !navigator.platform.includes('Mac') && (
            <span>
              💡 Enable location services in your device settings
            </span>
          )}
        </p>

        {/* Error Display */}
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="text-xs text-red-600">
              {error}
            </div>
          </div>
        )}

        {/* Start Recording Button */}
        <button
          onClick={async () => {
            if (!isRecording) {
              // If not recording, request permissions first
              const permissionsGranted = await requestAllPermissions();
              if (permissionsGranted) {
                handleToggleRecording();
              }
            } else {
              // If already recording, just stop
              handleToggleRecording();
            }
          }}
          disabled={isRequesting}
          className={`px-8 py-3 md:px-6 md:py-2 rounded-lg font-medium transition-colors text-white ${
            isRecording 
              ? 'bg-gray-600 hover:bg-gray-700' 
              : isRequesting
              ? 'bg-gray-400 cursor-not-allowed'
              : 'bg-red-500 hover:bg-red-600'
          }`}
        >
          {isRequesting ? 'Requesting Permissions...' : isRecording ? 'Stop Recording' : 'Start Recording'}
        </button>
      </div>
    </div>
  );
}; 