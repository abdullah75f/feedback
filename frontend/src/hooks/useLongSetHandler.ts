import { useState, useEffect, useRef } from 'react';

interface LongSetState {
  recordingDuration: number; // in seconds
  showWarning: boolean;
  suggestSplit: boolean;
  autoSplitEnabled: boolean;
  splitCount: number;
  maxDuration: number; // 2 hours in seconds
  warningThreshold: number; // 1.5 hours in seconds
}

export const useLongSetHandler = () => {
  const [state, setState] = useState<LongSetState>({
    recordingDuration: 0,
    showWarning: false,
    suggestSplit: false,
    autoSplitEnabled: false,
    splitCount: 0,
    maxDuration: 2 * 60 * 60, // 2 hours
    warningThreshold: 1.5 * 60 * 60 // 1.5 hours
  });

  const recordingStartRef = useRef<number>(0);
  const pausedTimeRef = useRef<number>(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isRecordingRef = useRef<boolean>(false);
  const isPausedRef = useRef<boolean>(false);

  // Update duration timer
  useEffect(() => {
    if (isRecordingRef.current && !isPausedRef.current) {
      intervalRef.current = setInterval(() => {
        const now = Date.now();
        const elapsed = Math.floor((now - recordingStartRef.current - pausedTimeRef.current) / 1000);
        
        setState(prev => {
          const newState = { ...prev, recordingDuration: elapsed };
          
          // Check for warning threshold
          if (elapsed >= prev.warningThreshold && !prev.showWarning) {
            newState.showWarning = true;
          }
          
          // Check for split suggestion
          if (elapsed >= prev.maxDuration && !prev.suggestSplit) {
            newState.suggestSplit = true;
          }
          
          return newState;
        });
      }, 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isRecordingRef.current, isPausedRef.current]);

  const startRecording = () => {
    isRecordingRef.current = true;
    isPausedRef.current = false;
    recordingStartRef.current = Date.now();
    pausedTimeRef.current = 0;
    
    setState(prev => ({
      ...prev,
      recordingDuration: 0,
      showWarning: false,
      suggestSplit: false
    }));
  };

  const pauseRecording = () => {
    isPausedRef.current = true;
    if (!recordingStartRef.current) return;
    
    // Don't track pause time for long set calculations - we want actual recording time
  };

  const resumeRecording = () => {
    isPausedRef.current = false;
  };

  const stopRecording = () => {
    isRecordingRef.current = false;
    isPausedRef.current = false;
    
    setState(prev => ({
      ...prev,
      recordingDuration: 0,
      showWarning: false,
      suggestSplit: false
    }));
  };

  const splitRecording = async (onSplit?: () => Promise<void>) => {
    try {
      // Execute the split callback if provided
      if (onSplit) {
        await onSplit();
      }
      
      setState(prev => ({
        ...prev,
        splitCount: prev.splitCount + 1,
        recordingDuration: 0,
        showWarning: false,
        suggestSplit: false
      }));
      
      // Reset timing for new segment
      recordingStartRef.current = Date.now();
      pausedTimeRef.current = 0;
      
    } catch (error) {
      console.error('Failed to split recording:', error);
      throw error;
    }
  };

  const dismissWarning = () => {
    setState(prev => ({ ...prev, showWarning: false }));
  };

  const dismissSplitSuggestion = () => {
    setState(prev => ({ ...prev, suggestSplit: false }));
  };

  const enableAutoSplit = () => {
    setState(prev => ({ ...prev, autoSplitEnabled: true }));
  };

  const disableAutoSplit = () => {
    setState(prev => ({ ...prev, autoSplitEnabled: false }));
  };

  const getTimeRemaining = () => {
    return Math.max(0, state.maxDuration - state.recordingDuration);
  };

  const getWarningTimeRemaining = () => {
    return Math.max(0, state.warningThreshold - state.recordingDuration);
  };

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const getProgressPercentage = () => {
    return Math.min(100, (state.recordingDuration / state.maxDuration) * 100);
  };

  const isApproachingLimit = () => {
    return state.recordingDuration >= state.warningThreshold;
  };

  const isOverLimit = () => {
    return state.recordingDuration >= state.maxDuration;
  };

  return {
    recordingDuration: state.recordingDuration,
    showWarning: state.showWarning,
    suggestSplit: state.suggestSplit,
    autoSplitEnabled: state.autoSplitEnabled,
    splitCount: state.splitCount,
    maxDuration: state.maxDuration,
    warningThreshold: state.warningThreshold,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    splitRecording,
    dismissWarning,
    dismissSplitSuggestion,
    enableAutoSplit,
    disableAutoSplit,
    getTimeRemaining,
    getWarningTimeRemaining,
    formatDuration,
    getProgressPercentage,
    isApproachingLimit,
    isOverLimit
  };
};
