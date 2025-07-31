import React, { useState } from 'react';
import { CommercialReleaseStatus } from '../../../types/song';

interface SongMetadataFormProps {
  onSubmit: (metadata: {
    title: string;
    isrc?: string;
    commercial_release: CommercialReleaseStatus;
  }, clearISRC: () => void) => void;
  onCancel: () => void;
  initialTitle?: string;
  isLoading?: boolean;
}

// Amazing AudD Verification Loading Component
const AudDVerificationLoader: React.FC = () => {
  return (
    <div className="fixed inset-0 bg-transparent flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md mx-4 text-center">
        {/* Animated Music Note Icon */}
        <div className="mb-6">
          <div className="relative w-20 h-20 mx-auto">
            {/* Rotating music note */}
            <div className="absolute inset-0 animate-spin">
              <svg className="w-full h-full text-blue-500" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
              </svg>
            </div>
            {/* Pulsing circle behind */}
            <div className="absolute inset-0 bg-blue-100 rounded-full animate-ping opacity-75"></div>
          </div>
        </div>

        {/* Title */}
        <h3 className="text-xl font-bold text-gray-900 mb-2">
          Verifying Your Song
        </h3>
        
        {/* Subtitle */}
        <p className="text-gray-600 mb-6">
          We're analyzing your audio with our music recognition system...
        </p>

        {/* Progress Steps */}
        <div className="space-y-3 mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            </div>
            <span className="text-sm text-gray-700">Audio file processed</span>
          </div>
          
          <div className="flex items-center space-x-3">
            <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center animate-pulse">
              <div className="w-2 h-2 bg-white rounded-full"></div>
            </div>
            <span className="text-sm text-gray-700">Analyzing with AudD API</span>
          </div>
          
          <div className="flex items-center space-x-3">
            <div className="w-6 h-6 bg-gray-300 rounded-full flex items-center justify-center">
              <div className="w-2 h-2 bg-white rounded-full"></div>
            </div>
            <span className="text-sm text-gray-500">Completing</span>
          </div>
        </div>

        {/* Loading Bar */}
        <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
          <div className="bg-gradient-to-r from-blue-500 to-purple-600 h-2 rounded-full animate-pulse" style={{ width: '75%' }}></div>
        </div>

        {/* Fun fact */}
        <div className="bg-blue-50 rounded-lg p-3">
          <p className="text-xs text-blue-700">
            💡 Did you know? Our system can recognize songs from just a few seconds of audio!
          </p>
        </div>
      </div>
    </div>
  );
};

