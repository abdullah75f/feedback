import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../../assets/Round Logo.png';
import { loginUser, getGoogleAuthUrl } from '../../api/api';

export default function SignIn() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    password: ''
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setLoading(true);
    try {
      const { ok, data } = await loginUser(formData.username, formData.password);
      if (!ok) {
        if (data?.detail) {
          setErrors([typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)]);
        } else {
          setErrors(['Login failed. Please try again.']);
        }
      } else {
        localStorage.setItem('access_token', data.access_token);
        setErrors([]);
        navigate('/dashboard');
      }
    } catch (err) {
      setErrors(['Network error. Please check if the backend server is running.']);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    try {
      setErrors([]);
      setLoading(true);
      const { ok, data } = await getGoogleAuthUrl();
      if (!ok) {
        setErrors(['Failed to get Google authentication URL']);
        return;
      }
      window.location.href = data.auth_url;
    } catch (err) {
      setErrors(['Failed to start Google authentication']);
    } finally {
      setLoading(false);
    }
  };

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

        {/* Google Button */}
        <button
          type="button"
          onClick={handleGoogleAuth}
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 border border-gray-300 rounded-lg py-2.5 mb-3 font-medium hover:bg-gray-50 transition-colors text-sm disabled:opacity-50"
        >
          <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="Google" className="w-4 h-4" />
          {loading ? 'Connecting...' : 'Continue with Google'}
        </button>

        {/* Divider */}
        <div className="flex items-center my-3">
          <div className="flex-1 h-px bg-gray-200" />
          <span className="mx-3 text-gray-400 text-xs">or</span>
          <div className="flex-1 h-px bg-gray-200" />
        </div>

        <form className="space-y-3" onSubmit={handleSubmit}>
          {errors.length > 0 && (
            <div className="mb-2 text-red-600 text-xs">
              {errors.map((err, idx) => (
                <div key={idx}>{err}</div>
              ))}
            </div>
          )}
          
          <div>
            <label className="block text-gray-700 text-xs mb-1 font-medium">Username *</label>
            <input
              type="text"
              name="username"
              value={formData.username}
              onChange={handleInputChange}
              placeholder="Enter your username"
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