import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import logo from '../../assets/Round Logo.png';
import { loginWithAccountSelection, loginUser } from '../../api/api';
import AccountSelection from './AccountSelection';

export default function SignIn() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [isAccountDeleted, setIsAccountDeleted] = useState(false);
  // const [showDeletionMessage, setShowDeletionMessage] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  
  // Account selection state
  const [showAccountSelection, setShowAccountSelection] = useState(false);
  const [accountSelectionData, setAccountSelectionData] = useState<{
    accounts: any[];
    email: string;
    password: string;
  } | null>(null);

  // Check for deletion redirect
  useEffect(() => {
    const urlParams = new URLSearchParams(location.search);
    if (urlParams.get('deleted') === 'true') {
              // setShowDeletionMessage(true);
      setIsAccountDeleted(true);
      setErrors(['Your account has been successfully deleted and you have been logged out for security reasons.']);
    }
  }, [location]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setIsAccountDeleted(false);
    setLoading(true);
    try {
      const { ok, data } = await loginWithAccountSelection(formData.email, formData.password);
      if (!ok) {
        if (data?.detail) {
          const errorMessage = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
          
          // Check if this is a deleted account error
          if (errorMessage.includes('permanently deleted') || errorMessage.includes('deleted and cannot be restored')) {
            setIsAccountDeleted(true);
          }
          
          setErrors([errorMessage]);
        } else {
          setErrors(['Login failed. Please try again.']);
        }
      } else {
        // Check if account selection is required
        if (data.requires_account_selection) {
          setAccountSelectionData({
            accounts: data.accounts,
            email: formData.email,
            password: formData.password
          });
          setShowAccountSelection(true);
        } else {
          // Single account - proceed with login
          const loginResponse = await loginUser(formData.email, formData.password);
          if (loginResponse.ok) {
            localStorage.setItem('access_token', loginResponse.data.access_token);
            setErrors([]);
            navigate('/dashboard');
          } else {
            setErrors(['Login failed. Please try again.']);
          }
        }
      }
    } catch (err) {
      setErrors(['Network error. Please check if the backend server is running.']);
    } finally {
      setLoading(false);
    }
  };

  const handleAccountSelected = (token: any) => {
    localStorage.setItem('access_token', token.access_token);
    setShowAccountSelection(false);
    setAccountSelectionData(null);
    navigate('/dashboard');
  };

  const handleBackToLogin = () => {
    setShowAccountSelection(false);
    setAccountSelectionData(null);
  };


  // Show account selection if needed
  if (showAccountSelection && accountSelectionData) {
    return (
      <AccountSelection
        accounts={accountSelectionData.accounts}
        email={accountSelectionData.email}
        password={accountSelectionData.password}
        onAccountSelected={handleAccountSelected}
        onBack={handleBackToLogin}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center bg-white px-4 py-6">
      {/* Logo and Title */}
      <img src={logo} alt="Feedback Logo" className="w-20 h-20 mx-auto mt-6 mb-3" />
      <h2 className="text-center text-gray-400 text-sm font-normal mb-4">
        Welcome back!
      </h2>
      
      {/* Form Card */}
      <div className="w-full max-w-sm bg-white rounded-xl shadow-lg p-5 mb-6 border border-gray-100">
        <h3 className="text-xl font-bold text-black text-left mb-4 font-inter">
          Sign In
        </h3>


        <form className="space-y-3" onSubmit={handleSubmit}>
          {errors.length > 0 && (
            <div className={`mb-2 text-xs p-3 rounded-lg border ${
              isAccountDeleted 
                ? 'bg-orange-50 text-orange-700 border-orange-200' 
                : 'bg-red-50 text-red-600 border-red-200'
            }`}>
              {isAccountDeleted && (
                <div className="flex items-start space-x-2 mb-2">
                  <svg className="w-4 h-4 text-orange-600 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <div className="font-semibold text-orange-800">Account Permanently Deleted</div>
                </div>
              )}
              {errors.map((err, idx) => (
                <div key={idx} className={isAccountDeleted ? 'text-orange-700' : 'text-red-600'}>
                  {err}
                </div>
              ))}
              {isAccountDeleted && (
                <div className="mt-3 pt-2 border-t border-orange-200">
                  <button
                    type="button"
                    onClick={() => navigate('/create-account')}
                    className="text-orange-800 hover:text-orange-900 underline font-medium"
                  >
                    Create a new account →
                  </button>
                </div>
              )}
            </div>
          )}
          
          <div>
            <label className="block text-gray-700 text-xs mb-1 font-medium">Email *</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              placeholder="Enter your email"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black text-sm"
              required
            />
          </div>
          
          <div>
            <label className="block text-gray-700 text-xs mb-1 font-medium">Password *</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder="Enter your password"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black pr-10 text-sm"
                autoComplete="current-password"
                required
                ref={passwordInputRef}
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-black hover:text-black cursor-pointer"
                onClick={() => {
                  const input = passwordInputRef.current;
                  if (input) {
                    const pos = input.selectionStart || 0;
                    setShowPassword((v) => !v);
                    setTimeout(() => {
                      input.setSelectionRange(pos, pos);
                    }, 0);
                  } else {
                    setShowPassword((v) => !v);
                  }
                }}
                onMouseDown={e => e.preventDefault()}
                tabIndex={-1}
              >
                {showPassword ? (
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12.5 10C12.5 10.663 12.2366 11.2989 11.7678 11.7678C11.2989 12.2366 10.663 12.5 10 12.5C9.33696 12.5 8.70107 12.2366 8.23223 11.7678C7.76339 11.2989 7.5 10.663 7.5 10C7.5 9.33696 7.76339 8.70107 8.23223 8.23223C8.70107 7.76339 9.33696 7.5 10 7.5C10.663 7.5 11.2989 7.76339 11.7678 8.23223C12.2366 8.70107 12.5 9.33696 12.5 10Z" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M2.04785 9.99981C3.10952 6.619 6.26868 4.1665 9.99952 4.1665C13.7312 4.1665 16.8895 6.619 17.9512 9.99981C16.8895 13.3807 13.7312 15.8332 9.99952 15.8332C6.26868 15.8332 3.10952 13.3807 2.04785 9.99981Z" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12.5 10C12.5 10.663 12.2366 11.2989 11.7678 11.7678C11.2989 12.2366 10.663 12.5 10 12.5C9.33696 12.5 8.70107 12.2366 8.23223 11.7678C7.76339 11.2989 7.5 10.663 7.5 10C7.5 9.33696 7.76339 8.70107 8.23223 8.23223C8.70107 7.76339 9.33696 7.5 10 7.5C10.663 7.5 11.2989 7.76339 11.7678 8.23223C12.2366 8.70107 12.5 9.33696 12.5 10Z" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M2.04785 9.99981C3.10952 6.619 6.26868 4.1665 9.99952 4.1665C13.7312 4.1665 16.8895 6.619 17.9512 9.99981C16.8895 13.3807 13.7312 15.8332 9.99952 15.8332C6.26868 15.8332 3.10952 13.3807 2.04785 9.99981Z" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <line x1="4" y1="16" x2="16" y2="4" stroke="black" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                )}
              </button>
            </div>
            <div className="text-right mt-1">
              <a href="/reset-password" className="text-xs text-gray-500 hover:text-black">Forgot Password?</a>
            </div>
          </div>
          
          <button
            type="submit"
            className="w-full bg-black text-white rounded-lg py-2.5 font-semibold mt-2 hover:bg-gray-900 transition cursor-pointer text-sm"
            disabled={loading}
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>
        
        <p className="text-center text-gray-500 text-xs mt-4">
          Don&apos;t have an account?{' '}
          <a href="/create-account" className="text-black font-semibold hover:underline">Create Account</a>
        </p>
      </div>
    </div>
  );
} 