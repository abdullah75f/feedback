import React from 'react';

interface ArtistFieldsProps {
  formData: any;
  handleInputChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  collectionSocieties: { value: string; label: string; }[];
}

const ArtistFields: React.FC<ArtistFieldsProps> = ({ 
  formData, 
  handleInputChange, 
  collectionSocieties 
}) => (
  <>
    <div>
      <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">IPI Number</label>
      <input
        type="text"
        name="ipiNumber"
        value={formData.ipiNumber}
        onChange={handleInputChange}
        placeholder="11-digit IPI number"
        maxLength={11}
        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
        required
      />
    </div>
    <div>
      <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">Collection Society</label>
      <select
        name="collectionSociety"
        value={formData.collectionSociety}
        onChange={handleInputChange}
        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black bg-gray-100"
        required
      >
        <option value="">Select a society</option>
        {collectionSocieties.map(society => (
          <option key={society.value} value={society.value}>{society.label}</option>
        ))}
      </select>
    </div>
    <div>
      <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">Artist/Band Name</label>
      <input
        type="text"
        name="artistBandName"
        value={formData.artistBandName}
        onChange={handleInputChange}
        placeholder="Your stage name or band name"
        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
        required
      />
    </div>
  </>
);

export default ArtistFields; 