import { useState, useRef } from 'react';
import logo from '../../assets/Round Logo.png';

export default function SignIn() {
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setLoading(true);
    // TODO: Add backend logic
    setTimeout(() => {
      setLoading(false);
      setErrors(['This is a demo. Backend not connected.']);
    }, 1000);
  };

  return (
    <div className="min-h-screen flex flex-col items-center bg-white px-2 py-4">
      {/* Logo and Title */}
      <img src={logo} alt="Feedback Logo" className="w-24 h-24 mx-auto mt-8 mb-4" />
      <h2 className="text-center text-gray-400 text-base font-normal mb-6">
        Welcome back!
      </h2>
      {/* Form Card */}
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-6 mb-8 border border-gray-100">
        <h3 className="text-2xl font-bold text-black text-left mb-6 font-inter">
          Sign In
        </h3>
        <form className="space-y-4" onSubmit={handleSubmit}>
          {errors.length > 0 && (
            <div className="mb-2 text-red-600 text-sm">
              {errors.map((err, idx) => (
                <div key={idx}>{err}</div>
              ))}
            </div>
          )}
          <div>
            <label className="block text-gray-700 text-sm mb-1 font-medium">Email Address *</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              placeholder="your@email.com"
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-black text-base"
              required
            />
          </div>
          <div>
            <label className="block text-gray-700 text-sm mb-1 font-medium">Password *</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder="Enter your password"
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-black pr-10 text-base"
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
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12.5 10C12.5 10.663 12.2366 11.2989 11.7678 11.7678C11.2989 12.2366 10.663 12.5 10 12.5C9.33696 12.5 8.70107 12.2366 8.23223 11.7678C7.76339 11.2989 7.5 10.663 7.5 10C7.5 9.33696 7.76339 8.70107 8.23223 8.23223C8.70107 7.76339 9.33696 7.5 10 7.5C10.663 7.5 11.2989 7.76339 11.7678 8.23223C12.2366 8.70107 12.5 9.33696 12.5 10Z" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M2.04785 9.99981C3.10952 6.619 6.26868 4.1665 9.99952 4.1665C13.7312 4.1665 16.8895 6.619 17.9512 9.99981C16.8895 13.3807 13.7312 15.8332 9.99952 15.8332C6.26868 15.8332 3.10952 13.3807 2.04785 9.99981Z" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12.5 10C12.5 10.663 12.2366 11.2989 11.7678 11.7678C11.2989 12.2366 10.663 12.5 10 12.5C9.33696 12.5 8.70107 12.2366 8.23223 11.7678C7.76339 11.2989 7.5 10.663 7.5 10C7.5 9.33696 7.76339 8.70107 8.23223 8.23223C8.70107 7.76339 9.33696 7.5 10 7.5C10.663 7.5 11.2989 7.76339 11.7678 8.23223C12.2366 8.70107 12.5 9.33696 12.5 10Z" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M2.04785 9.99981C3.10952 6.619 6.26868 4.1665 9.99952 4.1665C13.7312 4.1665 16.8895 6.619 17.9512 9.99981C16.8895 13.3807 13.7312 15.8332 9.99952 15.8332C6.26868 15.8332 3.10952 13.3807 2.04785 9.99981Z" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <line x1="4" y1="16" x2="16" y2="4" stroke="black" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                )}
              </button>
            </div>
          </div>
          <button
            type="submit"
            className="w-full bg-black text-white rounded-lg py-3 font-semibold mt-2 hover:bg-gray-900 transition cursor-pointer text-base"
            disabled={loading}
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>
        <p className="text-center text-gray-500 text-sm mt-6">
          Don&apos;t have an account?{' '}
          <a href="/create-account" className="text-black font-semibold hover:underline">Create Account</a>
        </p>
      </div>
    </div>
  );
} 