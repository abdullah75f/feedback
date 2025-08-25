import React from 'react';

/**
 * Authentication interceptor for handling deleted accounts and expired tokens
 * This utility ensures users with deleted accounts are automatically logged out
 */

export class AuthInterceptor {
  private static instance: AuthInterceptor;
  private static isLoggingOut = false; // Prevent multiple logout attempts
  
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
          data.detail.includes('Authentication revoked') ||
          data.detail.includes('Account has been permanently deleted')
        )) {
          // Account has been deleted - force logout
          AuthInterceptor.forceLogout('Your account has been permanently deleted. You have been logged out.');
          return response;
        }
        
        // Check for other auth errors
        if (data.detail && (
          data.detail.includes('Could not validate credentials') ||
          data.detail.includes('Inactive user') ||
          data.detail.includes('Token expired') ||
          data.detail.includes('Account is deactivated')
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
    // Prevent multiple logout attempts
    if (AuthInterceptor.isLoggingOut) {
      return;
    }
    
    AuthInterceptor.isLoggingOut = true;
    
    // Clear authentication data
    localStorage.removeItem('access_token');
    localStorage.removeItem('user_data');
    localStorage.removeItem('refresh_token');
    
    // Show user-friendly message
    if (typeof window !== 'undefined') {
      // Create a custom event to notify the app about forced logout
      const logoutEvent = new CustomEvent('forceLogout', {
        detail: { message }
      });
      window.dispatchEvent(logoutEvent);
      
      // Redirect to login page with deletion parameter if it's a deleted account
      setTimeout(() => {
        const isDeletedAccount = message.includes('permanently deleted');
        const redirectUrl = isDeletedAccount ? '/signin?deleted=true' : '/signin';
        window.location.href = redirectUrl;
      }, 1000);
    }
  }
  
  /**
   * Check if user account still exists (for startup validation)
   */
  static async validateAccountStatus(): Promise<boolean> {
    try {
      const token = localStorage.getItem('access_token');
      if (!token) {
        return false;
      }
      
      const response = await fetch('/api/v1/users/me', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.status === 401 || response.status === 403) {
        const data = await response.json();
        console.log('Account validation failed:', data.detail);
        
        // Any 401/403 means the token is invalid or account is deleted
        // Clear the invalid token
        localStorage.removeItem('access_token');
        localStorage.removeItem('user_data');
        return false;
      }
      
      return response.ok;
    } catch (error) {
      console.error('Failed to validate account status:', error);
      // Clear tokens on any error
      localStorage.removeItem('access_token');
      localStorage.removeItem('user_data');
      return false;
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
