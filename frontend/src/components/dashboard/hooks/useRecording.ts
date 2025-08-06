import { useState, useEffect, useRef } from 'react';
import { createLiveSession, endLiveSession } from '../../../api/api';
import type { LiveSessionData } from '../../../api/api';

export const useRecording = () => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState('00:00');
  const [seconds, setSeconds] = useState(0);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [location, setLocation] = useState<{latitude?: number, longitude?: number, country?: string, city?: string, locality?: string}>({});
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<Date | null>(null);

  // Get current date and time in UTC
  const getCurrentDateTime = () => {
    const now = new Date();
    const utcDate = now.toISOString().split('T')[0]; // YYYY-MM-DD
    const utcTime = now.toISOString().split('T')[1].split('.')[0]; // HH:MM:SS
    const timezoneOffset = now.getTimezoneOffset(); // Offset in minutes
    return { utcDate, utcTime, timezoneOffset };
  };

  // Get location data
  const getLocationData = async (): Promise<{latitude?: number, longitude?: number, country?: string, city?: string, locality?: string}> => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve({});
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          
          try {
            // Use BigDataCloud for geocoding
            const response = await fetch(
              `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
            );
            const data = await response.json();
            
            resolve({
              latitude,
              longitude,
              country: data.countryName,
              city: data.city || data.locality,
              locality: data.locality
            });
          } catch (error) {
            // Fallback to just coordinates
            resolve({ latitude, longitude });
          }
        },
        () => {
          resolve({});
        },
        { timeout: 10000, enableHighAccuracy: false, maximumAge: 0 } // Use maximumAge: 0 to get fresh location
      );
    });
  };

  const handleToggleRecording = async () => {
    if (!isRecording) {
      // Starting recording
      try {
        // Request microphone permission first
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          console.error('Microphone access is not supported');
          return;
        }

        // Get microphone permission
        const stream = await navigator.mediaDevices.getUserMedia({ 
          audio: true,
          video: false 
        });
        
        // Stop the stream immediately after getting permission
        stream.getTracks().forEach(track => track.stop());

        // Get location and timestamp data
        const locationData = await getLocationData();
        const { utcDate, utcTime, timezoneOffset } = getCurrentDateTime();
        
        setLocation(locationData);
        startTimeRef.current = new Date();

        // Create live session
        const sessionData: LiveSessionData = {
          title: `Live Session - ${utcDate} ${utcTime}`,
          description: 'Live tracking session',
          latitude: locationData.latitude,
          longitude: locationData.longitude,
          country: locationData.country,
          city: locationData.city,
          locality: locationData.locality,
          session_date: utcDate,
          session_time: utcTime,
          timezone_offset: timezoneOffset
        };

        const result = await createLiveSession(sessionData);
        if (result.ok && result.data) {
          setCurrentSessionId(result.data.id);
          setIsRecording(true);
        } else {
          console.error('Failed to create live session:', result.data);
          // Still start recording locally even if API fails
          setIsRecording(true);
        }
      } catch (error) {
        console.error('Error starting recording:', error);
        // Don't start recording if permissions fail
        return;
      }
    } else {
      // Stopping recording
      try {
        if (currentSessionId) {
          // End the live session
          await endLiveSession(currentSessionId, seconds);
        }
      } catch (error) {
        console.error('Error ending live session:', error);
      }
      
      setIsRecording(false);
      setCurrentSessionId(null);
      setLocation({});
    }
  };

  // Timer effect
  useEffect(() => {
    if (isRecording) {
      timerRef.current = window.setInterval(() => {
        setSeconds(prev => {
          const newSeconds = prev + 1;
          const minutes = Math.floor(newSeconds / 60);
          const remainingSeconds = newSeconds % 60;
          setRecordingTime(`${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`);
          return newSeconds;
        });
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setSeconds(0);
      setRecordingTime('00:00');
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isRecording]);

  return {
    isRecording,
    recordingTime,
    handleToggleRecording,
    location,
    currentSessionId
  };
}; 