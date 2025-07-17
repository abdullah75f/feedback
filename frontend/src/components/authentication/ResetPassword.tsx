import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../../assets/Round Logo.png';
import { requestPasswordReset } from '../../api/api';

export default function ResetPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setSuccess(false);
    setLoading(true);

    try {
      const { ok, data } = await requestPasswordReset(email);
      
      if (!ok) {
        if (data?.detail) {
          setErrors([typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)]);
        } else {
          setErrors(['Failed to send verification code. Please try again.']);
        }
      } else {
        setSuccess(true);
        // Navigate to verification code page after a short delay
        setTimeout(() => {
          navigate('/verify-code', { state: { email } });
        }, 1500);
      }
    } catch (err) {
      setErrors(['Network error. Please try again.']);
    } finally {
      setLoading(false);
    }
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
          Enter your email address and we'll send you a verification code to reset your password.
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
              Verification code sent! Redirecting...
            </div>
          )}
          
          <div>
            <label className="block text-gray-700 text-xs mb-1 font-medium">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black text-sm"
              required
            />
          </div>
          
          <button
            type="submit"
            className="w-full bg-black text-white rounded-lg py-2.5 font-semibold mt-2 hover:bg-gray-900 transition cursor-pointer text-sm"
            disabled={loading}
          >
            {loading ? 'Sending...' : 'Send Verification Code'}
          </button>
        </form>
        
        <p className="text-center text-gray-500 text-xs mt-4">
          <a href="/signin" className="text-black font-semibold hover:underline">Back to Sign In</a>
        </p>
      </div>
    </div>
  );
} 