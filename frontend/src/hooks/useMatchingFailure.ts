import { useState, useRef } from 'react';

interface FailedMatch {
  id: string;
  payload: any;
  timestamp: number;
  retryCount: number;
  lastError: string;
  audioData?: string; // Base64 encoded audio for later retry
}

interface MatchingFailureState {
  failedMatches: FailedMatch[];
  isRetrying: boolean;
  retryErrors: string[];
  unknownSongs: FailedMatch[];
}

export const useMatchingFailure = () => {
  const [state, setState] = useState<MatchingFailureState>({
    failedMatches: [],
    isRetrying: false,
    retryErrors: [],
    unknownSongs: []
  });

  const maxRetries = 3;
  const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const addFailedMatch = (payload: any, error: string) => {
    const failedMatch: FailedMatch = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      payload,
      timestamp: Date.now(),
      retryCount: 0,
      lastError: error,
      audioData: payload.mp3 // Store the audio data for potential retry
    };

    setState(prev => ({
      ...prev,
      failedMatches: [...prev.failedMatches, failedMatch]
    }));

    return failedMatch.id;
  };

  const retryMatch = async (
    matchId: string, 
    sendFunction: (payload: any) => Promise<{ ok: boolean; data: any }>
  ): Promise<{ success: boolean; data?: any; error?: string }> => {
    const match = state.failedMatches.find(m => m.id === matchId);
    if (!match) {
      return { success: false, error: 'Match not found' };
    }

    if (match.retryCount >= maxRetries) {
      return { success: false, error: 'Maximum retry attempts exceeded' };
    }

    setState(prev => ({ ...prev, isRetrying: true, retryErrors: [] }));

    try {
      const result = await sendFunction(match.payload);
      
      if (result.ok) {
        // Remove from failed matches on success
        setState(prev => ({
          ...prev,
          failedMatches: prev.failedMatches.filter(m => m.id !== matchId),
          isRetrying: false
        }));
        
        return { success: true, data: result.data };
      } else {
        // Increment retry count
        const updatedError = result.data?.detail || 'Retry failed';
        setState(prev => ({
          ...prev,
          failedMatches: prev.failedMatches.map(m => 
            m.id === matchId 
              ? { ...m, retryCount: m.retryCount + 1, lastError: updatedError }
              : m
          ),
          isRetrying: false,
          retryErrors: [updatedError]
        }));
        
        return { success: false, error: updatedError };
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Network error';
      
      setState(prev => ({
        ...prev,
        failedMatches: prev.failedMatches.map(m => 
          m.id === matchId 
            ? { ...m, retryCount: m.retryCount + 1, lastError: errorMessage }
            : m
        ),
        isRetrying: false,
        retryErrors: [errorMessage]
      }));
      
      return { success: false, error: errorMessage };
    }
  };

  const retryAllFailed = async (
    sendFunction: (payload: any) => Promise<{ ok: boolean; data: any }>
  ): Promise<{ successCount: number; failureCount: number; errors: string[] }> => {
    if (state.failedMatches.length === 0) {
      return { successCount: 0, failureCount: 0, errors: [] };
    }

    setState(prev => ({ ...prev, isRetrying: true, retryErrors: [] }));

    const errors: string[] = [];
    let successCount = 0;
    let failureCount = 0;

    // Process retries sequentially to avoid overwhelming the server
    for (const match of state.failedMatches) {
      if (match.retryCount >= maxRetries) {
        failureCount++;
        continue;
      }

      try {
        const result = await retryMatch(match.id, sendFunction);
        if (result.success) {
          successCount++;
        } else {
          failureCount++;
          if (result.error) errors.push(result.error);
        }
        
        // Add small delay between retries
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error) {
        failureCount++;
        errors.push(error instanceof Error ? error.message : 'Unknown error');
      }
    }

    setState(prev => ({ ...prev, isRetrying: false, retryErrors: errors }));

    return { successCount, failureCount, errors };
  };

  const logAsUnknown = (matchId: string, reason?: string) => {
    const match = state.failedMatches.find(m => m.id === matchId);
    if (!match) return;

    const unknownSong = {
      ...match,
      lastError: reason || 'Marked as unknown by user'
    };

    setState(prev => ({
      ...prev,
      failedMatches: prev.failedMatches.filter(m => m.id !== matchId),
      unknownSongs: [...prev.unknownSongs, unknownSong]
    }));

    // In a real app, you might want to send this to analytics
    console.log('Song logged as unknown:', {
      timestamp: match.timestamp,
      reason: reason || 'User marked as unknown',
      audioDataLength: match.audioData?.length || 0
    });
  };

  const removeMatch = (matchId: string) => {
    setState(prev => ({
      ...prev,
      failedMatches: prev.failedMatches.filter(m => m.id !== matchId)
    }));
  };

  const clearAllFailed = () => {
    setState(prev => ({
      ...prev,
      failedMatches: [],
      retryErrors: []
    }));
  };

  const clearAllUnknown = () => {
    setState(prev => ({
      ...prev,
      unknownSongs: []
    }));
  };

  const getRetryableMatches = () => {
    return state.failedMatches.filter(m => m.retryCount < maxRetries);
  };

  const getExhaustedMatches = () => {
    return state.failedMatches.filter(m => m.retryCount >= maxRetries);
  };

  const getMatchingStats = () => {
    return {
      totalFailed: state.failedMatches.length,
      retryable: getRetryableMatches().length,
      exhausted: getExhaustedMatches().length,
      unknown: state.unknownSongs.length,
      isRetrying: state.isRetrying
    };
  };

  const scheduleAutoRetry = (
    matchId: string,
    sendFunction: (payload: any) => Promise<{ ok: boolean; data: any }>,
    delayMs: number = 5000
  ) => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
    }

    retryTimeoutRef.current = setTimeout(async () => {
      await retryMatch(matchId, sendFunction);
    }, delayMs);
  };

  const cancelAutoRetry = () => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
  };

  return {
    failedMatches: state.failedMatches,
    isRetrying: state.isRetrying,
    retryErrors: state.retryErrors,
    unknownSongs: state.unknownSongs,
    addFailedMatch,
    retryMatch,
    retryAllFailed,
    logAsUnknown,
    removeMatch,
    clearAllFailed,
    clearAllUnknown,
    getRetryableMatches,
    getExhaustedMatches,
    getMatchingStats,
    scheduleAutoRetry,
    cancelAutoRetry
  };
};
