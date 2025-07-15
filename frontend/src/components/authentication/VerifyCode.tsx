import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import logo from '../../assets/Round Logo.png';

export default function VerifyCode() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email || '';

  // Redirect if no email is provided
  useEffect(() => {
    if (!email) {
      navigate('/reset-password');
    }
  }, [email, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setSuccess(false);
    setLoading(true);

    try {
      // TODO: Add backend API call
      // const response = await fetch('http://localhost:8000/api/v1/auth/verify-code', {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({ email, code }),
      // });
      
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      setSuccess(true);
      // Navigate to new password page after a short delay
      setTimeout(() => {
        navigate('/new-password', { state: { email, code } });
      }, 1500);
    } catch (err) {
      setErrors(['Invalid verification code. Please try again.']);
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
          Enter the 6-digit code sent to your email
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
              Code verified! Redirecting...
            </div>
          )}
          
          <div>
            <label className="block text-gray-700 text-xs mb-1 font-medium">Enter code</label>
            <input
              type="text"
              value={code}
              onChange={handleCodeChange}
              placeholder="Enter your code"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black text-sm text-center tracking-widest"
              required
              maxLength={6}
            />
          </div>
          
          <button
            type="submit"
            className="w-full bg-black text-white rounded-lg py-2.5 font-semibold mt-2 hover:bg-gray-900 transition cursor-pointer text-sm"
            disabled={loading || code.length !== 6}
          >
            {loading ? 'Verifying...' : 'Verify'}
          </button>
        </form>
        
        <p className="text-center text-gray-500 text-xs mt-4">
          <a href="/signin" className="text-black font-semibold hover:underline">Back to Sign In</a>
        </p>
      </div>
    </div>
  );
} 