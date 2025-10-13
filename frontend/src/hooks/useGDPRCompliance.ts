import { useState, useEffect } from 'react';

// Helper function to get current user email from JWT
const getCurrentUserEmail = async (): Promise<string | null> => {
  try {
    const token = localStorage.getItem('access_token');
    if (!token) {
      return null;
    }

    const response = await fetch('/api/v1/users/me', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (response.ok) {
      const userData = await response.json();
      return userData.email;
    }
    return null;
  } catch (error) {
    console.error('Failed to get current user email:', error);
    return null;
  }
};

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
  const [isExporting, setIsExporting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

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

  const requestDataDeletion = async (reason?: string): Promise<{ success: boolean; message: string; immediate_logout?: boolean }> => {
    setIsDeleting(true);
    try {
      // Get current user email from JWT
      const userEmail = await getCurrentUserEmail();
      if (!userEmail) {
        return {
          success: false,
          message: 'Unable to identify user. Please log in again.'
        };
      }
      const request: UserDataRequest = {
        type: 'delete',
        email: userEmail,
        reason,
        timestamp: Date.now(),
        status: 'pending'
      };

      // Inner try block for actual deletion
      try {
      // Add to local requests
      const updatedRequests = [...state.userDataRequests, request];
      localStorage.setItem('feedback_gdpr_requests', JSON.stringify(updatedRequests));
      
      setState(prev => ({
        ...prev,
        userDataRequests: updatedRequests
      }));

      // Send the request to the backend
      const token = localStorage.getItem('access_token');
      const response = await fetch('/api/v1/privacy/delete-user-data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          reason: reason || 'User requested data deletion'
        })
      });

      if (response.ok) {
        const result = await response.json();
        
        // Handle immediate logout if requested
        if (result.immediate_logout) {
          // Clear all authentication data
          localStorage.removeItem('access_token');
          localStorage.removeItem('user_data');
          localStorage.removeItem('feedback_gdpr_requests');
          
          // Show logout message briefly before redirect
          setTimeout(() => {
            window.location.href = '/signin?deleted=true';
          }, 2000);
          
          return {
            success: true,
            message: 'Account successfully deleted. You will be automatically logged out.',
            immediate_logout: true
          };
        }
        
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
    } finally {
      setIsDeleting(false);
    }
  };

  const requestDataExport = async (): Promise<{ success: boolean; message: string }> => {
    setIsExporting(true);
    try {
      // Get current user email from JWT
      const userEmail = await getCurrentUserEmail();
      if (!userEmail) {
        return {
          success: false,
          message: 'Unable to identify user. Please log in again.'
        };
      }
      const request: UserDataRequest = {
        type: 'export',
        email: userEmail,
        timestamp: Date.now(),
        status: 'pending'
      };

      // Add to local requests
      const updatedRequests = [...state.userDataRequests, request];
      localStorage.setItem('feedback_gdpr_requests', JSON.stringify(updatedRequests));
      
      setState(prev => ({
        ...prev,
        userDataRequests: updatedRequests
      }));

      // Send the request to the backend
      const token = localStorage.getItem('access_token');
      const response = await fetch('/api/v1/privacy/export-data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({})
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
    } finally {
      setIsExporting(false);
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
    isExporting,
    isDeleting,
    canUseAnalytics,
    canUsePerformanceTracking,
    canUseFunctionalCookies
  };
};
