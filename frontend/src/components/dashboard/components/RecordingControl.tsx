import { useState, useEffect } from 'react';
import { GradientMic } from './GradientMic';
import { LiveAudioVisualizer } from './AudioVisualizer';
import { useRecording } from '../hooks/useRecording';
import { usePermissions } from '../hooks/usePermissions';
import { useBatteryDataMonitor } from '../../../hooks/useBatteryDataMonitor';
// import { getLocationWithFallback } from '../../../services/ipGeolocationService';
import { SongConfirmationModal } from './SongConfirmationModal';
import { PostConfirmationWorkflow } from './PostConfirmationWorkflow';
import { ManualSongSelectionModal } from './ManualSongSelectionModal';
import { BatteryDataWarnings } from './BatteryDataWarnings';
import { SecurityWarning } from './SecurityWarning';
import { OfflineStatus } from './OfflineStatus';
import { SmartLocationEntry } from './SmartLocationEntry';

import { getDetectedSongs, uploadSetListAudio, setupFeatureDatabase, resetRecordedAudio, disableServerLiveRecording} from '../../../api/api';
import PerformanceWarningModal from './PerformanceWarningModal';
import OfflineHandler from './OfflineHandler';
import LongSetHandler from './LongSetHandler';

import MatchingFailure from './MatchingFailure';
import type { DetectedSong, LPRSubmission } from '../types';

// Simple location display component
const LocationDisplay = ({ location }: { location: string }) => {
  return <span>{location}</span>;
};

// Song detection display component
const SongDetectionDisplay = ({ songDetection }: { songDetection: any }) => {
  if (!songDetection || !songDetection.detected_song) {
    return <span className="text-gray-500">No song detected</span>;
  }

  return (
    <div className="text-left">
      <div className="font-medium text-green-700">{songDetection.detected_song}</div>
      {songDetection.confidence_score && (
        <div className="text-xs text-gray-600">
          Confidence: {(songDetection.confidence_score * 100).toFixed(1)}%
        </div>
      )}
    </div>
  );
};

