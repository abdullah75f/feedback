import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../../assets/Round Logo.png';

export default function GoogleCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    // Redirect to sign-in page since Google authentication is no longer available
    navigate('/sign-in');
  }, [navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white px-4 py-6">
      <img src={logo} alt="Feedback Logo" className="w-20 h-20 mx-auto mb-6" />
      
      <div className="w-full max-w-sm bg-white rounded-xl shadow-lg p-6 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black mx-auto mb-4"></div>
        <h3 className="text-lg font-semibold mb-2">Redirecting...</h3>
        <p className="text-gray-600 text-sm">Please wait while we redirect you to the sign-in page.</p>
      </div>
    </div>
  );
} 