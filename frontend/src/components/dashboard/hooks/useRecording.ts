import { useEffect, useRef, useState } from 'react';
import { downsampleTo16k, encodeMp3FromInt16, uint8ToBase64 } from '../../../utils/mp3Encoder';
import { resetRecordedAudio, setupFeatureDatabase, sendExternalAudioChunk, enableServerLiveRecording, disableServerLiveRecording } from '../../../api/api';
import { getLocationWithFallback } from '../../../services/ipGeolocationService';

export const useRecording = (trackDataTransfer?: (bytes: number) => void, manualLocation?: any) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordingTime, setRecordingTime] = useState('00:00');
  const [location, setLocation] = useState<any>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const isProcessingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [isWaitingForLocation, setIsWaitingForLocation] = useState(false);
  const [latestSongDetection, setLatestSongDetection] = useState<any>(null);
  const [lastPayloadMeta, setLastPayloadMeta] = useState<
    | {
        lat: number | null;
        lon: number | null;
        utc: string;
        tz_offset_min: number;
        sr: number;
        chunk_duration_sec: number;
        mp3Bytes: number;
        mp3Base64Length: number;
        endpoint: string;
      }
    | null
  >(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  const buffersRef = useRef<Float32Array[]>([]);
  const samplesAccumRef = useRef<number>(0);
  const backlogRef = useRef<Float32Array[]>([]);
  const backlogAccumRef = useRef<number>(0);
  

  const int16ChunksRef = useRef<Int16Array[]>([]);
  const int16SamplesAccumRef = useRef<number>(0);
  //const int16BacklogRef = useRef<Int16Array[]>([]);
  //const int16BacklogAccumRef = useRef<number>(0);

  const inputSampleRateRef = useRef<number>(44100);
  const timerRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const pausedTimeRef = useRef<number>(0);
  const pauseStartRef = useRef<number>(0);
  const isAudioStreamActiveRef = useRef<boolean>(false);
  const isPausedRef = useRef<boolean>(false);
  let convertingChunkInProgress = false;

  // Preload LameJS UMD if globals are missing (prevents BitStream/MPEGMode/Lame undefined)
  useEffect(() => {
    const needsLameGlobals = (
      typeof (globalThis as any).BitStream === 'undefined' ||
      typeof (globalThis as any).MPEGMode === 'undefined' ||
      typeof (globalThis as any).Lame === 'undefined'
    );
    if (!needsLameGlobals) return;
    const existing = document.getElementById('lamejs-cdn');
    if (existing) return;
    const script = document.createElement('script');
    script.id = 'lamejs-cdn';
    script.async = true;
    script.src = 'https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js';
    document.head.appendChild(script);
    return () => {
      // keep it cached for the session; no cleanup
    };
  }, []);

  const getLocationData = async () => {
    // Use manual location if provided
    if (manualLocation) {
      console.log('📍 Using manual location data:', manualLocation);
      return manualLocation;
    }
    
    try {
      const locationData = await getLocationWithFallback();
      if (locationData) {
        console.log('📍 Location data obtained:', locationData);
        return {
          latitude: locationData.latitude,
          longitude: locationData.longitude,
          city: locationData.city,
          country: locationData.country,
          region: locationData.region
        };
      }
      return {
        latitude: null,
        longitude: null,
        city: 'Unknown',
        country: 'Unknown',
        error: 'Location services unavailable'
      };
    } catch (error) {
      console.error('❌ Location data fetch failed:', error);
      // Return fallback location data instead of empty object
      return {
        latitude: null,
        longitude: null, 
        city: 'Unknown',
        country: 'Unknown',
        error: 'Location services unavailable'
      };
    }
  };

  const waitForLocationAndStartRecording = async () => {
    // Only attempt to fetch location when the user clicks mic (no auto fetch elsewhere)
    setIsWaitingForLocation(true);
    setError(null);
    try {
      console.log('📍 Getting location before recording...');
      // Add timeout to prevent hanging
      const locationPromise = getLocationData();
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Location timeout')), 10000)
      );
      const loc = await Promise.race([locationPromise, timeoutPromise]);
      setLocation(loc);
      if (typeof loc?.latitude === 'number' && typeof loc?.longitude === 'number') {
        console.log('✅ Location obtained:', loc);
        setIsWaitingForLocation(false);
        return true;
      }
      console.log('⚠️ Location unavailable, continuing without location data...');
      setLocation({ latitude: null, longitude: null, error: 'Location unavailable' });
      setIsWaitingForLocation(false);
      return true; // Changed: Allow recording without location
    } catch (err) {
      console.error('❌ Failed to get location:', err);
      console.log('⚠️ Location error, continuing without location data...');
      setLocation({ latitude: null, longitude: null, error: 'Location error' });
      setIsWaitingForLocation(false);
      return true; // Changed: Allow recording without location
    }
  };

  const getUtcMeta = () => {
    const now = new Date();
    return {
      utc: now.toISOString(),
      tz_offset_min: now.getTimezoneOffset(),
    };
  };

  const resetBuffers = () => {
    buffersRef.current = [];
    samplesAccumRef.current = 0;
    int16ChunksRef.current = [];
    int16SamplesAccumRef.current = 0;
    convertingChunkInProgress = false;
  };

  const handleAudioProcess = async (e: AudioProcessingEvent) => {
    //console.log("samplesAccumRef.current", samplesAccumRef.current/inputSampleRateRef.current);
    // Skip processing if paused
    if (isPausedRef.current) return;

    const input = e.inputBuffer.getChannelData(0);
    if (convertingChunkInProgress) {
      backlogRef.current.push(new Float32Array(input));
      backlogAccumRef.current += input.length;
    }
    else {
      // First, push anything from the backlog
      for (const b of backlogRef.current) {
        buffersRef.current.push(b);
        samplesAccumRef.current += b.length;
      }
      backlogRef.current = [];
      backlogAccumRef.current = 0;
      buffersRef.current.push(new Float32Array(input));
      samplesAccumRef.current += input.length;
    }


    const targetSeconds = 5;
    const inputRate = inputSampleRateRef.current;
    if (samplesAccumRef.current >= targetSeconds * inputRate && !convertingChunkInProgress) {
      convertingChunkInProgress = true;
      try {
        setIsProcessing(true);
        const total = samplesAccumRef.current;
        const merged = new Float32Array(total);
        let offset = 0;
        for (const b of buffersRef.current) {
          merged.set(b, offset);
          offset += b.length;
        }
        const mono16k = downsampleTo16k(merged, inputRate);
        const mp3u8 = encodeMp3FromInt16(mono16k, 64);
        const mp3Base64 = uint8ToBase64(mp3u8);

        const loc = await getLocationData();
        setLocation(loc);
        const timeMeta = getUtcMeta();

        const payload = {
          lat: loc?.latitude ?? null,
          lon: loc?.longitude ?? null,
          ...timeMeta, // { utc, tz_offset_min }
          mp3: mp3Base64,
          n_samples: mono16k.length
        };

        // Debug: Log location source
        if (loc?.isManual) {
          console.log('📍 Using manual location in payload:', { 
            lat: payload.lat, 
            lon: payload.lon, 
            city: loc.city, 
            country: loc.country 
          });
        }

        // Calculate payload size for data tracking
        const payloadString = JSON.stringify(payload);
        const payloadBytes = new TextEncoder().encode(payloadString).length;
        
        const resp = await sendExternalAudioChunk(payload);
        
        // Track data usage (request + response)
        if (trackDataTransfer) {
          const responseBytes = JSON.stringify(resp.data || {}).length;
          const totalBytes = payloadBytes + responseBytes;
          console.log(`Audio chunk sent: ${payloadBytes} bytes payload + ${responseBytes} bytes response = ${totalBytes} bytes total`);
          trackDataTransfer(totalBytes);
        }
        
        if (resp.ok) setLatestSongDetection(resp.data || null);
      } catch (err: any) {
        setError(err?.message || 'Encoding/sending error');
      } finally {
        resetBuffers();
        setIsProcessing(false);
      }
    }
  };

  // Worklet message handler (receives Int16 chunks)
  const handleWorkletMessage = async (event: MessageEvent) => {
    try {
      const data = event.data;
      if (data?.action === 'setSampleRate' && typeof data.sampleRate === 'number') {
        inputSampleRateRef.current = data.sampleRate;
        return;
      }
      if (data?.action === 'inputQuanta' && data.samples instanceof Int16Array) {
        // Skip processing if paused
        if (isPausedRef.current) return;
        
        if (isProcessingRef.current) {
          // Skip accumulating while a chunk is being sent to avoid duplicate triggers
          return;
        }
        const chunk: Int16Array = data.samples;
        int16ChunksRef.current.push(chunk);
        int16SamplesAccumRef.current += chunk.length;

        const targetSeconds = 5;
        const inputRate = inputSampleRateRef.current;
        if (int16SamplesAccumRef.current >= targetSeconds * inputRate) {
          setIsProcessing(true);
          isProcessingRef.current = true;
          // Merge Int16 chunks
          const total = int16SamplesAccumRef.current;
          const merged = new Int16Array(total);
          let offset = 0;
          for (const c of int16ChunksRef.current) {
            merged.set(c, offset);
            offset += c.length;
          }

          // Convert to Float32 for resampling
          const mergedF32 = new Float32Array(merged.length);
          for (let i = 0; i < merged.length; i++) {
            mergedF32[i] = merged[i] / 32768;
          }

          // Downsample to 16k and encode
          const mono16k = downsampleTo16k(mergedF32, inputRate);
          const mp3u8 = encodeMp3FromInt16(mono16k, 64);
          const mp3Base64 = uint8ToBase64(mp3u8);

          const loc = await getLocationData();
          setLocation(loc);
          const timeMeta = getUtcMeta();
          const payload = {
            lat: loc?.latitude ?? null,
            lon: loc?.longitude ?? null,
            ...timeMeta,
            sr: 16000,
            chunk_duration_sec: targetSeconds,
            mp3: mp3Base64,
          };

          // Debug: Log location source
          if (loc?.isManual) {
            console.log('📍 Using manual location in worklet payload:', { 
              lat: payload.lat, 
              lon: payload.lon, 
              city: loc.city, 
              country: loc.country 
            });
          }
          const endpoint = (import.meta as any).env?.VITE_MATCHING_API_URL;
          // Dev preview in console: single object including mp3 fields
          if ((import.meta as any).env?.DEV) {
            console.log('Streaming payload →', {
              lat: payload.lat,
              lon: payload.lon,
              utc: (payload as any).utc,
              tz_offset_min: (payload as any).tz_offset_min,
              sr: (payload as any).sr,
              chunk_duration_sec: (payload as any).chunk_duration_sec,
              mp3Bytes: mp3u8.length,
              mp3Base64Length: mp3Base64.length,
              endpoint,
              mp3_first120: mp3Base64.slice(0, 120),
              mp3: mp3Base64,
            });
          }
          // UI preview meta
          setLastPayloadMeta({
            lat: payload.lat,
            lon: payload.lon,
            utc: (payload as any).utc,
            tz_offset_min: (payload as any).tz_offset_min,
            sr: (payload as any).sr,
            chunk_duration_sec: (payload as any).chunk_duration_sec,
            mp3Bytes: mp3u8.length,
            mp3Base64Length: mp3Base64.length,
            endpoint,
          });
          try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 8000);
            
            // Calculate payload size for data tracking
            const payloadString = JSON.stringify(payload);
            const payloadBytes = new TextEncoder().encode(payloadString).length;
            
            const resp = await sendExternalAudioChunk(payload, controller.signal);
            clearTimeout(timeout);
            
            // Track data usage (request + response)
            if (trackDataTransfer) {
              const responseBytes = JSON.stringify(resp.data || {}).length;
              const totalBytes = payloadBytes + responseBytes;
              console.log(`Worklet audio chunk sent: ${payloadBytes} bytes payload + ${responseBytes} bytes response = ${totalBytes} bytes total`);
              trackDataTransfer(totalBytes);
            }
            
            if (resp.ok) setLatestSongDetection(resp.data || null);
          } catch (e) {
            // Surface a lightweight status in UI preview instead of blocking
            console.warn('Chunk send failed:', e);
          } finally {
            // Reset accumulators regardless of send result
            int16ChunksRef.current = [];
            int16SamplesAccumRef.current = 0;
            setIsProcessing(false);
            isProcessingRef.current = false;
          }
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Worklet processing error');
      // Soft reset on error
      int16ChunksRef.current = [];
      int16SamplesAccumRef.current = 0;
      setIsProcessing(false);
    }
  };

  const handleStopRecordingAttempt = async () => {
    let stopped = false;
    if (isRecording) {
        await disableServerLiveRecording();
        setIsRecording(false);
        setIsPaused(false);
        isAudioStreamActiveRef.current = false;
        isPausedRef.current = false;
        if (processorRef.current) processorRef.current.disconnect();
        if (sourceRef.current) sourceRef.current.disconnect();
        if (audioCtxRef.current) await audioCtxRef.current.close();
        if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
        audioCtxRef.current = null;
        sourceRef.current = null;
        processorRef.current = null;
        streamRef.current = null;
        if (timerRef.current) cancelAnimationFrame(timerRef.current);
        setRecordingTime('00:00');
        resetBuffers();
        stopped = true;
      }
      return stopped;
  }

  const handleToggleRecording = async () => {
    let stopped = await handleStopRecordingAttempt();
    if (stopped) {
      return;
    }

    // Wait for location before starting recording
    const locationObtained = await waitForLocationAndStartRecording();
    if (!locationObtained) {
      return; // Don't start recording if location is not available
    }

    try {
      await setupFeatureDatabase();
      await resetRecordedAudio();
      await enableServerLiveRecording();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioCtxRef.current = ctx;
      inputSampleRateRef.current = ctx.sampleRate;

      const source = ctx.createMediaStreamSource(stream);
      sourceRef.current = source;

      // Try AudioWorklet first; fallback to ScriptProcessor if unavailable
      let usingWorklet = false;
      try {
        if ('audioWorklet' in ctx) {
          await ctx.audioWorklet.addModule('/audioioworklet.js');
          const workletNode = new AudioWorkletNode(ctx, 'audio-io-worklet');
          workletNode.port.onmessage = handleWorkletMessage as any;
          workletNodeRef.current = workletNode;
          // Route source -> worklet; no need to connect to destination
          source.connect(workletNode);
          usingWorklet = true;
        }
      } catch (_e) {
        console.log("Excpetion for audio worklet", _e);
        usingWorklet = false;
      }

      console.log("usingWorklet", usingWorklet);

      if (!usingWorklet) {
        const processor = ctx.createScriptProcessor(4096, 1, 1);
        processor.onaudioprocess = handleAudioProcess;
        source.connect(processor);
        processor.connect(ctx.destination);
        processorRef.current = processor;
      }

      resetBuffers();
      setIsRecording(true);
      setError(null);

      startRef.current = performance.now();
      pausedTimeRef.current = 0;
      isAudioStreamActiveRef.current = true;
      isPausedRef.current = false;
      const tick = () => {
        if (!isPausedRef.current) {
          const elapsed = Math.floor((performance.now() - startRef.current - pausedTimeRef.current) / 1000);
          const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
          const ss = String(elapsed % 60).padStart(2, '0');
          setRecordingTime(`${mm}:${ss}`);
        }
        if (isAudioStreamActiveRef.current) {
          timerRef.current = requestAnimationFrame(tick);
        }
      };
      timerRef.current = requestAnimationFrame(tick);
    } catch (err: any) {
      setError(err?.message || 'Microphone error');
    }
  };

  useEffect(() => {
    return () => {
      if (processorRef.current) processorRef.current.disconnect();
      if (workletNodeRef.current) workletNodeRef.current.port.onmessage = null as any;
      if (workletNodeRef.current) workletNodeRef.current.disconnect();
      if (sourceRef.current) sourceRef.current.disconnect();
      if (audioCtxRef.current) audioCtxRef.current.close();
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
      if (timerRef.current) cancelAnimationFrame(timerRef.current);
    };
  }, []);

  const pauseRecording = () => {
    if (isRecording && !isPaused) {
      setIsPaused(true);
      isPausedRef.current = true;
      pauseStartRef.current = performance.now();
    }
  };

  const resumeRecording = () => {
    if (isRecording && isPaused) {
      setIsPaused(false);
      isPausedRef.current = false;
      pausedTimeRef.current += performance.now() - pauseStartRef.current;
    }
  };

  return {
    isRecording,
    isPaused,
    recordingTime,
    handleStopRecordingAttempt,
    handleToggleRecording,
    pauseRecording,
    resumeRecording,
    location,
    latestSongDetection,
    setLatestSongDetection,
    isProcessing,
    isWaitingForLocation,
    error,
    lastPayloadMeta,
  };
};