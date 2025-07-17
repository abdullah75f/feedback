import React, { useState } from 'react';

interface ArtistFieldsProps {
  formData: any;
  handleInputChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  collectionSocieties: Array<{ value: string; label: string }>;
}

const ArtistFields: React.FC<ArtistFieldsProps> = ({ 
  formData, 
  handleInputChange, 
  collectionSocieties 
}) => {
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const handleFocus = (fieldName: string) => {
    setFocusedField(fieldName);
  };

  const handleBlur = () => {
    setFocusedField(null);
  };

  return (
    <>
      <div>
        <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">IPI Number</label>
        <input
          type="text"
          name="ipiNumber"
          value={formData.ipiNumber}
          onChange={handleInputChange}
          onFocus={() => handleFocus('ipiNumber')}
          onBlur={handleBlur}
          placeholder="11-digit IPI number"
          maxLength={11}
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          required
        />
        {(focusedField === 'ipiNumber' || formData.ipiNumber) && (
          <div className="mt-1 text-xs text-gray-500">
            • 11-digit number (e.g., 12345678901)
          </div>
        )}
      </div>
      <div>
        <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">Collection Society</label>
        <select
          name="collectionSociety"
          value={formData.collectionSociety}
          onChange={handleInputChange}
          onFocus={() => handleFocus('collectionSociety')}
          onBlur={handleBlur}
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black bg-gray-100"
          required
        >
          <option value="">Select a society</option>
          {collectionSocieties.map(society => (
            <option key={society.value} value={society.value}>{society.label}</option>
          ))}
        </select>
        {(focusedField === 'collectionSociety' || formData.collectionSociety) && (
          <div className="mt-1 text-xs text-gray-500">
            • Select your music collection society
          </div>
        )}
      </div>
      <div>
        <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">Artist/Band Name</label>
        <input
          type="text"
          name="artistBandName"
          value={formData.artistBandName}
          onChange={handleInputChange}
          onFocus={() => handleFocus('artistBandName')}
          onBlur={handleBlur}
          placeholder="Your stage name or band name"
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          required
        />
        {(focusedField === 'artistBandName' || formData.artistBandName) && (
          <div className="mt-1 text-xs text-gray-500">
            • Up to 100 characters
          </div>
        )}
      </div>
    </>
  );
};

export default ArtistFields; 