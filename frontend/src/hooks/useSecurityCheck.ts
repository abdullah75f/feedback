import { useState, useEffect } from 'react';

interface SecurityState {
  isHttps: boolean;
  isSecureContext: boolean;
  warnings: string[];
  recommendations: string[];
}

export const useSecurityCheck = () => {
  const [securityState, setSecurityState] = useState<SecurityState>({
    isHttps: false,
    isSecureContext: false,
    warnings: [],
    recommendations: []
  });

  useEffect(() => {
    const checkSecurity = () => {
      const isHttps = window.location.protocol === 'https:';
      const isSecureContext = window.isSecureContext;
      const warnings: string[] = [];
      const recommendations: string[] = [];

      // Check HTTPS
      if (!isHttps && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
        warnings.push('App is not running over HTTPS. Audio recording may not work on some browsers.');
        recommendations.push('Use HTTPS in production for secure data transmission.');
      }

      // Check Secure Context (required for getUserMedia, geolocation, etc.)
      if (!isSecureContext) {
        warnings.push('App is not in a secure context. Audio recording and geolocation may not work.');
        recommendations.push('Ensure the app runs over HTTPS or on localhost for development.');
      }

      // Check if we're in development
      const isDevelopment = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      
      if (isDevelopment && isHttps) {
        recommendations.push('Development environment is using HTTPS - excellent for testing production behavior!');
      }

      setSecurityState({
        isHttps,
        isSecureContext,
        warnings,
        recommendations
      });
    };

    checkSecurity();
  }, []);

  const getSecurityLevel = (): 'secure' | 'warning' | 'error' => {
    if (securityState.warnings.length === 0) return 'secure';
    if (securityState.isSecureContext) return 'warning';
    return 'error';
  };

  return {
    ...securityState,
    securityLevel: getSecurityLevel()
  };
};
