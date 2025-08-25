import React from 'react';
import { useSecurityCheck } from '../../../hooks/useSecurityCheck';

export const SecurityWarning: React.FC = () => {
  const { securityLevel, warnings, recommendations, isHttps, isSecureContext } = useSecurityCheck();

  if (securityLevel === 'secure') {
    return (
      <div className="flex items-center gap-1.5 bg-white/95 backdrop-blur-sm rounded-full px-2.5 py-1.5 shadow-lg border border-gray-300/80 relative z-50">
        <svg className="w-3 h-3 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
        </svg>
        <span className="text-xs text-gray-500 font-medium">
          Secure
        </span>
      </div>
    );
  }

  if (warnings.length === 0) return null;

  const bgColor = securityLevel === 'error' ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200';
  const iconColor = securityLevel === 'error' ? 'text-red-600' : 'text-amber-600';
  const textColor = securityLevel === 'error' ? 'text-red-800' : 'text-amber-800';
  const titleColor = securityLevel === 'error' ? 'text-red-800' : 'text-amber-800';

  return (
    <div className={`${bgColor} border rounded-lg p-3 mb-4`}>
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 mt-0.5">
          {securityLevel === 'error' ? (
            <svg className={`w-5 h-5 ${iconColor}`} fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          ) : (
            <svg className={`w-5 h-5 ${iconColor}`} fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
          )}
        </div>
        
        <div className="flex-1">
          <h4 className={`text-sm font-medium ${titleColor} mb-2`}>
            {securityLevel === 'error' ? '🔓 Security Issues Detected' : '⚠️ Security Recommendations'}
          </h4>
          
          {/* Security Status */}
          <div className={`text-xs ${textColor} mb-2 space-y-1`}>
            <div>HTTPS: {isHttps ? '✅ Enabled' : '❌ Disabled'}</div>
            <div>Secure Context: {isSecureContext ? '✅ Yes' : '❌ No'}</div>
          </div>
          
          {/* Warnings */}
          {warnings.length > 0 && (
            <div className={`text-sm ${textColor} mb-2`}>
              <div className="font-medium mb-1">Issues:</div>
              <ul className="list-disc list-inside space-y-1">
                {warnings.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
          
          {/* Recommendations */}
          {recommendations.length > 0 && (
            <div className={`text-sm ${textColor}`}>
              <div className="font-medium mb-1">Recommendations:</div>
              <ul className="list-disc list-inside space-y-1">
                {recommendations.map((rec, index) => (
                  <li key={index}>{rec}</li>
                ))}
              </ul>
            </div>
          )}
          
          {securityLevel === 'error' && (
            <div className={`text-xs ${textColor} mt-2 font-medium`}>
              Audio recording and location features may not work properly without HTTPS.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SecurityWarning;
