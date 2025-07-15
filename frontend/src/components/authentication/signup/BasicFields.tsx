import React from 'react';

interface BasicFieldsProps {
  formData: any;
  handleInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const BasicFields: React.FC<BasicFieldsProps> = ({ 
  formData, 
  handleInputChange
}) => (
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
        placeholder="Enter your username"
        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
        required
      />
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
        placeholder="Enter your email"
        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
        required
      />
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
        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
        required
      />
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
        placeholder="Enter your full address"
        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
        required
      />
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
        placeholder="+1 (555) 123-4567"
        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
        required
      />
    </div>
  </>
);

export default BasicFields; 