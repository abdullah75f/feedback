import { useState, useEffect, useRef } from 'react';

interface QueuedPayload {
  id: string;
  payload: any;
  timestamp: number;
  retryCount: number;
}

interface OfflineState {
  isOnline: boolean;
  queuedPayloads: QueuedPayload[];
  isSyncing: boolean;
  syncErrors: string[];
}

export const useOfflineMode = () => {
  const [state, setState] = useState<OfflineState>({
    isOnline: navigator.onLine,
    queuedPayloads: [],
    isSyncing: false,
    syncErrors: []
  });

  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const maxRetries = 3;
  const syncDelay = 5000; // 5 seconds
  const maxQueueSize = 100; // Prevent memory issues

  // Load queued payloads from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem('feedback_offline_queue');
      if (stored) {
        const queuedPayloads = JSON.parse(stored);
        setState(prev => ({ ...prev, queuedPayloads }));
      }
    } catch (error) {
      console.error('Failed to load offline queue:', error);
    }
  }, []);

  // Save queued payloads to localStorage when they change
  useEffect(() => {
    try {
      localStorage.setItem('feedback_offline_queue', JSON.stringify(state.queuedPayloads));
    } catch (error) {
      console.error('Failed to save offline queue:', error);
    }
  }, [state.queuedPayloads]);

  // Listen for online/offline events
  useEffect(() => {
    const handleOnline = () => {
      setState(prev => ({ ...prev, isOnline: true, syncErrors: [] }));
      
      // Start syncing after a short delay
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
      }
      syncTimeoutRef.current = setTimeout(() => {
        syncQueuedPayloads();
      }, 1000);
    };

    const handleOffline = () => {
      setState(prev => ({ ...prev, isOnline: false }));
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
      }
    };
  }, []);

  const queuePayload = (payload: any) => {
    const queuedPayload: QueuedPayload = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      payload,
      timestamp: Date.now(),
      retryCount: 0
    };

    setState(prev => {
      let newQueue = [...prev.queuedPayloads, queuedPayload];
      
      // Prevent queue from growing too large
      if (newQueue.length > maxQueueSize) {
        newQueue = newQueue.slice(-maxQueueSize);
      }
      
      return {
        ...prev,
        queuedPayloads: newQueue
      };
    });

    return queuedPayload.id;
  };

  const sendPayload = async (payload: any, sendFunction: (payload: any) => Promise<any>): Promise<{ success: boolean; data?: any; error?: string }> => {
    if (!state.isOnline) {
      const queueId = queuePayload(payload);
      return { 
        success: true, 
        data: { queued: true, queueId },
        error: 'Offline - payload queued for sync when online'
      };
    }

    try {
      const result = await sendFunction(payload);
      return { success: true, data: result };
    } catch (error) {
      // If network error, queue the payload
      if (error instanceof TypeError && error.message.includes('fetch')) {
        const queueId = queuePayload(payload);
        return { 
          success: false, 
          data: { queued: true, queueId },
          error: 'Network error - payload queued for retry'
        };
      }
      
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  };

  const syncQueuedPayloads = async () => {
    if (state.isSyncing || state.queuedPayloads.length === 0 || !state.isOnline) {
      return;
    }

    setState(prev => ({ ...prev, isSyncing: true, syncErrors: [] }));

    const errors: string[] = [];
    const successfulIds: string[] = [];

    for (const queuedPayload of state.queuedPayloads) {
      if (queuedPayload.retryCount >= maxRetries) {
        errors.push(`Payload ${queuedPayload.id} exceeded max retries`);
        successfulIds.push(queuedPayload.id); // Remove from queue
        continue;
      }

      try {
        // Import the API function dynamically to avoid circular dependencies
        const { sendExternalAudioChunk } = await import('../api/api');
        const result = await sendExternalAudioChunk(queuedPayload.payload);
        
        if (result.ok) {
          successfulIds.push(queuedPayload.id);
        } else {
          throw new Error(`API error: ${result.data?.detail || 'Unknown error'}`);
        }
      } catch (error) {
        // Increment retry count
        setState(prev => ({
          ...prev,
          queuedPayloads: prev.queuedPayloads.map(p => 
            p.id === queuedPayload.id 
              ? { ...p, retryCount: p.retryCount + 1 }
              : p
          )
        }));

        errors.push(`Failed to sync ${queuedPayload.id}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }

      // Add delay between requests to avoid overwhelming the server
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    // Remove successfully synced payloads
    setState(prev => ({
      ...prev,
      queuedPayloads: prev.queuedPayloads.filter(p => !successfulIds.includes(p.id)),
      isSyncing: false,
      syncErrors: errors
    }));

    // Schedule next sync if there are still items in the queue
    if (state.queuedPayloads.length > successfulIds.length && state.isOnline) {
      syncTimeoutRef.current = setTimeout(() => {
        syncQueuedPayloads();
      }, syncDelay);
    }
  };

  const clearQueue = () => {
    setState(prev => ({ ...prev, queuedPayloads: [], syncErrors: [] }));
  };

  const getQueueStats = () => ({
    total: state.queuedPayloads.length,
    pending: state.queuedPayloads.filter(p => p.retryCount === 0).length,
    retrying: state.queuedPayloads.filter(p => p.retryCount > 0 && p.retryCount < maxRetries).length,
    failed: state.queuedPayloads.filter(p => p.retryCount >= maxRetries).length
  });

  return {
    isOnline: state.isOnline,
    queuedPayloads: state.queuedPayloads,
    isSyncing: state.isSyncing,
    syncErrors: state.syncErrors,
    sendPayload,
    syncQueuedPayloads,
    clearQueue,
    getQueueStats
  };
};
