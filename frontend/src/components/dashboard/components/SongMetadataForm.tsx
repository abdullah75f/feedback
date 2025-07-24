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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (validateForm()) {
      onSubmit({
        title: title.trim(),
        isrc: isrc.trim() || undefined,
        commercial_release: commercialRelease
      }, () => setIsrc(''));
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
            disabled={isLoading}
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
            disabled={isLoading}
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
                disabled={isLoading}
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
                disabled={isLoading}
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
            disabled={isLoading}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
            disabled={isLoading}
          >
            {isLoading ? 'Processing...' : 'Save Metadata'}
          </button>
        </div>
      </form>
    </div>
  );
}; 