import React, { useState } from 'react';
import { useBatteryDataMonitor } from '../../../hooks/useBatteryDataMonitor';
import { PerformanceNoticeModal } from './PerformanceNoticeModal';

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
    // getBatteryTimeEstimate
  } = useBatteryDataMonitor();

  const [showBatteryModal, setShowBatteryModal] = useState(false);
  const [showDataModal, setShowDataModal] = useState(false);

  // const batteryTimeRemaining = getBatteryTimeEstimate();
  const sessionDataUsage = dataUsage.estimatedSessionUsage;

  // Show modal when warnings appear
  React.useEffect(() => {
    if (warnings.showBatteryWarning && !showBatteryModal) {
      setShowBatteryModal(true);
    }
    if (warnings.showDataWarning && !showDataModal) {
      setShowDataModal(true);
    }
  }, [warnings.showBatteryWarning, warnings.showDataWarning, showBatteryModal, showDataModal]);

  if (!isRecording) return null;

  return (
    <div className="space-y-2">
      {/* Compact warning banners (less intrusive) */}
      {warnings.showBatteryWarning && !showBatteryModal && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-amber-600">🔋</span>
            <span className="text-sm text-amber-700">
              Low Battery: {battery ? Math.round(battery.level * 100) : 0}%
            </span>
          </div>
          <button
            onClick={() => setShowBatteryModal(true)}
            className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded hover:bg-amber-200"
          >
            View Details
          </button>
        </div>
      )}

      {warnings.showDataWarning && !showDataModal && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-blue-600">📊</span>
            <span className="text-sm text-blue-700">
              High Data Usage: {sessionDataUsage.toFixed(1)} MB
            </span>
          </div>
          <button
            onClick={() => setShowDataModal(true)}
            className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded hover:bg-blue-200"
          >
            View Details
          </button>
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

      {/* Performance Notice Modals */}
      <PerformanceNoticeModal
        isVisible={showBatteryModal}
        type="battery"
        onPauseRecording={onPauseRequested}
        onContinueRecording={() => {
          setShowBatteryModal(false);
          dismissWarning('battery');
        }}
        onDismiss={() => {
          setShowBatteryModal(false);
          dismissWarning('battery');
        }}
      />

      <PerformanceNoticeModal
        isVisible={showDataModal}
        type="data"
        onPauseRecording={onPauseRequested}
        onContinueRecording={() => {
          setShowDataModal(false);
          dismissWarning('data');
        }}
        onDismiss={() => {
          setShowDataModal(false);
          dismissWarning('data');
        }}
      />
    </div>
  );
};

export default BatteryDataWarnings;
