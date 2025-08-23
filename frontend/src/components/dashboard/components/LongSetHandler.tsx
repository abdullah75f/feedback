import React, { useState, useEffect } from 'react';

interface LongSetHandlerProps {
  recordingDuration: number; // in seconds
  onSplitRecording: () => void;
  children: React.ReactNode;
}

const LongSetHandler: React.FC<LongSetHandlerProps> = ({
  recordingDuration,
  onSplitRecording,
  children
}) => {
  const [showSplitWarning, setShowSplitWarning] = useState(false);
  const [timeUntilSplit, setTimeUntilSplit] = useState(0);

  const TWO_HOURS_IN_SECONDS = 2 * 60 * 60; // 2 hours
  const WARNING_THRESHOLD = 1.5 * 60 * 60; // 1.5 hours

  useEffect(() => {
    if (recordingDuration >= WARNING_THRESHOLD && recordingDuration < TWO_HOURS_IN_SECONDS) {
      setShowSplitWarning(true);
      setTimeUntilSplit(TWO_HOURS_IN_SECONDS - recordingDuration);
    } else if (recordingDuration >= TWO_HOURS_IN_SECONDS) {
      // Auto-split the recording
      onSplitRecording();
    } else {
      setShowSplitWarning(false);
    }
  }, [recordingDuration, onSplitRecording]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (showSplitWarning && timeUntilSplit > 0) {
      interval = setInterval(() => {
        setTimeUntilSplit(prev => {
          if (prev <= 1) {
            onSplitRecording();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [showSplitWarning, timeUntilSplit, onSplitRecording]);

  const formatTime = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  if (!showSplitWarning) {
    return <>{children}</>;
  }

  return (
    <>
      {/* Long Set Warning */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-orange-500 text-white px-4 py-2 text-center">
        <div className="flex items-center justify-center space-x-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>
            Long set detected! Recording will auto-split in {formatTime(timeUntilSplit)} to maintain performance.
          </span>
          <button
            onClick={onSplitRecording}
            className="ml-2 px-3 py-1 bg-white bg-opacity-20 rounded hover:bg-opacity-30 transition-colors"
          >
            Split Now
          </button>
        </div>
      </div>

      <div className="pt-12">
        {children}
      </div>
    </>
  );
};

export default LongSetHandler;
