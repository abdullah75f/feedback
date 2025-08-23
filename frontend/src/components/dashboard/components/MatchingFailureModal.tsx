import React, { useState } from 'react';

interface FailedMatch {
  id: string;
  payload: any;
  timestamp: number;
  retryCount: number;
  lastError: string;
  audioData?: string;
}

interface MatchingFailureModalProps {
  isVisible: boolean;
  failedMatches: FailedMatch[];
  isRetrying: boolean;
  retryErrors: string[];
  maxRetries: number;
  onRetry: (matchId: string) => Promise<{ success: boolean; error?: string }>;
  onRetryAll: () => Promise<{ successCount: number; failureCount: number; errors: string[] }>;
  onLogAsUnknown: (matchId: string, reason?: string) => void;
  onRemove: (matchId: string) => void;
  onClearAll: () => void;
  onClose: () => void;
}

export const MatchingFailureModal: React.FC<MatchingFailureModalProps> = ({
  isVisible,
  failedMatches,
  isRetrying,
  retryErrors,
  maxRetries = 3,
  onRetry,
  onRetryAll,
  onLogAsUnknown,
  onRemove,
  onClearAll,
  onClose
}) => {
  const [retryResults, setRetryResults] = useState<string[]>([]);
  const [selectedMatches, setSelectedMatches] = useState<Set<string>>(new Set());

  if (!isVisible || failedMatches.length === 0) return null;

  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  const getRetryableMatches = () => failedMatches.filter(m => m.retryCount < maxRetries);
  const getExhaustedMatches = () => failedMatches.filter(m => m.retryCount >= maxRetries);

  const handleRetry = async (matchId: string) => {
    setRetryResults([]);
    const result = await onRetry(matchId);
    
    if (result.success) {
      setRetryResults(['✅ Retry successful!']);
    } else {
      setRetryResults([`❌ Retry failed: ${result.error}`]);
    }
  };

  const handleRetryAll = async () => {
    setRetryResults([]);
    const result = await onRetryAll();
    
    const messages = [];
    if (result.successCount > 0) {
      messages.push(`✅ ${result.successCount} matches resolved`);
    }
    if (result.failureCount > 0) {
      messages.push(`❌ ${result.failureCount} matches still failed`);
    }
    
    setRetryResults(messages);
  };

  const handleLogAsUnknown = (matchId: string) => {
    const reason = window.prompt('Reason for marking as unknown (optional):');
    onLogAsUnknown(matchId, reason || undefined);
  };

  const toggleSelection = (matchId: string) => {
    const newSelection = new Set(selectedMatches);
    if (newSelection.has(matchId)) {
      newSelection.delete(matchId);
    } else {
      newSelection.add(matchId);
    }
    setSelectedMatches(newSelection);
  };

  const handleBulkLogAsUnknown = () => {
    if (selectedMatches.size === 0) return;
    
    const reason = window.prompt(`Mark ${selectedMatches.size} songs as unknown. Reason (optional):`);
    selectedMatches.forEach(matchId => {
      onLogAsUnknown(matchId, reason || undefined);
    });
    setSelectedMatches(new Set());
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-xl font-semibold text-gray-900">Song Matching Issues</h3>
              <p className="text-sm text-gray-600">
                {failedMatches.length} song{failedMatches.length !== 1 ? 's' : ''} failed to match
              </p>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-center">
              <div className="text-2xl font-bold text-amber-700">{getRetryableMatches().length}</div>
              <div className="text-sm text-amber-600">Can Retry</div>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-center">
              <div className="text-2xl font-bold text-red-700">{getExhaustedMatches().length}</div>
              <div className="text-sm text-red-600">Max Retries</div>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-center">
              <div className="text-2xl font-bold text-blue-700">{selectedMatches.size}</div>
              <div className="text-sm text-blue-600">Selected</div>
            </div>
          </div>

          {/* Bulk Actions */}
          <div className="flex flex-wrap gap-2 mb-6">
            <button
              onClick={handleRetryAll}
              disabled={isRetrying || getRetryableMatches().length === 0}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            >
              {isRetrying ? 'Retrying...' : `🔄 Retry All (${getRetryableMatches().length})`}
            </button>
            
            <button
              onClick={handleBulkLogAsUnknown}
              disabled={selectedMatches.size === 0}
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            >
              ❓ Mark Selected as Unknown ({selectedMatches.size})
            </button>
            
            <button
              onClick={onClearAll}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm"
            >
              🗑️ Clear All
            </button>
          </div>

          {/* Results */}
          {retryResults.length > 0 && (
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              {retryResults.map((result, index) => (
                <div key={index} className="text-sm text-blue-700">{result}</div>
              ))}
            </div>
          )}

          {/* Retry Errors */}
          {retryErrors.length > 0 && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <h4 className="font-medium text-red-800 mb-2">Recent Errors:</h4>
              {retryErrors.map((error, index) => (
                <div key={index} className="text-sm text-red-700">• {error}</div>
              ))}
            </div>
          )}

          {/* Failed Matches List */}
          <div className="space-y-3">
            {failedMatches.map((match) => (
              <div 
                key={match.id}
                className={`border rounded-lg p-4 ${
                  match.retryCount >= maxRetries 
                    ? 'bg-red-50 border-red-200' 
                    : 'bg-gray-50 border-gray-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Selection Checkbox */}
                  <input
                    type="checkbox"
                    checked={selectedMatches.has(match.id)}
                    onChange={() => toggleSelection(match.id)}
                    className="mt-1 w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                  />
                  
                  <div className="flex-1">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-900">
                          Audio Chunk - {formatTimestamp(match.timestamp)}
                        </span>
                        <span className={`text-xs px-2 py-1 rounded ${
                          match.retryCount >= maxRetries
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}>
                          {match.retryCount}/{maxRetries} retries
                        </span>
                      </div>
                    </div>

                    {/* Error */}
                    <div className="text-sm text-gray-600 mb-3">
                      <span className="font-medium">Error:</span> {match.lastError}
                    </div>

                    {/* Audio Info */}
                    {match.payload && (
                      <div className="text-xs text-gray-500 mb-3">
                        Duration: {match.payload.chunk_duration_sec}s | 
                        Sample Rate: {match.payload.sr}Hz |
                        {match.payload.lat && match.payload.lon 
                          ? ` Location: ${match.payload.lat.toFixed(4)}, ${match.payload.lon.toFixed(4)}`
                          : ' No location data'
                        }
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleRetry(match.id)}
                        disabled={isRetrying || match.retryCount >= maxRetries}
                        className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        🔄 Retry
                      </button>
                      
                      <button
                        onClick={() => handleLogAsUnknown(match.id)}
                        className="px-3 py-1.5 bg-gray-600 text-white text-sm rounded hover:bg-gray-700"
                      >
                        ❓ Mark as Unknown
                      </button>
                      
                      <button
                        onClick={() => onRemove(match.id)}
                        className="px-3 py-1.5 bg-red-600 text-white text-sm rounded hover:bg-red-700"
                      >
                        🗑️ Remove
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-200">
            <div className="text-sm text-gray-500">
              Tip: Unknown songs help improve our matching algorithms
            </div>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MatchingFailureModal;