export const SongMetadataForm: React.FC<SongMetadataFormProps> = ({
  onSubmit,
  onCancel,
  initialTitle = '',
  isLoading = false
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [isrc, setIsrc] = useState('');
  const [commercialRelease, setCommercialRelease] = useState<CommercialReleaseStatus>(
    CommercialReleaseStatus.NO
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isVerifying, setIsVerifying] = useState(false);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!title.trim()) {
      newErrors.title = 'Title is required';
    }

    if (isrc.trim()) {
      // Remove hyphens and spaces for validation
      const cleaned = isrc.replace(/[- ]/g, '').toUpperCase();
      // Basic ISRC validation: 2 letters + 3 alphanumeric + 2 digits + 5 alphanumeric
      const isrcPattern = /^[A-Z]{2}[A-Z0-9]{3}[0-9]{2}[A-Z0-9]{5}$/;
      if (!isrcPattern.test(cleaned)) {
        newErrors.isrc = 'Invalid ISRC format. Expected: CC-XXX-YY-NNNNN';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (validateForm()) {
      // Show verification loader if commercial release is YES
      if (commercialRelease === CommercialReleaseStatus.YES) {
        setIsVerifying(true);
      }
      
      try {
        await onSubmit({
          title: title.trim(),
          isrc: isrc.trim() || undefined,
          commercial_release: commercialRelease
        }, () => setIsrc(''));
      } finally {
        setIsVerifying(false);
      }
    }
  };

  const formatISRC = (value: string) => {
    // Remove all non-alphanumeric characters
    const cleaned = value.replace(/[^A-Za-z0-9]/g, '');
    
    // Format as CC-XXX-YY-NNNNN
    if (cleaned.length <= 2) return cleaned.toUpperCase();
    if (cleaned.length <= 5) return `${cleaned.slice(0, 2).toUpperCase()}-${cleaned.slice(2).toUpperCase()}`;
    if (cleaned.length <= 7) return `${cleaned.slice(0, 2).toUpperCase()}-${cleaned.slice(2, 5).toUpperCase()}-${cleaned.slice(5)}`;
    return `${cleaned.slice(0, 2).toUpperCase()}-${cleaned.slice(2, 5).toUpperCase()}-${cleaned.slice(5, 7)}-${cleaned.slice(7, 12).toUpperCase()}`;
  };

  const handleISRCChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatISRC(e.target.value);
    setIsrc(formatted);
    
    // Clear error when user starts typing
    if (errors.isrc) {
      setErrors(prev => ({ ...prev, isrc: '' }));
    }
  };

  return (
    <>
      {/* Show AudD verification loader when verifying */}
      {isVerifying && <AudDVerificationLoader />}
      
      <div className="bg-white rounded-lg shadow-lg p-6 max-w-md mx-auto">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Song Metadata
        </h3>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Title */}
          <div>
            <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">
              Song Title *
            </label>
            <input
              type="text"
              id="title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) {
                  setErrors(prev => ({ ...prev, title: '' }));
                }
              }}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.title ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder="Enter song title"
              disabled={isLoading || isVerifying}
            />
            {errors.title && (
              <p className="mt-1 text-sm text-red-600">{errors.title}</p>
            )}
          </div>

          {/* ISRC */}
          <div>
            <label htmlFor="isrc" className="block text-sm font-medium text-gray-700 mb-1">
              ISRC (Optional)
            </label>
            <input
              type="text"
              id="isrc"
              value={isrc}
              onChange={handleISRCChange}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.isrc ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder="CC-XXX-YY-NNNNN"
              maxLength={15}
              disabled={isLoading || isVerifying}
            />
            {errors.isrc && (
              <p className="mt-1 text-sm text-red-600">{errors.isrc}</p>
            )}
            <p className="mt-1 text-xs text-gray-500">
              International Standard Recording Code (e.g., US-ABC-12-34567)
            </p>
          </div>

          {/* Commercial Release */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Commercial Release Status
            </label>
            <div className="space-y-2">
              <label className="flex items-center">
                <input
                  type="radio"
                  value={CommercialReleaseStatus.NO}
                  checked={commercialRelease === CommercialReleaseStatus.NO}
                  onChange={(e) => setCommercialRelease(e.target.value as CommercialReleaseStatus)}
                  className="mr-2 text-blue-600 focus:ring-blue-500"
                  disabled={isLoading || isVerifying}
                />
                <span className="text-sm text-gray-700">No - Original composition</span>
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  value={CommercialReleaseStatus.YES}
                  checked={commercialRelease === CommercialReleaseStatus.YES}
                  onChange={(e) => setCommercialRelease(e.target.value as CommercialReleaseStatus)}
                  className="mr-2 text-blue-600 focus:ring-blue-500"
                  disabled={isLoading || isVerifying}
                />
                <span className="text-sm text-gray-700">Yes - Commercial release</span>
              </label>
            </div>
            <p className="mt-1 text-xs text-gray-500">
              {commercialRelease === CommercialReleaseStatus.YES 
                ? "We'll automatically fetch metadata from our database to verify your song."
                : "You'll need to manually enter the song details."
              }
            </p>
          </div>

          {/* Buttons */}
          <div className="flex space-x-3 pt-4">
            <button
              type="button"
              onClick={() => { console.log('Cancel button clicked'); onCancel(); }}
              className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-500 disabled:opacity-50"
              disabled={isLoading || isVerifying}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
              disabled={isLoading || isVerifying}
            >
              {isVerifying ? 'Verifying...' : isLoading ? 'Processing...' : 'Save Metadata'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}; 