import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../../../assets/Round Logo.png';
import BasicFields from './BasicFields';
import ArtistFields from './ArtistFields';
import { signupUser, getGoogleAuthUrl, googleAuthCallback } from '../../../api/api';

const collectionSocieties = [
  { value: 'ASCAP', label: 'ASCAP' },
  { value: 'APRA', label: 'APRA' },
  { value: 'TONO', label: 'TONO' },
  { value: 'PRS', label: 'PRS' },
  { value: 'SACEM', label: 'SACEM' },
  { value: 'GEMA', label: 'GEMA' },
  { value: 'BMI', label: 'BMI' },
  { value: 'SESAC', label: 'SESAC' },
  { value: 'NA', label: 'N/A' },
  { value: 'BUMA', label: 'BUMA' },
  { value: 'SABAM', label: 'SABAM' },
  { value: 'KODA', label: 'KODA' },
  { value: 'TEOSTO', label: 'TEOSTO' },
  { value: 'STIM', label: 'STIM' },
  { value: 'AKM', label: 'AKM' },
  { value: 'ZAIK', label: 'ZAIK' }
];

export default function Signup() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isArtist, setIsArtist] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    dob: '',
    address: '',
    ipiNumber: '',
    collectionSociety: '',
    artistBandName: '',
    email: '',
    phone_number: '',
    password: '',
    confirmPassword: ''
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const passwordInputRef = useRef<HTMLInputElement>(null);
  const confirmPasswordInputRef = useRef<HTMLInputElement>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleGoogleAuth = async () => {
    try {
      setErrors([]);
      setLoading(true);
      
      // Get Google OAuth URL from backend
      const { ok, data } = await getGoogleAuthUrl();
      if (!ok) {
        setErrors(['Failed to get Google authentication URL']);
        return;
      }
      
      // Redirect to Google OAuth
      window.location.href = data.auth_url;
    } catch (err) {
      setErrors(['Failed to start Google authentication']);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setSuccess(false);
    setLoading(true);
    
    // Validate passwords match
    if (formData.password !== formData.confirmPassword) {
      setErrors(['Passwords do not match']);
      setLoading(false);
      return;
    }

    // Validate password strength on frontend
    const passwordErrors = [];
    if (formData.password.length < 8) {
      passwordErrors.push('Password must be at least 8 characters long');
    }
    if (!/[A-Z]/.test(formData.password)) {
      passwordErrors.push('Password must contain at least one uppercase letter');
    }
    if (!/[a-z]/.test(formData.password)) {
      passwordErrors.push('Password must contain at least one lowercase letter');
    }
    if (!/\d/.test(formData.password)) {
      passwordErrors.push('Password must contain at least one number');
    }
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(formData.password)) {
      passwordErrors.push('Password must contain at least one special character (!@#$%^&*(),.?":{}|<>)');
    }
    
    if (passwordErrors.length > 0) {
      setErrors(passwordErrors);
      setLoading(false);
      return;
    }

    // Validate required fields
    const requiredFields = [
      'username',
      'email',
      'password',
      'confirmPassword',
      'dob',
      'address',
      'phone_number'
    ];
    if (isArtist) {
      requiredFields.push('ipiNumber', 'collectionSociety', 'artistBandName');
    }
    const missingFields = requiredFields.filter(field => !formData[field as keyof typeof formData]);
    if (missingFields.length > 0) {
      setErrors([`Please fill in all required fields: ${missingFields.join(', ')}`]);
      setLoading(false);
      return;
    }

    // Prepare payload for backend
    const payload = {
      username: formData.username,
      email: formData.email,
      password: formData.password,
      dob: formData.dob,
      address: formData.address,
      phone_number: formData.phone_number,
      ipi_number: isArtist ? formData.ipiNumber : undefined,
      collection_society: isArtist ? formData.collectionSociety : undefined,
      artist_band_name: isArtist ? formData.artistBandName : undefined
    };

    try {
      const { ok, data } = await signupUser(payload);
      if (!ok) {
        if (data?.detail?.errors) {
          setErrors(data.detail.errors);
        } else if (data?.detail) {
          // Handle Pydantic validation errors
          if (Array.isArray(data.detail)) {
            const errorMessages = data.detail.map((error: any) => 
              `${error.loc?.join('.') || 'Field'}: ${error.msg}`
            );
            setErrors(errorMessages);
          } else if (typeof data.detail === 'string') {
            setErrors([data.detail]);
          } else {
            setErrors(['Unknown error occurred']);
          }
        } else {
          setErrors(['Unknown error occurred']);
        }
      } else {
        setSuccess(true);
        setFormData({
          username: '',
          dob: '',
          address: '',
          ipiNumber: '',
          collectionSociety: '',
          artistBandName: '',
          email: '',
          phone_number: '',
          password: '',
          confirmPassword: ''
        });
        setTimeout(() => {
          navigate('/signin');
        }, 1500);
      }
    } catch (err) {
      console.error('Signup error:', err);
      setErrors(['Network error. Please check if the backend server is running.']);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center bg-white px-4 py-6">
      {/* Logo */}
      <img
        src={logo}
        alt="round Logo"
        className="w-16 h-16 mx-auto mt-6 mb-3"
      />
      <h2 className="text-center text-gray-500 text-sm font-normal mb-4 max-w-xs">
        Welcome to Feedback
      </h2>
      
      <div className="w-full max-w-sm bg-white rounded-xl shadow-sm p-4 mb-6">
        <h3 className="text-lg font-bold mb-3 text-left">Sign Up</h3>
        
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
        
        {/* Artist Toggle */}
        <div className="flex items-center mb-3">
          <input
            id="artist-toggle"
            type="checkbox"
            checked={isArtist}
            onChange={() => setIsArtist(v => !v)}
            className="mr-2"
          />
          <label htmlFor="artist-toggle" className="text-gray-700 text-xs font-medium select-none">I am an artist</label>
        </div>
        
        <form className="space-y-3" onSubmit={handleSubmit}>
          {errors.length > 0 && (
            <div className="mb-2 text-red-600 text-xs">
              {errors.map((err, idx) => (
                <div key={idx}>{err}</div>
              ))}
            </div>
          )}
          {success && (
            <div className="mb-2 text-green-600 text-xs">Account created successfully! Redirecting to sign in...</div>
          )}
          {/* Basic Fields Component - always show username, email, dob, address, phone_number */}
          <BasicFields
            formData={formData}
            handleInputChange={handleInputChange}
          />

          {/* Artist Fields Component - only show if isArtist is true, only extra fields */}
          {isArtist && (
            <ArtistFields
              formData={formData}
              handleInputChange={handleInputChange}
              collectionSocieties={collectionSocieties}
            />
          )}

          {/* Password and Confirm Password fields always at the bottom */}
          <div>
            <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder="Enter your password"
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent pr-10"
                required
                ref={passwordInputRef}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-black hover:text-black transition-colors"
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
            
            {/* Password Requirements */}
            {formData.password && (
              <div className="mt-2 p-2 bg-gray-50 rounded text-xs">
                <div className="space-y-1">
                  <div className={formData.password.length >= 8 ? 'text-green-600' : 'text-red-500'}>
                    {formData.password.length >= 8 ? '✓' : '✗'} At least 8 characters
                  </div>
                  <div className={/[A-Z]/.test(formData.password) ? 'text-green-600' : 'text-red-500'}>
                    {/[A-Z]/.test(formData.password) ? '✓' : '✗'} One uppercase letter
                  </div>
                  <div className={/[a-z]/.test(formData.password) ? 'text-green-600' : 'text-red-500'}>
                    {/[a-z]/.test(formData.password) ? '✓' : '✗'} One lowercase letter
                  </div>
                  <div className={/\d/.test(formData.password) ? 'text-green-600' : 'text-red-500'}>
                    {/\d/.test(formData.password) ? '✓' : '✗'} One number
                  </div>
                  <div className={/[!@#$%^&*(),.?":{}|<>]/.test(formData.password) ? 'text-green-600' : 'text-red-500'}>
                    {/[!@#$%^&*(),.?":{}|<>]/.test(formData.password) ? '✓' : '✗'} One special character
                  </div>
                </div>
              </div>
            )}
          </div>
          <div>
            <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
              Confirm Password
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleInputChange}
                placeholder="Confirm your password"
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent pr-10"
                required
                ref={confirmPasswordInputRef}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-black hover:text-black transition-colors"
                onClick={() => {
                  const input = confirmPasswordInputRef.current;
                  if (input) {
                    const pos = input.selectionStart || 0;
                    setShowConfirmPassword((v) => !v);
                    setTimeout(() => {
                      input.setSelectionRange(pos, pos);
                    }, 0);
                  } else {
                    setShowConfirmPassword((v) => !v);
                  }
                }}
                onMouseDown={e => e.preventDefault()}
                tabIndex={-1}
              >
                {showConfirmPassword ? (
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
            
            {/* Password Match Indicator */}
            {formData.confirmPassword && (
              <div className="mt-2 p-2 bg-gray-50 rounded text-xs">
                <div className={formData.password === formData.confirmPassword ? 'text-green-600' : 'text-red-500'}>
                  {formData.password === formData.confirmPassword ? '✓' : '✗'} Passwords match
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full bg-black text-white rounded-lg py-2.5 font-semibold mt-2 hover:bg-gray-900 transition-colors text-sm"
            disabled={loading}
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>
        
        <p className="text-center text-gray-500 text-xs mt-3">
          Already have an account?{' '}
          <a href="/signin" className="text-black font-semibold hover:underline">Sign in</a>
        </p>
      </div>
    </div>
  );
} 