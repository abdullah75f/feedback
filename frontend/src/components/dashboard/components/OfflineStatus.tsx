import React from 'react';
import { useOfflineMode } from '../../../hooks/useOfflineMode';

export const OfflineStatus: React.FC = () => {
  const { 
    isOnline, 
    isSyncing, 
    syncErrors, 
    getQueueStats, 
    clearQueue,
    syncQueuedPayloads
  } = useOfflineMode();

  const stats = getQueueStats();

  // Don't show anything if online and no queue
  if (isOnline && stats.total === 0 && syncErrors.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      {/* Connection Status */}
      <div className={`border rounded-lg p-3 ${
        isOnline 
          ? 'bg-green-50 border-green-200' 
          : 'bg-red-50 border-red-200'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${
              isOnline ? 'bg-green-500' : 'bg-red-500'
            } ${isOnline ? 'animate-pulse' : ''}`} />
            <span className={`text-sm font-medium ${
              isOnline ? 'text-green-800' : 'text-red-800'
            }`}>
              {isOnline ? '🌐 Online' : '📱 Offline'}
            </span>
          </div>
          
          {!isOnline && (
            <span className="text-xs text-red-600">
              Data will be synced when connection is restored
            </span>
          )}
        </div>
      </div>

      {/* Queue Status */}
      {stats.total > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
              </svg>
              <span className="text-sm font-medium text-blue-800">
                Sync Queue ({stats.total} items)
              </span>
            </div>
            
            {isSyncing && (
              <div className="flex items-center gap-1">
                <svg className="animate-spin h-4 w-4 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                </svg>
                <span className="text-xs text-blue-600">Syncing...</span>
              </div>
            )}
          </div>
          
          <div className="flex items-center justify-between text-xs text-blue-700">
            <div className="flex gap-4">
              <span>Pending: {stats.pending}</span>
              <span>Retrying: {stats.retrying}</span>
              {stats.failed > 0 && (
                <span className="text-red-600">Failed: {stats.failed}</span>
              )}
            </div>
            
            <div className="flex gap-2">
              {isOnline && stats.total > 0 && !isSyncing && (
                <button
                  onClick={syncQueuedPayloads}
                  className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs hover:bg-blue-200"
                >
                  Sync Now
                </button>
              )}
              <button
                onClick={clearQueue}
                className="px-2 py-1 bg-red-100 text-red-800 rounded text-xs hover:bg-red-200"
              >
                Clear Queue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sync Errors */}
      {syncErrors.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3">
          <div className="flex items-start gap-2">
            <svg className="w-4 h-4 text-red-600 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <div className="flex-1">
              <h4 className="text-sm font-medium text-red-800 mb-1">Sync Errors</h4>
              <ul className="text-xs text-red-700 space-y-1">
                {syncErrors.slice(0, 3).map((error, index) => (
                  <li key={index}>• {error}</li>
                ))}
                {syncErrors.length > 3 && (
                  <li className="text-red-600">... and {syncErrors.length - 3} more</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OfflineStatus;
