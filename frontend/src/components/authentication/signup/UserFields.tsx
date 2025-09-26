import React from 'react';

interface UserFieldsProps {
  formData: any;
  handleInputChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  collectionSocieties: Array<{ value: string; label: string }>;
}

const userTypes = [
  { value: 'Songwriter', label: 'Songwriter' },
  { value: 'Manager', label: 'Manager' },
  { value: 'Publisher', label: 'Publisher' },
  { value: 'Other', label: 'Other' }
];

const UserFields: React.FC<UserFieldsProps> = ({ 
  formData, 
  handleInputChange,
  collectionSocieties 
}) => {

  return (
    <>
      {/* User Type */}
      <div>
        <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
          User Type
        </label>
        <select
          name="userType"
          value={formData.userType}
          onChange={handleInputChange}
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black bg-gray-100"
          required
        >
          <option value="">Select your role</option>
          {userTypes.map(type => (
            <option key={type.value} value={type.value}>{type.label}</option>
          ))}
        </select>
      </div>

      {/* Full Name */}
      <div>
        <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
          Full Name
        </label>
        <input
          type="text"
          name="fullName"
          value={formData.fullName}
          onChange={handleInputChange}
          placeholder="Enter your full name"
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          required
        />
      </div>
      
      {/* Email */}
      <div>
        <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
          Email
        </label>
        <input
          type="email"
          name="email"
          value={formData.email}
          onChange={handleInputChange}
          placeholder="Enter your email"
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          required
        />
      </div>
      
      {/* Date of Birth */}
      <div>
        <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
          Date of Birth
        </label>
        <input
          type="date"
          name="dob"
          value={formData.dob}
          onChange={handleInputChange}
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          required
        />
      </div>
      
      {/* Address */}
      <div>
        <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
          Address
        </label>
        <input
          type="text"
          name="address"
          value={formData.address}
          onChange={handleInputChange}
          placeholder="Enter your full address"
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          required
        />
      </div>
      

      {/* IPI Number */}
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

      {/* Collection Society */}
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

      {/* Artist/Band Name */}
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
};

export default UserFields;
