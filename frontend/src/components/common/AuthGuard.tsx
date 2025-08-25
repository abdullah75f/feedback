import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthInterceptor } from '../../utils/authInterceptor';

interface AuthGuardProps {
  children: React.ReactNode;
}

const AuthGuard: React.FC<AuthGuardProps> = ({ children }) => {
  const navigate = useNavigate();
  const [isValidating, setIsValidating] = useState(true);

  useEffect(() => {
    const validateAuth = async () => {
      try {
        const token = localStorage.getItem('access_token');
        if (!token) {
          navigate('/signin');
          return;
        }

        // Add timeout to prevent infinite loading
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Validation timeout')), 10000)
        );

        // Validate account status to check if user still exists
        const validationPromise = AuthInterceptor.validateAccountStatus();
        const isValid = await Promise.race([validationPromise, timeoutPromise]) as boolean;
        
        if (!isValid) {
          // Account validation failed - redirect to login
          localStorage.removeItem('access_token');
          localStorage.removeItem('user_data');
          navigate('/signin');
          return;
        }

        setIsValidating(false);
      } catch (error) {
        console.error('Auth validation error:', error);
        // Clear tokens and redirect on any error
        localStorage.removeItem('access_token');
        localStorage.removeItem('user_data');
        navigate('/signin');
      }
    };

    validateAuth();
  }, [navigate]);

  // Show loading while validating
  if (isValidating) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Validating your session...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default AuthGuard; 