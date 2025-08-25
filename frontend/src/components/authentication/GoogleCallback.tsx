import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { googleAuthCallback } from '../../api/api';
import logo from '../../assets/Round Logo.png';

export default function GoogleCallback() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();
  const hasAttemptedRef = useRef(false);

  useEffect(() => {
    const handleGoogleCallback = async () => {
      // Prevent duplicate calls in React Strict Mode using ref
      if (hasAttemptedRef.current) return;
      hasAttemptedRef.current = true;
      
      try {
        // Get the authorization code from URL parameters
        const urlParams = new URLSearchParams(window.location.search);
        const code = urlParams.get('code');
        
        if (!code) {
          setError('No authorization code received from Google');
          setLoading(false);
          return;
        }

        // Send the code to our backend
        const { ok, data } = await googleAuthCallback(code);
        
        if (!ok) {
          const errorMessage = data.detail || 'Failed to authenticate with Google';
          
          // Check if this is a deleted account error and provide helpful guidance
          if (errorMessage.includes('permanently deleted') || errorMessage.includes('deleted and cannot be restored')) {
            setError('Your account has been permanently deleted and cannot be restored. You can create a new account with the same email if needed.');
          } else {
            setError(errorMessage);
          }
          setLoading(false);
          return;
        }

        // Store the JWT token
        localStorage.setItem('access_token', data.access_token);
        setSuccess(true);
        
        // Redirect to dashboard or home page
        setTimeout(() => {
          navigate('/dashboard');
        }, 1500);
        
      } catch (err) {
        setError('An error occurred during Google authentication');
        setLoading(false);
      }
    };

    handleGoogleCallback();
  }, [navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white px-4 py-6">
      <img src={logo} alt="Feedback Logo" className="w-20 h-20 mx-auto mb-6" />
      
      <div className="w-full max-w-sm bg-white rounded-xl shadow-lg p-6 text-center">
        {loading ? (
          <>
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black mx-auto mb-4"></div>
            <h3 className="text-lg font-semibold mb-2">Authenticating with Google...</h3>
            <p className="text-gray-600 text-sm">Please wait while we complete your sign-in.</p>
          </>
        ) : error ? (
          <>
            <div className="text-red-500 mb-4">
              <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold mb-2 text-red-600">Authentication Failed</h3>
            <p className="text-gray-600 text-sm mb-4">{error}</p>
            <button
              onClick={() => navigate('/create-account')}
              className="w-full bg-black text-white rounded-lg py-2.5 font-semibold hover:bg-gray-900 transition-colors"
            >
              Try Again
            </button>
          </>
        ) : success ? (
          <>
            <div className="text-green-500 mb-4">
              <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold mb-2 text-green-600">Success!</h3>
            <p className="text-gray-600 text-sm">Redirecting to your dashboard...</p>
          </>
        ) : (
          <>
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black mx-auto mb-4"></div>
            <h3 className="text-lg font-semibold mb-2">Processing...</h3>
            <p className="text-gray-600 text-sm">Please wait...</p>
          </>
        )}
      </div>
    </div>
  );
} 