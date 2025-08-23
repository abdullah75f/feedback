import { useState, useEffect } from 'react';

interface UserDataRequest {
  type: 'delete' | 'export' | 'access';
  email: string;
  reason?: string;
  timestamp: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
}

interface ConsentState {
  analytics: boolean;
  functional: boolean;
  performance: boolean;
  advertising: boolean;
  timestamp: number;
}

interface GDPRState {
  hasConsent: boolean;
  consentState: ConsentState | null;
  showConsentBanner: boolean;
  userDataRequests: UserDataRequest[];
}

export const useGDPRCompliance = () => {
  const [state, setState] = useState<GDPRState>({
    hasConsent: false,
    consentState: null,
    showConsentBanner: false,
    userDataRequests: []
  });

  // Load consent state from localStorage on mount
  useEffect(() => {
    try {
      const storedConsent = localStorage.getItem('feedback_gdpr_consent');
      if (storedConsent) {
        const consentState = JSON.parse(storedConsent);
        const isValid = Date.now() - consentState.timestamp < 365 * 24 * 60 * 60 * 1000; // 1 year
        
        if (isValid) {
          setState(prev => ({
            ...prev,
            hasConsent: true,
            consentState,
            showConsentBanner: false
          }));
        } else {
          // Consent expired, show banner again
          setState(prev => ({
            ...prev,
            showConsentBanner: true
          }));
        }
      } else {
        // No consent stored, show banner
        setState(prev => ({
          ...prev,
          showConsentBanner: true
        }));
      }

      // Load data requests
      const storedRequests = localStorage.getItem('feedback_gdpr_requests');
      if (storedRequests) {
        const requests = JSON.parse(storedRequests);
        setState(prev => ({
          ...prev,
          userDataRequests: requests
        }));
      }
    } catch (error) {
      console.error('Failed to load GDPR state:', error);
      setState(prev => ({
        ...prev,
        showConsentBanner: true
      }));
    }
  }, []);

  const saveConsent = (consent: Omit<ConsentState, 'timestamp'>) => {
    const consentWithTimestamp: ConsentState = {
      ...consent,
      timestamp: Date.now()
    };

    try {
      localStorage.setItem('feedback_gdpr_consent', JSON.stringify(consentWithTimestamp));
      setState(prev => ({
        ...prev,
        hasConsent: true,
        consentState: consentWithTimestamp,
        showConsentBanner: false
      }));
    } catch (error) {
      console.error('Failed to save consent:', error);
    }
  };

  const withdrawConsent = () => {
    try {
      localStorage.removeItem('feedback_gdpr_consent');
      setState(prev => ({
        ...prev,
        hasConsent: false,
        consentState: null,
        showConsentBanner: true
      }));
    } catch (error) {
      console.error('Failed to withdraw consent:', error);
    }
  };

  const requestDataDeletion = async (email: string, reason?: string): Promise<{ success: boolean; message: string }> => {
    const request: UserDataRequest = {
      type: 'delete',
      email,
      reason,
      timestamp: Date.now(),
      status: 'pending'
    };

    try {
      // Add to local requests
      const updatedRequests = [...state.userDataRequests, request];
      localStorage.setItem('feedback_gdpr_requests', JSON.stringify(updatedRequests));
      
      setState(prev => ({
        ...prev,
        userDataRequests: updatedRequests
      }));

      // In a real app, this would send the request to your backend
      // For now, we'll simulate the API call
      const response = await fetch('/api/v1/gdpr/delete-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        },
        body: JSON.stringify({
          email,
          reason,
          timestamp: request.timestamp
        })
      });

      if (response.ok) {
        return {
          success: true,
          message: 'Data deletion request submitted successfully. You will receive a confirmation email within 30 days.'
        };
      } else {
        // Update request status to failed
        const failedRequests = updatedRequests.map(r => 
          r.timestamp === request.timestamp ? { ...r, status: 'failed' as const } : r
        );
        localStorage.setItem('feedback_gdpr_requests', JSON.stringify(failedRequests));
        setState(prev => ({
          ...prev,
          userDataRequests: failedRequests
        }));

        return {
          success: false,
          message: 'Failed to submit deletion request. Please contact support.'
        };
      }
    } catch (error) {
      return {
        success: false,
        message: 'Network error. Please try again later or contact support.'
      };
    }
  };

  const requestDataExport = async (email: string): Promise<{ success: boolean; message: string }> => {
    const request: UserDataRequest = {
      type: 'export',
      email,
      timestamp: Date.now(),
      status: 'pending'
    };

    try {
      // Add to local requests
      const updatedRequests = [...state.userDataRequests, request];
      localStorage.setItem('feedback_gdpr_requests', JSON.stringify(updatedRequests));
      
      setState(prev => ({
        ...prev,
        userDataRequests: updatedRequests
      }));

      // In a real app, this would send the request to your backend
      const response = await fetch('/api/v1/gdpr/export-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        },
        body: JSON.stringify({
          email,
          timestamp: request.timestamp
        })
      });

      if (response.ok) {
        return {
          success: true,
          message: 'Data export request submitted successfully. You will receive your data via email within 30 days.'
        };
      } else {
        return {
          success: false,
          message: 'Failed to submit export request. Please contact support.'
        };
      }
    } catch (error) {
      return {
        success: false,
        message: 'Network error. Please try again later or contact support.'
      };
    }
  };

  const acceptAllCookies = () => {
    saveConsent({
      analytics: true,
      functional: true,
      performance: true,
      advertising: false // Keep conservative default
    });
  };

  const acceptEssentialOnly = () => {
    saveConsent({
      analytics: false,
      functional: true,
      performance: false,
      advertising: false
    });
  };

  const updateConsentPreferences = (newConsent: Omit<ConsentState, 'timestamp'>) => {
    saveConsent(newConsent);
  };

  const dismissConsentBanner = () => {
    setState(prev => ({
      ...prev,
      showConsentBanner: false
    }));
  };

  const canUseAnalytics = () => state.consentState?.analytics || false;
  const canUsePerformanceTracking = () => state.consentState?.performance || false;
  const canUseFunctionalCookies = () => state.consentState?.functional !== false; // Default to true

  return {
    hasConsent: state.hasConsent,
    consentState: state.consentState,
    showConsentBanner: state.showConsentBanner,
    userDataRequests: state.userDataRequests,
    saveConsent,
    withdrawConsent,
    acceptAllCookies,
    acceptEssentialOnly,
    updateConsentPreferences,
    dismissConsentBanner,
    requestDataDeletion,
    requestDataExport,
    canUseAnalytics,
    canUsePerformanceTracking,
    canUseFunctionalCookies
  };
};
