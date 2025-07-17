import React, { useState } from 'react';

interface BasicFieldsProps {
  formData: any;
  handleInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const BasicFields: React.FC<BasicFieldsProps> = ({ 
  formData, 
  handleInputChange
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
        <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
          Username
        </label>
        <input
          type="text"
          name="username"
          value={formData.username}
          onChange={handleInputChange}
          onFocus={() => handleFocus('username')}
          onBlur={handleBlur}
          placeholder="Enter your username"
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          required
        />
        {(focusedField === 'username' || formData.username) && (
          <div className="mt-1 text-xs text-gray-500">
            • 3-50 characters long
          </div>
        )}
      </div>
      
      <div>
        <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
          Email
        </label>
        <input
          type="email"
          name="email"
          value={formData.email}
          onChange={handleInputChange}
          onFocus={() => handleFocus('email')}
          onBlur={handleBlur}
          placeholder="Enter your email"
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          required
        />
        {(focusedField === 'email' || formData.email) && (
          <div className="mt-1 text-xs text-gray-500">
            • Must be a valid email address
          </div>
        )}
      </div>
      
      <div>
        <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
          Date of Birth
        </label>
        <input
          type="date"
          name="dob"
          value={formData.dob}
          onChange={handleInputChange}
          onFocus={() => handleFocus('dob')}
          onBlur={handleBlur}
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          required
        />
        {(focusedField === 'dob' || formData.dob) && (
          <div className="mt-1 text-xs text-gray-500">
            • Required format: YYYY-MM-DD
          </div>
        )}
      </div>
      
      <div>
        <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
          Address
        </label>
        <input
          type="text"
          name="address"
          value={formData.address}
          onChange={handleInputChange}
          onFocus={() => handleFocus('address')}
          onBlur={handleBlur}
          placeholder="Enter your full address"
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          required
        />
        {(focusedField === 'address' || formData.address) && (
          <div className="mt-1 text-xs text-gray-500">
            • 1-255 characters long
          </div>
        )}
      </div>
      
      <div>
        <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
          Phone Number
        </label>
        <input
          type="tel"
          name="phone_number"
          value={formData.phone_number}
          onChange={handleInputChange}
          onFocus={() => handleFocus('phone_number')}
          onBlur={handleBlur}
          placeholder="+1 (555) 123-4567"
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          required
        />
        {(focusedField === 'phone_number' || formData.phone_number) && (
          <div className="mt-1 text-xs text-gray-500">
            • Up to 20 characters
          </div>
        )}
      </div>
    </>
  );
};

export default BasicFields; 