import React from 'react';
import { useBatteryDataMonitor } from '../../../hooks/useBatteryDataMonitor';

interface BatteryDataWarningsProps {
  isRecording: boolean;
  onPauseRequested?: () => void;
}

export const BatteryDataWarnings: React.FC<BatteryDataWarningsProps> = ({
  isRecording,
  onPauseRequested
}) => {
  const {
    battery,
    dataUsage,
    warnings,
    dismissWarning,
    getBatteryTimeEstimate
  } = useBatteryDataMonitor();

  const batteryTimeRemaining = getBatteryTimeEstimate();
  const sessionDataUsage = dataUsage.estimatedSessionUsage;

  if (!isRecording) return null;

  return (
    <div className="space-y-2">
      {/* Low Battery Warning */}
      {warnings.showBatteryWarning && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-3">
          <div className="flex-shrink-0 mt-0.5">
            <svg className="w-5 h-5 text-amber-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium text-amber-800">Low Battery Warning</h4>
              <button
                onClick={() => dismissWarning('battery')}
                className="text-amber-600 hover:text-amber-800"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
            <p className="text-sm text-amber-700 mt-1">
              Battery level: {battery ? Math.round(battery.level * 100) : 0}%
              {batteryTimeRemaining && (
                <span className="block">
                  Estimated time remaining: ~{Math.round(batteryTimeRemaining * 60)} minutes
                </span>
              )}
            </p>
            <div className="flex gap-2 mt-2">
              <button
                onClick={onPauseRequested}
                className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded hover:bg-amber-200"
              >
                Pause Recording
              </button>
              <button
                onClick={() => dismissWarning('battery')}
                className="text-xs text-amber-600 hover:text-amber-800"
              >
                Continue Anyway
              </button>
            </div>
          </div>
        </div>
      )}

      {/* High Data Usage Warning */}
      {warnings.showDataWarning && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-start gap-3">
          <div className="flex-shrink-0 mt-0.5">
            <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium text-blue-800">High Data Usage Warning</h4>
              <button
                onClick={() => dismissWarning('data')}
                className="text-blue-600 hover:text-blue-800"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
            <p className="text-sm text-blue-700 mt-1">
              Data used this session: {sessionDataUsage.toFixed(1)} MB
              <span className="block">
                Rate: ~{(dataUsage.bytesPerMinute / 1024).toFixed(1)} KB/min
              </span>
            </p>
            <div className="flex gap-2 mt-2">
              <button
                onClick={onPauseRequested}
                className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded hover:bg-blue-200"
              >
                Pause Recording
              </button>
              <button
                onClick={() => dismissWarning('data')}
                className="text-xs text-blue-600 hover:text-blue-800"
              >
                Continue Anyway
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Session Stats (Always visible during recording) */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
        <div className="flex items-center justify-between text-xs text-gray-600">
          <div className="flex items-center gap-4">
            {battery && (
              <div className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M4 5h12v2H4V5zm0 4h12v2H4V9zm0 4h12v2H4v-2z" />
                </svg>
                <span>
                  {Math.round(battery.level * 100)}%
                  {battery.charging && ' ⚡'}
                </span>
              </div>
            )}
            <div className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zm0 4a1 1 0 011-1h12a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1v-6z" clipRule="evenodd" />
              </svg>
              <span>{sessionDataUsage.toFixed(1)} MB</span>
            </div>
          </div>
          <div className="text-gray-500">
            Live Monitoring
          </div>
        </div>
      </div>
    </div>
  );
};

export default BatteryDataWarnings;
