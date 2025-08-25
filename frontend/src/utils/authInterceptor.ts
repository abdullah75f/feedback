import React from 'react';

/**
 * Authentication interceptor for handling deleted accounts and expired tokens
 * This utility ensures users with deleted accounts are automatically logged out
 */

export class AuthInterceptor {
  private static instance: AuthInterceptor;
  
  private constructor() {}
  
  static getInstance(): AuthInterceptor {
    if (!AuthInterceptor.instance) {
      AuthInterceptor.instance = new AuthInterceptor();
    }
    return AuthInterceptor.instance;
  }
  
  /**
   * Intercept API responses to handle authentication errors
   */
  static async handleResponse(response: Response): Promise<Response> {
    // Check for authentication errors
    if (response.status === 401 || response.status === 403) {
      try {
        const data = await response.clone().json();
        
        // Check if this is a deleted account error
        if (data.detail && (
          data.detail.includes('permanently deleted') ||
          data.detail.includes('deleted and cannot be restored') ||
          data.detail.includes('Authentication revoked')
        )) {
          // Account has been deleted - force logout
          AuthInterceptor.forceLogout('Your account has been permanently deleted.');
          return response;
        }
        
        // Check for other auth errors
        if (data.detail && (
          data.detail.includes('Could not validate credentials') ||
          data.detail.includes('Inactive user') ||
          data.detail.includes('Token expired')
        )) {
          // Token is invalid or expired - force logout
          AuthInterceptor.forceLogout('Your session has expired. Please log in again.');
          return response;
        }
        
      } catch (error) {
        // If we can't parse the response, it might still be an auth error
        console.warn('Failed to parse error response:', error);
      }
    }
    
    return response;
  }
  
  /**
   * Force logout user and redirect to login
   */
  private static forceLogout(message: string) {
    // Clear authentication data
    localStorage.removeItem('access_token');
    localStorage.removeItem('user_data');
    
    // Show user-friendly message
    if (typeof window !== 'undefined') {
      // Create a custom event to notify the app about forced logout
      const logoutEvent = new CustomEvent('forceLogout', {
        detail: { message }
      });
      window.dispatchEvent(logoutEvent);
      
      // Redirect to login page
      setTimeout(() => {
        window.location.href = '/signin';
      }, 2000);
    }
  }
  
  /**
   * Wrapper for fetch that includes auth interceptor
   */
  static async fetchWithAuth(url: string, options: RequestInit = {}): Promise<Response> {
    // Add authorization header if token exists
    const token = localStorage.getItem('access_token');
    if (token) {
      options.headers = {
        ...options.headers,
        'Authorization': `Bearer ${token}`
      };
    }
    
    // Make the request
    const response = await fetch(url, options);
    
    // Handle the response through our interceptor
    return AuthInterceptor.handleResponse(response);
  }
}

/**
 * Hook for listening to forced logout events
 */
export const useAuthInterceptor = () => {
  const [logoutMessage, setLogoutMessage] = React.useState<string | null>(null);
  
  React.useEffect(() => {
    const handleForceLogout = (event: CustomEvent) => {
      setLogoutMessage(event.detail.message);
      
      // Clear the message after showing it
      setTimeout(() => {
        setLogoutMessage(null);
      }, 5000);
    };
    
    window.addEventListener('forceLogout', handleForceLogout as EventListener);
    
    return () => {
      window.removeEventListener('forceLogout', handleForceLogout as EventListener);
    };
  }, []);
  
  return { logoutMessage };
};

// Export default fetch wrapper
export const authFetch = AuthInterceptor.fetchWithAuth;
