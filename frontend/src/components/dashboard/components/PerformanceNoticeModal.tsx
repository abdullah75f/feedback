import React from 'react';
import { useBatteryDataMonitor } from '../../../hooks/useBatteryDataMonitor';

interface PerformanceNoticeModalProps {
  isVisible: boolean;
  onPauseRecording?: () => void;
  onContinueRecording?: () => void;
  onDismiss: () => void;
  type: 'battery' | 'data' | 'performance';
}

export const PerformanceNoticeModal: React.FC<PerformanceNoticeModalProps> = ({
  isVisible,
  onPauseRecording,
  onContinueRecording,
  onDismiss,
  type
}) => {
  const {
    battery,
    dataUsage,
    getBatteryTimeEstimate
  } = useBatteryDataMonitor();

  if (!isVisible) return null;

  const batteryTimeRemaining = getBatteryTimeEstimate();
  const sessionDataUsage = dataUsage.estimatedSessionUsage;
  const batteryPercentage = battery ? Math.round(battery.level * 100) : 0;

  const getContent = () => {
    switch (type) {
      case 'battery':
        return {
          icon: '🔋',
          title: 'Low Battery Warning',
          message: 'Your device battery is running low. Consider pausing your recording to preserve battery life.',
          color: 'amber',
          details: [
            `Battery Level: ${batteryPercentage}%${battery?.charging ? ' (Charging)' : ''}`,
            batteryTimeRemaining ? `Estimated Time: ~${Math.round(batteryTimeRemaining * 60)} minutes` : null
          ].filter(Boolean)
        };
      case 'data':
        return {
          icon: '📊',
          title: 'High Data Usage Alert',
          message: 'Your recording session is using significant data. Monitor your usage if on a limited plan.',
          color: 'blue',
          details: [
            `Session Usage: ${sessionDataUsage.toFixed(1)} MB`,
            `Current Rate: ~${(dataUsage.bytesPerMinute / 1024).toFixed(1)} KB/min`
          ]
        };
      case 'performance':
      default:
        return {
          icon: '⚡',
          title: 'Performance Notice',
          message: 'System performance may be affected. Consider optimizing your recording session.',
          color: 'yellow',
          details: [
            `Battery: ${batteryPercentage}%`,
            `Data Used: ${sessionDataUsage.toFixed(1)} MB`
          ]
        };
    }
  };

  const content = getContent();
  const colorClasses = {
    amber: {
      bg: 'bg-amber-500',
      text: 'text-amber-900',
      button: 'bg-amber-600 hover:bg-amber-700',
      secondary: 'bg-amber-100 text-amber-800 hover:bg-amber-200'
    },
    blue: {
      bg: 'bg-blue-500',
      text: 'text-blue-900',
      button: 'bg-blue-600 hover:bg-blue-700',
      secondary: 'bg-blue-100 text-blue-800 hover:bg-blue-200'
    },
    yellow: {
      bg: 'bg-yellow-500',
      text: 'text-yellow-900',
      button: 'bg-yellow-600 hover:bg-yellow-700',
      secondary: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200'
    }
  };

  const colors = colorClasses[content.color as keyof typeof colorClasses];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Blurred Background Overlay */}
      <div 
        className="absolute inset-0 bg-black/30 backdrop-blur-md"
        onClick={onDismiss}
      />
      
      {/* Modal Content */}
      <div className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full transform transition-all">
        {/* Header with Battery Display */}
        <div className={`${colors.bg} rounded-t-2xl p-6 text-white relative overflow-hidden`}>
          {/* Background Pattern */}
          <div className="absolute inset-0 opacity-10">
            <div className="absolute -top-4 -right-4 w-24 h-24 rounded-full border-4 border-white/20"></div>
            <div className="absolute -bottom-6 -left-6 w-32 h-32 rounded-full border-4 border-white/10"></div>
          </div>
          
          <div className="relative">
            {/* Close Button */}
            <button
              onClick={onDismiss}
              className="absolute -top-2 -right-2 w-8 h-8 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center transition-colors"
            >
              <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {/* Icon and Title */}
            <div className="flex items-center gap-3 mb-4">
              <div className="text-4xl">{content.icon}</div>
              <div>
                <h3 className="text-xl font-bold">{content.title}</h3>
                {battery && (
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex items-center gap-1">
                      {/* Battery Icon with Level */}
                      <div className="relative">
                        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M15.67 4H14V2c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4.33C3.6 4 3 4.6 3 5.33v15.33C3 21.4 3.6 22 4.33 22h11.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4z"/>
                        </svg>
                        {/* Battery Level Fill */}
                        <div 
                          className="absolute top-1 left-1 bg-white rounded-sm transition-all duration-300"
                          style={{ 
                            width: `${Math.max(2, (batteryPercentage / 100) * 16)}px`, 
                            height: '16px'
                          }}
                        />
                      </div>
                      <span className="text-lg font-bold">{batteryPercentage}%</span>
                      {battery.charging && <span className="text-yellow-300">⚡</span>}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Large Battery Display (if battery warning) */}
            {type === 'battery' && battery && (
              <div className="bg-white/20 rounded-xl p-4 mb-4">
                <div className="flex items-center justify-center">
                  <div className="text-center">
                    <div className="text-5xl font-bold mb-2">{batteryPercentage}%</div>
                    <div className="text-sm opacity-80">
                      {battery.charging ? 'Charging' : 'On Battery'}
                    </div>
                    {batteryTimeRemaining && !battery.charging && (
                      <div className="text-xs opacity-70 mt-1">
                        ~{Math.round(batteryTimeRemaining * 60)} min remaining
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Message */}
          <p className="text-gray-700 mb-4 leading-relaxed">
            {content.message}
          </p>

          {/* Details */}
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <h4 className="font-medium text-gray-900 mb-2">Current Status:</h4>
            <div className="space-y-1">
              {content.details.map((detail, index) => (
                <div key={index} className="text-sm text-gray-600 flex items-center gap-2">
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full"></div>
                  {detail}
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            {onPauseRecording && (
              <button
                onClick={onPauseRecording}
                className={`flex-1 px-4 py-3 ${colors.button} text-white rounded-lg font-medium transition-colors`}
              >
                ⏸️ Pause Recording
              </button>
            )}
            
            <button
              onClick={onContinueRecording || onDismiss}
              className={`flex-1 px-4 py-3 ${colors.secondary} rounded-lg font-medium transition-colors`}
            >
              {onContinueRecording ? '▶️ Continue' : 'Dismiss'}
            </button>
          </div>

          {/* Tips */}
          <div className="mt-4 p-3 bg-blue-50 rounded-lg">
            <h5 className="text-xs font-medium text-blue-900 mb-1">💡 Tips:</h5>
            <ul className="text-xs text-blue-700 space-y-1">
              {type === 'battery' && (
                <>
                  <li>• Connect your device to a charger</li>
                  <li>• Reduce screen brightness to save power</li>
                  <li>• Close other apps running in background</li>
                </>
              )}
              {type === 'data' && (
                <>
                  <li>• Switch to Wi-Fi if available</li>
                  <li>• Monitor your data plan usage</li>
                  <li>• Consider recording shorter segments</li>
                </>
              )}
              {type === 'performance' && (
                <>
                  <li>• Close unnecessary browser tabs</li>
                  <li>• Ensure stable internet connection</li>
                  <li>• Consider restarting the browser</li>
                </>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PerformanceNoticeModal;