export const RecordingControl = () => {
  const { 
    // permissions, 
    isRequesting, 
    error: permissionsError, 
    locationData: permissionsLocationData,
    requestAllPermissions 
  } = usePermissions();
  const { 
    startMonitoring, 
    stopMonitoring,
    trackDataTransfer
  } = useBatteryDataMonitor();
  
  // Manual location entry state (moved up before useRecording)
  const [showManualLocation, setShowManualLocation] = useState(false);
  const [manualLocationData, setManualLocationData] = useState<any>(null);
  
  const { 
    isRecording, 
    isPaused,
    recordingTime, 
    handleStopRecordingAttempt,
    handleToggleRecording,
    pauseRecording,
    resumeRecording,
    location: locationData,
    latestSongDetection,
    isProcessing,
    isWaitingForLocation: isWaitingForLocationFromRecording,
    error: recordingError,
    setLatestSongDetection
  } = useRecording(trackDataTransfer, permissionsLocationData || manualLocationData);
  
  // Combine location waiting states from both hooks
  const isWaitingForLocation = isWaitingForLocationFromRecording || isRequesting;
  
  // Start/stop battery and data monitoring with recording
  useEffect(() => {
    if (isRecording && !isPaused) {
      startMonitoring();
    } else if (!isRecording) {
      stopMonitoring();
    }
  }, [isRecording, isPaused, startMonitoring, stopMonitoring]);
  
  // Song confirmation state
  const [showSongConfirmation, setShowSongConfirmation] = useState(false);
  const [detectedSongs, setDetectedSongs] = useState<DetectedSong[]>([]);
  const [isProcessingSongs, setIsProcessingSongs] = useState(false);
  
  // Post-confirmation workflow state
  const [showPostConfirmation, setShowPostConfirmation] = useState(false);
  const [confirmedSongs, setConfirmedSongs] = useState<DetectedSong[]>([]);
  
  // Manual song selection state
  const [showManualSongSelection, setShowManualSongSelection] = useState(false);
  const [manualUploadData, setManualUploadData] = useState<{
    selectedSongs: any[];
    otherSongs: { title: string; artist: string }[];
  } | undefined>(undefined);
  
  // Track if this is a pre-recorded upload (no GPS needed)
  const [isPreRecordedUpload, setIsPreRecordedUpload] = useState(false);

  
  // Performance and edge case handling state
  const [showPerformanceWarning, setShowPerformanceWarning] = useState(false);
  const [showMatchingFailure, setShowMatchingFailure] = useState(false);
  const [failedSongs, setFailedSongs] = useState<any[]>([]);
  const [recordingDuration, setRecordingDuration] = useState(0);

  const onMicToggle = async () => {
    if (!isRecording) {
      // Step 1: Request basic permissions (mic + location attempt)
      const result = await requestAllPermissions();
      if (!result.success) return;
      
      console.log('📍 After requestAllPermissions, result:', result);
      console.log('📍 After requestAllPermissions, permissionsLocationData:', permissionsLocationData);
      
      // Use the location data from the result if available
      const locationDataToUse = result.locationData || permissionsLocationData;
      
      // Step 2: Wait for location resolution or failure
      await new Promise<boolean>((resolve) => {
        const checkLocation = () => {
          if (!isWaitingForLocation) {
            // Location process completed (success or failure)
            resolve(true);
          } else {
            // Still waiting, check again
            setTimeout(checkLocation, 100);
          }
        };
        checkLocation();
      });
      
      // Step 3: Handle location failure - offer manual entry
      const lat = (locationDataToUse as any)?.latitude;
      const lon = (locationDataToUse as any)?.longitude;
      const hasLocation = typeof lat === 'number' && typeof lon === 'number';
      
      console.log('📍 Location check in onMicToggle:', {
        locationDataToUse,
        permissionsLocationData,
        lat,
        lon,
        hasLocation,
        isWaitingForLocation
      });
      
      if (!hasLocation) {
        console.log('❌ No location data, showing manual location entry');
        setShowManualLocation(true);
        return; // Wait for manual location or skip
      }
      
      console.log('✅ Location data available, proceeding to performance warning');
      // Step 4: Show performance warning before starting recording
      setShowPerformanceWarning(true);
      return;
    }
    handleToggleRecording();
  };

  // Handle recording stop and song detection

  // Unified file select handler
  const handleSetListUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 1 && !files[0].webkitRelativePath) {
      const file = files[0];

      await handleStopRecordingAttempt();
      
      // Mark this as a pre-recorded upload (no GPS coordinates needed)
      setIsPreRecordedUpload(true);
      
      // Show processing state
      setIsProcessingSongs(true);
      setShowSongConfirmation(true);

      try {
        await disableServerLiveRecording();
        await resetRecordedAudio();
        await setupFeatureDatabase();
        // Send over audio
        await uploadSetListAudio(file);

        // Simulate song detection API call
        const songs = await getDetectedSongs();
        setDetectedSongs(songs);
      } catch (error) {
        console.error('Error detecting songs:', error);
        setDetectedSongs([]);
      } finally {
        setIsProcessingSongs(false);
      }

    }
  };

  // Handle recording stop and song detection
  const handleRecordingStop = async () => {
    handleToggleRecording();
    
    // Mark this as NOT a pre-recorded upload (uses GPS from mic recording)
    setIsPreRecordedUpload(false);
    
    // Show processing state
    setIsProcessingSongs(true);
    setShowSongConfirmation(true);
    
    try {
      // Use the latest live detection result instead of calling getDetectedSongs
      if (latestSongDetection && latestSongDetection.detected_song) {
        // Convert live detection result to the format expected by SongConfirmationModal
        // Convert recordingTime string to seconds
        const recordingTimeSeconds = parseFloat(recordingTime) || 0;
        
        const liveDetectedSong = {
          confidence: latestSongDetection.confidence_score || 0.5,
          song: `${latestSongDetection.matched_song_artist || 'Unknown Artist'}/${latestSongDetection.matched_song_title}`,
          t1: 0, // Start time for live detection
          t2: recordingTimeSeconds // End time based on recording duration
        };
        setDetectedSongs([liveDetectedSong]);
      } else {
        // Fallback to getDetectedSongs if no live detection result
        const songs = await getDetectedSongs();
        setDetectedSongs(songs);
      }
    } catch (error) {
      console.error('Error detecting songs:', error);
      setDetectedSongs([]);
    } finally {
      setIsProcessingSongs(false);
    }
  };

  
  const handleSongConfirmation = (confirmedSongs: DetectedSong[]) => {
    
    setConfirmedSongs(confirmedSongs);
    setShowSongConfirmation(false);
    setDetectedSongs([]);
    
    // Start post-confirmation workflow
    setShowPostConfirmation(true);
  };

  const handleSongConfirmationCancel = () => {
    setShowSongConfirmation(false);
    setDetectedSongs([]);
  };

  // Performance warning handlers
  const handlePerformanceWarningAccept = () => {
    setShowPerformanceWarning(false);
    handleToggleRecording();
  };

  const handlePerformanceWarningDecline = () => {
    setShowPerformanceWarning(false);
  };



  // Long set handlers
  const handleSplitRecording = () => {
    
    handleToggleRecording(); // Stop current recording
    // Start new recording segment
    setTimeout(() => {
      handleToggleRecording();
    }, 1000);
  };

  // Matching failure handlers
  const handleRetrySong = (_songId: string) => {
    
    // Implement retry logic
  };

  const handleLogAsUnknown = (songId: string) => {
    
    setFailedSongs(prev => prev.filter(song => song.id !== songId));
  };

  const handleMatchingFailureClose = () => {
    setShowMatchingFailure(false);
  };

  // Track recording duration for long set handling
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (isRecording) {
      interval = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } else {
      setRecordingDuration(0);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRecording]);

  const handlePostConfirmationComplete = (_submission: LPRSubmission) => {
    
    // TODO: Send submission to backend
    // Reset all workflow states
    setShowPostConfirmation(false);
    setShowSongConfirmation(false);
    setConfirmedSongs([]);
    setDetectedSongs([]);
    setManualUploadData(undefined);
    setIsPreRecordedUpload(false);
    setIsProcessingSongs(false);
    setLatestSongDetection(null); // Clear live song detection
  };

  const handlePostConfirmationCancel = () => {
    // Reset all workflow states
    setShowPostConfirmation(false);
    setShowSongConfirmation(false);
    setConfirmedSongs([]);
    setDetectedSongs([]);
    setManualUploadData(undefined);
    setIsPreRecordedUpload(false);
    setIsProcessingSongs(false);
    setLatestSongDetection(null); // Clear live song detection
  };
  const [location, setLocation] = useState<string>('Tap mic to allow location');
  
  // Remove automatic permission request - only request when mic button is clicked



  // Update displayed location when hook provides coordinates (no auto permission request)
  useEffect(() => {
    const lat = (locationData as any)?.latitude;
    const lon = (locationData as any)?.longitude;
    const locationError = (locationData as any)?.error;
    
    // Handle manual location data
    if (manualLocationData) {
      const { venue, city, country } = manualLocationData;
      setLocation(`${venue ? venue + ', ' : ''}${city}, ${country} (Manual)`);
      return;
    }
    
    if (locationError) {
      setLocation('Location unavailable');
      return;
    }
    
    if (typeof lat === 'number' && typeof lon === 'number') {
      // Show coords immediately
      setLocation(`${lat.toFixed(4)}, ${lon.toFixed(4)}`);

      // Then attempt reverse geocoding for city, country (non-blocking)
      let canceled = false;
      const fetchPrettyName = async () => {
        // Try a small chain of free reverse-geocoding endpoints with CORS
        const endpoints = [
          `https://geocode.maps.co/reverse?lat=${lat}&lon=${lon}`,
          `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
        ];
        for (const url of endpoints) {
          try {
            const resp = await fetch(url, { cache: 'no-store' });
            const data = await resp.json().catch(() => ({} as any));
            if (canceled) return;

            // geocode.maps.co shape
            const address = (data as any).address;
            const localityMapsCo = address?.city || address?.town || address?.village || address?.hamlet || address?.suburb;
            const countryMapsCo = address?.country;

            // bigdatacloud shape
            const localityBDC = (data as any).city || (data as any).locality;
            const countryBDC = (data as any).countryName;

            const pretty = (localityMapsCo && countryMapsCo && `${localityMapsCo}, ${countryMapsCo}`)
              || (localityBDC && countryBDC && `${localityBDC}, ${countryBDC}`)
              || null;
            if (pretty) {
              setLocation(`${pretty} (${lat.toFixed(4)}, ${lon.toFixed(4)})`);
              break;
            }
          } catch {
            // try next endpoint
          }
        }
      };
      fetchPrettyName();
      return () => {
        canceled = true;
      };
    } else if (lat === null && lon === null && !locationError) {
      setLocation('Location unavailable');
    }
  }, [locationData, manualLocationData]);

  return (
    <OfflineHandler>
      <LongSetHandler 
        recordingDuration={recordingDuration}
        onSplitRecording={handleSplitRecording}
      >
        <div className="bg-gray-50 rounded-lg border border-gray-200 p-6 md:p-4 relative">
          {/* Security Badge - Top Right Corner */}
          <div className="absolute top-3 right-3 z-50">
            <SecurityWarning />
          </div>
          
      <div className="text-center">
        {/* Visualizer with floating mic control and a small helper text before recording */}
        <div className="relative w-full max-w-2xl mx-auto mb-10">
          <LiveAudioVisualizer isRecording={isRecording} isPaused={isPaused} />
          {!isRecording && (
            <div className="absolute -bottom-4 left-4 hidden md:flex items-center gap-2 rounded-full bg-white/85 backdrop-blur px-3 py-1 text-xs font-medium text-gray-700 ring-1 ring-gray-200 shadow-sm">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Click the mic to start recording
            </div>
          )}
          <div className="absolute -bottom-4 right-4">
            <GradientMic recording={isRecording} onToggle={isRecording ? handleRecordingStop : onMicToggle} />
          </div>
        </div>

        {/* Title */}
        <h2 className="text-xl md:text-xl font-semibold text-gray-900 mb-3 md:mb-2">
          Track Your Set
        </h2>

        {/* Status */}
        <p className="text-sm md:text-sm text-gray-500 mb-6 md:mb-3">
          {isWaitingForLocation 
            ? 'Getting location...' 
            : isRecording 
            ? 'Recording in progress...' 
            : 'Ready to track'
          }
        </p>

        {/* Timer */}
        <div className="text-4xl md:text-3xl font-bold text-gray-900 mb-4 md:mb-2">
          {recordingTime}
          {isPaused && (
            <span className="text-lg text-amber-600 ml-2">⏸️ PAUSED</span>
          )}
        </div>

        {/* Pause/Resume Controls */}
        {isRecording && (
          <div className="flex items-center justify-center gap-3 mb-4">
            <button
              onClick={isPaused ? resumeRecording : pauseRecording}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                isPaused 
                  ? 'bg-green-600 hover:bg-green-700 text-white' 
                  : 'bg-amber-600 hover:bg-amber-700 text-white'
              }`}
            >
              {isPaused ? '▶️ Resume' : '⏸️ Pause'}
            </button>
            <button
              onClick={handleRecordingStop}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors"
            >
              ⏹️ Stop
            </button>
          </div>
        )}

        {/* Battery and Data Warnings */}
        <BatteryDataWarnings 
          isRecording={isRecording} 
          onPauseRequested={pauseRecording}
        />

        {/* Offline Status */}
        <OfflineStatus />

        {/* Location */}
        <div className="flex items-center justify-center mb-4 md:mb-2">
          <div className="flex items-center space-x-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
            <svg className="w-4 h-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="text-sm font-medium text-blue-700">
              {isWaitingForLocation ? 'Getting location...' : <LocationDisplay location={location} />}
            </span>
            {location === 'Location unavailable' && (
              <button
                onClick={() => setShowManualLocation(true)}
                className="ml-2 text-xs text-blue-600 hover:text-blue-800 underline"
              >
                Set Manually
              </button>
            )}
          </div>
        </div>

        {/* Song Detection Display - Show prominently when music is found */}

      <div className="text-center">
        {/* Upload buttons - Centered */}
        <div className="flex flex-col items-center gap-4 mb-10">
          {/* Manual Upload Button */}
          <button
            onClick={() => setShowManualSongSelection(true)}
            className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-8 py-3 rounded-lg text-sm font-medium cursor-pointer hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-md hover:shadow-lg"
          >
            📝 Manual Upload
          </button>
          
          {/* Upload Pre-Recorded Button */}
          <label className="inline-block">
            <input
              type="file"
              multiple
              accept="audio/*,.mp3,.wav,.aac,.flac"
              onChange={handleSetListUpload}
              className="hidden"
            />
            <span className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-3 rounded-lg text-sm font-medium cursor-pointer hover:from-blue-700 hover:to-blue-800 transition-all duration-200 block text-center shadow-md hover:shadow-lg">
              Upload Pre-Recorded
            </span>
          </label>
        </div>
        </div>

        {latestSongDetection && latestSongDetection.detected_song ? (
          <div className="mb-6 p-6 bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl shadow-lg">
            <div className="text-center">
              <div className="flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-green-600 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                </svg>
                <h3 className="text-xl font-bold text-green-800">🎵 Music Detected!</h3>
              </div>
              
              <div className="mb-4">
                <div className="text-2xl font-bold text-green-700 mb-2">
                  {latestSongDetection.matched_song_title}
                </div>
                {latestSongDetection.matched_song_artist && latestSongDetection.matched_song_artist !== "Unknown" && (
                  <div className="text-lg text-green-600 mb-2">
                    by {latestSongDetection.matched_song_artist}
                  </div>
                )}
                {latestSongDetection.confidence_score && (
                  <div className="text-sm text-green-600">
                    Confidence: {(latestSongDetection.confidence_score * 100).toFixed(1)}%
                  </div>
                )}
              </div>
              
              <div className="text-sm text-green-600 mb-4">
                Processing time: {latestSongDetection.processing_time?.toFixed(2)}s
              </div>
              
              {/* Continue Recording Button */}
              <button
                onClick={() => {
                  // Clear the song detection and continue recording
                  if (isRecording) {
                    // If already recording, just clear the detection
                    setLatestSongDetection(null);
                  } else {
                    // If not recording, start a new session
                    handleToggleRecording();
                  }
                }}
                className="px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition-colors"
              >
                {isRecording ? 'Clear Detection' : 'Continue Recording'}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Original UI - Only show when no music is detected */}
            {/* Song Detection */}
            <div className="flex items-center justify-center mb-4 md:mb-2">
              <div className="flex items-center space-x-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2 min-w-[200px]">
                <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                </svg>
                <div className="text-sm font-medium text-green-700">
                  <SongDetectionDisplay songDetection={latestSongDetection} />
                </div>
              </div>
            </div>

            {/* Processing/Pause Status */}
            {(isProcessing && !isPaused) && (
              <div className="flex items-center justify-center mb-4">
                <div className="flex items-center space-x-2 bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2">
                  <svg className="animate-spin h-4 w-4 text-yellow-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span className="text-sm font-medium text-yellow-700">Processing audio chunk...</span>
                </div>
              </div>
            )}
            
            {/* Paused Status */}
            {isPaused && (
              <div className="flex items-center justify-center mb-4">
                <div className="flex items-center space-x-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  <svg className="w-4 h-4 text-amber-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  <span className="text-sm font-medium text-amber-700">Recording paused - audio processing stopped</span>
                </div>
              </div>
            )}
            
            {/* Location Help */}
            <div className="text-xs text-gray-400 mb-4">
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
                        } catch {
                          return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
                        }
                      };

                      navigator.geolocation.getCurrentPosition(
                        async (position) => {
                          const { latitude, longitude } = position.coords;
                          const locationName = await getLocationName(latitude, longitude);
                          setLocation(locationName);
                        },
                        () => {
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
              {locationData && locationData.error && (
                <div className="text-yellow-600">
                  📍 Using approximate location (IP-based). For more accurate location, enable GPS in your device settings.
                </div>
              )}
            </div>

            {/* Error Display */}
            {(permissionsError || recordingError) && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                <div className="text-xs text-red-600">
                  {permissionsError || recordingError}
                </div>
              </div>
            )}

        {/* Removed secondary text button to keep the mic as primary control */}

            {/* Removed extra info lines for cleaner UI */}
          </>
        )}
      </div>

      {/* Song Confirmation Modal */}
      <SongConfirmationModal
        isVisible={showSongConfirmation}
        detectedSongs={detectedSongs}
        onConfirm={handleSongConfirmation}
        onCancel={handleSongConfirmationCancel}
        isProcessing={isProcessingSongs}
      />

      {/* Post-Confirmation Workflow */}
      <PostConfirmationWorkflow
        isVisible={showPostConfirmation}
        confirmedSongs={confirmedSongs}
        coordinates={isPreRecordedUpload ? null : (locationData ? { lat: locationData.latitude, lng: locationData.longitude } : null)}
        onComplete={handlePostConfirmationComplete}
        onCancel={handlePostConfirmationCancel}
        manualUploadData={manualUploadData}
      />

      {/* Performance Warning Modal */}
      <PerformanceWarningModal
        isOpen={showPerformanceWarning}
        onAccept={handlePerformanceWarningAccept}
        onDecline={handlePerformanceWarningDecline}
      />



      {/* Matching Failure Modal */}
      <MatchingFailure
        isOpen={showMatchingFailure}
        failedSongs={failedSongs}
        onRetry={handleRetrySong}
        onLogAsUnknown={handleLogAsUnknown}
        onClose={handleMatchingFailureClose}
      />
      
      {/* Manual Location Entry Modal */}
      <SmartLocationEntry
        isVisible={showManualLocation}
        currentLocation={manualLocationData}
        onLocationSet={(location) => {
          setManualLocationData(location);
          setShowManualLocation(false);
  
          // Continue to performance warning after manual location is set
          setShowPerformanceWarning(true);
        }}
        onCancel={() => {
          setShowManualLocation(false);
  
          // Cancel the entire recording flow - return to normal dashboard state
        }}
      />

      {/* Manual Song Selection Modal */}
      <ManualSongSelectionModal
        isVisible={showManualSongSelection}
        onConfirm={(selectedSongs, otherSongs) => {
          // Mark this as a manual upload (no GPS coordinates needed)
          setIsPreRecordedUpload(true);
          
          // Store manual upload data for later use
          setManualUploadData({
            selectedSongs,
            otherSongs
          });
          
          // Convert selected songs to DetectedSong format
          const detectedSongs: DetectedSong[] = [
            ...selectedSongs.map(song => ({
              song: `${song.audd_artist_name || 'Unknown Artist'}/${song.title}`,
              confidence: 100, // High confidence for manually selected songs
              t1: 0, // Start time
              t2: 0  // End time
            })),
            ...otherSongs.map((song) => ({
              song: `${song.artist}/${song.title}`,
              confidence: 100,
              t1: 0, // Start time
              t2: 0  // End time
            }))
          ];
          
          setConfirmedSongs(detectedSongs);
          setShowManualSongSelection(false);
          setShowPostConfirmation(true);
        }}
        onCancel={() => setShowManualSongSelection(false)}
      />

        </div>
      </LongSetHandler>
    </OfflineHandler>
  );
}; 