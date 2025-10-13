import React, { useState } from 'react';
import { CommercialReleaseStatus } from '../../../types/song';

interface SongMetadataFormProps {
  onSubmit: (metadata: {
    title: string;
    isrc?: string;
    commercial_release: CommercialReleaseStatus;
  }, clearISRC: () => void) => void;
  onCancel: () => void;
  isLoading?: boolean;
  auddTitle?: string;
  auddArtist?: string;
  auddIsrc?: string;
  isCommercialRelease?: boolean;
  error?: string;
  onClearError?: () => void;
}

// Amazing AudD Verification Loading Component
const AudDVerificationLoader: React.FC = () => {
  return (
  <div className="fixed inset-0 backdrop-blur-md flex items-center justify-center z-50">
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
  isLoading = false,
  auddTitle,
  auddArtist,
  auddIsrc,
  isCommercialRelease = false,
  error,
  onClearError
}) => {
  const [title, setTitle] = useState('');
  const [isrc, setIsrc] = useState('');
  const [commercialRelease, setCommercialRelease] = useState<CommercialReleaseStatus>(
    isCommercialRelease ? CommercialReleaseStatus.YES : CommercialReleaseStatus.NO
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isVerifying, setIsVerifying] = useState(false);
  const [isUnreleased, setIsUnreleased] = useState(!isCommercialRelease);
  
  // Check if AudD provided title or ISRC - if either is present, that field should be read-only
  const hasAuddTitle = !!auddTitle;
  const hasAuddIsrc = !!auddIsrc;

  // Update commercial release status when user toggles unreleased/released
  const handleUnreleasedToggle = (unreleased: boolean) => {
    setIsUnreleased(unreleased);
    setCommercialRelease(unreleased ? CommercialReleaseStatus.NO : CommercialReleaseStatus.YES);
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    // Validate title only if AudD didn't provide it
    if (!hasAuddTitle && !title.trim()) {
      newErrors.title = 'Title is required';
    }

    // Validate ISRC only if user provided one and AudD didn't
    if (!hasAuddIsrc && isrc.trim()) {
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
        // Use AudD data if available, otherwise use user input
        const finalTitle = hasAuddTitle ? auddTitle! : title.trim();
        const finalIsrc = hasAuddIsrc ? auddIsrc : isrc.trim();
        
        await onSubmit({
          title: finalTitle,
          isrc: finalIsrc || undefined,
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
    // Clear parent error
    if (onClearError) {
      onClearError();
    }
  };

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTitle(e.target.value);
    
    // Clear error when user starts typing
    if (errors.title) {
      setErrors(prev => ({ ...prev, title: '' }));
    }
    // Clear parent error
    if (onClearError) {
      onClearError();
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
        
        {/* Error Display */}
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Error</h3>
                <p className="mt-1 text-sm text-red-700">{error}</p>
              </div>
            </div>
          </div>
        )}
        
        {/* AudD Results */}
        {auddTitle && auddArtist ? (
          <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
            <div className="flex items-center mb-2">
              <svg className="w-5 h-5 text-green-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <h4 className="text-sm font-medium text-green-800">Song Recognized</h4>
            </div>
            <p className="text-sm text-green-700">
              <strong>Title:</strong> {auddTitle}<br/>
              <strong>Artist:</strong> {auddArtist}
              {auddIsrc && <><br/><strong>ISRC:</strong> {auddIsrc}</>}
            </p>
          </div>
        ) : (
          <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center mb-2">
              <svg className="w-5 h-5 text-yellow-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <h4 className="text-sm font-medium text-yellow-800">Song Not Recognized</h4>
            </div>
            <p className="text-sm text-yellow-700 mb-3">
              We couldn't find this song in our AudD database. Is this an unreleased work?
            </p>
            <div className="space-y-2">
              <p className="text-sm font-medium text-yellow-800">Commercial Release Status:</p>
              <div className="flex space-x-3">
                <button
                  type="button"
                  onClick={() => handleUnreleasedToggle(true)}
                  className={`px-3 py-1 text-xs rounded-full ${
                    isUnreleased 
                      ? 'bg-yellow-600 text-white' 
                      : 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'
                  }`}
                >
                  Yes, unreleased
                </button>
                <button
                  type="button"
                  onClick={() => handleUnreleasedToggle(false)}
                  className={`px-3 py-1 text-xs rounded-full ${
                    !isUnreleased 
                      ? 'bg-yellow-600 text-white' 
                      : 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'
                  }`}
                >
                  No, it's released
                </button>
              </div>
            </div>
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Title */}
          <div>
            <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">
              Song Title *
            </label>
            <input
              type="text"
              id="title"
              value={hasAuddTitle ? auddTitle : title}
              onChange={handleTitleChange}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.title ? 'border-red-500' : 'border-gray-300'
              } ${hasAuddTitle ? 'bg-gray-50 cursor-not-allowed' : ''}`}
              placeholder="Enter song title"
              disabled={isLoading || isVerifying || hasAuddTitle}
              readOnly={hasAuddTitle}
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
              value={hasAuddIsrc ? auddIsrc : isrc}
              onChange={handleISRCChange}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.isrc ? 'border-red-500' : 'border-gray-300'
              } ${hasAuddIsrc ? 'bg-gray-50 cursor-not-allowed' : ''}`}
              placeholder="CC-XXX-YY-NNNNN"
              maxLength={15}
              disabled={isLoading || isVerifying || hasAuddIsrc}
              readOnly={hasAuddIsrc}
            />
            {errors.isrc && (
              <p className="mt-1 text-sm text-red-600">{errors.isrc}</p>
            )}
            <p className="mt-1 text-xs text-gray-500">
              International Standard Recording Code (e.g., US-ABC-12-34567)
            </p>
          </div>


          {/* Buttons */}
          <div className="flex space-x-3 pt-4">
            <button
              type="button"
                              onClick={onCancel}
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