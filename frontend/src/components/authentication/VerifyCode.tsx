import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import logo from '../../assets/Round Logo.png';
import { resetPassword } from '../../api/api';

interface PasswordValidation {
  length: boolean;
  uppercase: boolean;
  lowercase: boolean;
  number: boolean;
  special: boolean;
}

export default function VerifyCode() {
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email || '';

  // Password validation state
  const [passwordValidation, setPasswordValidation] = useState<PasswordValidation>({
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    special: false
  });

  // Redirect if no email is provided
  useEffect(() => {
    if (!email) {
      navigate('/reset-password');
    }
  }, [email, navigate]);

  // Password validation function
  const validatePassword = (password: string): PasswordValidation => {
    return {
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /\d/.test(password),
      special: /[!@#$%^&*(),.?":{}|<>]/.test(password)
    };
  };

  // Update password validation when password changes
  useEffect(() => {
    setPasswordValidation(validatePassword(password));
  }, [password]);

  // Check if password meets all requirements
  const isPasswordValid = Object.values(passwordValidation).every(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setSuccess(false);
    setLoading(true);

    // Validate passwords match
    if (password !== confirmPassword) {
      setErrors(['Passwords do not match']);
      setLoading(false);
      return;
    }

    // Validate password strength
    if (!isPasswordValid) {
      setErrors(['Please ensure your password meets all requirements']);
      setLoading(false);
      return;
    }

    try {
      const { ok, data } = await resetPassword(email, code, password);
      
      if (!ok) {
        if (data?.detail) {
          setErrors([typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)]);
        } else {
          setErrors(['Failed to reset password. Please try again.']);
        }
      } else {
        setSuccess(true);
        // Navigate to sign in page after a short delay
        setTimeout(() => {
          navigate('/signin');
        }, 1500);
      }
    } catch (err) {
      setErrors(['Network error. Please try again.']);
    } finally {
      setLoading(false);
    }
  };

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(value);
  };

  return (
    <div className="min-h-screen flex flex-col items-center bg-white px-4 py-6">
      {/* Logo and Title */}
      <img src={logo} alt="Feedback Logo" className="w-20 h-20 mx-auto mt-6 mb-3" />
      <h2 className="text-center text-gray-400 text-sm font-normal mb-4">
        Reset your password
      </h2>
      
      {/* Form Card */}
      <div className="w-full max-w-sm bg-white rounded-xl shadow-lg p-5 mb-6 border border-gray-100">
        <h3 className="text-xl font-bold text-black text-left mb-4 font-inter">
          Reset Password
        </h3>
        
        <p className="text-gray-500 text-xs mb-4">
          Enter the 6-digit code sent to your email and set a new password
        </p>
        
        <form className="space-y-3" onSubmit={handleSubmit}>
          {errors.length > 0 && (
            <div className="mb-2 text-red-600 text-xs">
              {errors.map((err, idx) => (
                <div key={idx}>{err}</div>
              ))}
            </div>
          )}
          
          {success && (
            <div className="mb-2 text-green-600 text-xs">
              Password reset successfully! Redirecting to sign in...
            </div>
          )}
          
          <div>
            <label className="block text-gray-700 text-xs mb-1 font-medium">Verification Code</label>
            <input
              type="text"
              value={code}
              onChange={handleCodeChange}
              placeholder="Enter 6-digit code"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black text-sm text-center tracking-widest"
              required
              maxLength={6}
            />
          </div>

          <div>
            <label className="block text-gray-700 text-xs mb-1 font-medium">New Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black pr-10 text-sm"
                autoComplete="new-password"
                required
                minLength={8}
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-black hover:text-black cursor-pointer"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>
            
            {/* Password validation checklist */}
            {password && (
              <div className="mt-2 space-y-1">
                <div className="text-xs font-medium text-gray-600 mb-2">Password Requirements:</div>
                <div className={`text-xs flex items-center ${passwordValidation.length ? 'text-green-600' : 'text-red-500'}`}>
                  <span className="mr-1">{passwordValidation.length ? '✓' : '✗'}</span>
                  At least 8 characters
                </div>
                <div className={`text-xs flex items-center ${passwordValidation.uppercase ? 'text-green-600' : 'text-red-500'}`}>
                  <span className="mr-1">{passwordValidation.uppercase ? '✓' : '✗'}</span>
                  One uppercase letter (A-Z)
                </div>
                <div className={`text-xs flex items-center ${passwordValidation.lowercase ? 'text-green-600' : 'text-red-500'}`}>
                  <span className="mr-1">{passwordValidation.lowercase ? '✓' : '✗'}</span>
                  One lowercase letter (a-z)
                </div>
                <div className={`text-xs flex items-center ${passwordValidation.number ? 'text-green-600' : 'text-red-500'}`}>
                  <span className="mr-1">{passwordValidation.number ? '✓' : '✗'}</span>
                  One number (0-9)
                </div>
                <div className={`text-xs flex items-center ${passwordValidation.special ? 'text-green-600' : 'text-red-500'}`}>
                  <span className="mr-1">{passwordValidation.special ? '✓' : '✗'}</span>
                  One special character (!@#$%^&*(),.?":{}|&lt;&gt;)
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-gray-700 text-xs mb-1 font-medium">Confirm Password</label>
            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                className={`w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black pr-10 text-sm ${
                  confirmPassword && password !== confirmPassword 
                    ? 'border-red-300 focus:ring-red-500' 
                    : 'border-gray-300 focus:ring-black'
                }`}
                autoComplete="new-password"
                required
                minLength={8}
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-black hover:text-black cursor-pointer"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                {showConfirmPassword ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>
            {confirmPassword && password !== confirmPassword && (
              <div className="text-xs text-red-500 mt-1">Passwords do not match</div>
            )}
          </div>
          
          <button
            type="submit"
            className="w-full bg-black text-white rounded-lg py-2.5 font-semibold mt-2 hover:bg-gray-900 transition cursor-pointer text-sm disabled:bg-gray-400 disabled:cursor-not-allowed"
            disabled={loading || code.length !== 6 || !isPasswordValid || password !== confirmPassword}
          >
            {loading ? 'Resetting...' : 'Reset Password'}
          </button>
        </form>
        
        <p className="text-center text-gray-500 text-xs mt-4">
          <a href="/signin" className="text-black font-semibold hover:underline">Back to Sign In</a>
        </p>
      </div>
    </div>
  );
} 