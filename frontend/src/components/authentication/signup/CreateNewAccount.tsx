import { useState, useRef } from 'react';
import logo from '../../../assets/Round Logo.png';
import BasicFields from './BasicFields';
import ArtistFields from './ArtistFields';

const collectionSocieties = [
  'ASCAP', 'APRA', 'TONO', 'PRS', 'SACEM', 'GEMA',
  'BMI', 'SESAC', 'N/A', 'BUMA', 'SABAM', 'KODA',
  'TEOSTO', 'STIM', 'AKM', 'ZAIK'
];

export default function CreateNewAccount() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isArtist, setIsArtist] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    dateOfBirth: '',
    address: '',
    ipiNumber: '',
    collectionSociety: '',
    artistBandName: '',
    email: '',
    phoneNumber: '',
    password: '',
    confirmPassword: ''
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const passwordInputRef = useRef<HTMLInputElement>(null);
  const confirmPasswordInputRef = useRef<HTMLInputElement>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setSuccess(false);
    setLoading(true);
    if (formData.password !== formData.confirmPassword) {
      setErrors(['Passwords do not match']);
      setLoading(false);
      return;
    }
    // Prepare payload for backend
    const payload = isArtist ? {
      username: formData.username,
      dob: formData.dateOfBirth,
      address: formData.address,
      ipi_number: formData.ipiNumber,
      collection_society: formData.collectionSociety,
      artist_band_name: formData.artistBandName,
      email: formData.email,
      phone_number: formData.phoneNumber,
      password: formData.password
    } : {
      username: formData.username,
      email: formData.email,
      password: formData.password
    };
    try {
      const response = await fetch('http://localhost:8000/api/v1/users/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        if (data?.detail?.errors) {
          setErrors(data.detail.errors);
        } else if (data?.detail) {
          setErrors([data.detail]);
        } else {
          setErrors(['Unknown error occurred']);
        }
      } else {
        setSuccess(true);
        setFormData({
          username: '',
          dateOfBirth: '',
          address: '',
          ipiNumber: '',
          collectionSociety: '',
          artistBandName: '',
          email: '',
          phoneNumber: '',
          password: '',
          confirmPassword: ''
        });
      }
    } catch (err) {
      setErrors(['Network error. Please try again.']);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center bg-white px-4 sm:px-6 lg:px-8 py-8">
      {/* Logo */}
      <img
        src={logo}
        alt="round Logo"
        className="w-20 h-20 sm:w-24 sm:h-24 lg:w-28 lg:h-28 mx-auto mb-4 sm:mb-6"
      />
      <h2 className="text-center text-gray-500 text-base sm:text-lg lg:text-xl font-normal mb-6 sm:mb-8 max-w-xs sm:max-w-sm">
        Welcome to Feedback
      </h2>
      <div className="w-full max-w-sm sm:max-w-md lg:max-w-lg bg-white rounded-xl sm:rounded-2xl shadow-sm p-4 sm:p-6 lg:p-8">
        <h3 className="text-xl sm:text-2xl lg:text-3xl font-bold mb-4 sm:mb-6 text-left">Sign Up</h3>
        {/* Google Button */}
        <button className="w-full flex items-center justify-center gap-2 border border-gray-300 rounded-lg py-3 sm:py-3.5 mb-4 font-medium hover:bg-gray-50 transition-colors text-sm sm:text-base">
          <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="Google" className="w-4 h-4 sm:w-5 sm:h-5" />
          Continue with Google
        </button>
        {/* Divider */}
        <div className="flex items-center my-4 sm:my-6">
          <div className="flex-1 h-px bg-gray-200" />
          <span className="mx-3 sm:mx-4 text-gray-400 text-xs sm:text-sm">or</span>
          <div className="flex-1 h-px bg-gray-200" />
        </div>
        {/* Artist Toggle (move back inside the card) */}
        <div className="flex items-center mb-4">
          <input
            id="artist-toggle"
            type="checkbox"
            checked={isArtist}
            onChange={() => setIsArtist(v => !v)}
            className="mr-2"
          />
          <label htmlFor="artist-toggle" className="text-gray-700 text-sm font-medium select-none">I am an artist</label>
        </div>
        <form className="space-y-3 sm:space-y-4" onSubmit={handleSubmit}>
          {errors.length > 0 && (
            <div className="mb-2 text-red-600 text-sm">
              {errors.map((err, idx) => (
                <div key={idx}>{err}</div>
              ))}
            </div>
          )}
          {success && (
            <div className="mb-2 text-green-600 text-sm">Account created successfully!</div>
          )}
          
          {/* Basic Fields Component */}
          <BasicFields
            formData={formData}
            handleInputChange={handleInputChange}
            showPassword={showPassword}
            setShowPassword={setShowPassword}
            passwordInputRef={passwordInputRef}
          />

          {/* Artist Fields Component - only show if isArtist is true */}
          {isArtist && (
            <ArtistFields
              formData={formData}
              handleInputChange={handleInputChange}
              showConfirmPassword={showConfirmPassword}
              setShowConfirmPassword={setShowConfirmPassword}
              confirmPasswordInputRef={confirmPasswordInputRef}
              collectionSocieties={collectionSocieties}
            />
          )}

          <button
            type="submit"
            className="w-full bg-black text-white rounded-lg py-3 sm:py-3.5 font-semibold mt-2 sm:mt-4 hover:bg-gray-900 transition-colors text-sm sm:text-base"
            disabled={loading}
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>
        <p className="text-center text-gray-500 text-xs sm:text-sm mt-4 sm:mt-6">
          Already have an account?{' '}
          <a href="/signin" className="text-black font-semibold hover:underline">Sign in</a>
        </p>
      </div>
    </div>
  );
} 