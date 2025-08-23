import React from 'react';

interface LongSetWarningProps {
  isVisible: boolean;
  recordingDuration: number;
  timeRemaining: number;
  formatDuration: (seconds: number) => string;
  progressPercentage: number;
  isOverLimit: boolean;
  onSplit: () => void;
  onDismiss: () => void;
  onContinue: () => void;
  splitCount: number;
}

export const LongSetWarning: React.FC<LongSetWarningProps> = ({
  isVisible,
  recordingDuration,
  timeRemaining,
  formatDuration,
  progressPercentage,
  isOverLimit,
  onSplit,
  onDismiss,
  onContinue,
  splitCount
}) => {
  if (!isVisible) return null;

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 mt-0.5">
          <svg className="w-5 h-5 text-amber-600" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
          </svg>
        </div>
        
        <div className="flex-1">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-medium text-amber-800">
              {isOverLimit ? '🎵 Long Set Detected' : '⏰ Set Duration Warning'}
            </h4>
            <button
              onClick={onDismiss}
              className="text-amber-600 hover:text-amber-800"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
          
          <div className="space-y-3">
            {/* Duration Info */}
            <div className="text-sm text-amber-700">
              <div className="flex items-center justify-between mb-1">
                <span>Recording Duration:</span>
                <span className="font-medium">{formatDuration(recordingDuration)}</span>
              </div>
              {!isOverLimit && (
                <div className="flex items-center justify-between mb-2">
                  <span>Time until recommended split:</span>
                  <span className="font-medium">{formatDuration(timeRemaining)}</span>
                </div>
              )}
              {splitCount > 0 && (
                <div className="flex items-center justify-between">
                  <span>Current segment:</span>
                  <span className="font-medium">#{splitCount + 1}</span>
                </div>
              )}
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-amber-200 rounded-full h-2">
              <div 
                className={`h-2 rounded-full transition-all duration-300 ${
                  isOverLimit ? 'bg-red-500' : 'bg-amber-500'
                }`}
                style={{ width: `${Math.min(100, progressPercentage)}%` }}
              />
            </div>

            {/* Warning Message */}
            <div className="text-sm text-amber-700">
              {isOverLimit ? (
                <p>
                  <strong>Recommended:</strong> For better organization and processing, consider splitting your set into segments. 
                  This won't interrupt your recording.
                </p>
              ) : (
                <p>
                  Your set is approaching 2 hours. We recommend splitting longer sets for better performance and organization.
                </p>
              )}
            </div>

            {/* Benefits List */}
            <div className="text-xs text-amber-600">
              <p className="font-medium mb-1">Benefits of splitting:</p>
              <ul className="list-disc list-inside space-y-0.5 ml-2">
                <li>Better file organization</li>
                <li>Easier to review segments</li>
                <li>Improved processing performance</li>
                <li>Backup protection</li>
              </ul>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 pt-2">
              <button
                onClick={onSplit}
                className="px-3 py-1.5 bg-amber-600 text-white text-sm rounded-lg hover:bg-amber-700 transition-colors"
              >
                📂 Split Set Now
              </button>
              <button
                onClick={onContinue}
                className="px-3 py-1.5 bg-amber-100 text-amber-800 text-sm rounded-lg hover:bg-amber-200 transition-colors"
              >
                Continue Recording
              </button>
              <button
                onClick={onDismiss}
                className="px-3 py-1.5 text-amber-600 text-sm hover:text-amber-800 transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LongSetWarning;
