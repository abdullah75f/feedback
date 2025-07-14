import React from 'react';

interface BasicFieldsProps {
  formData: any;
  handleInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  showPassword: boolean;
  setShowPassword: React.Dispatch<React.SetStateAction<boolean>>;
  passwordInputRef: React.RefObject<HTMLInputElement | null>;
}

const BasicFields: React.FC<BasicFieldsProps> = ({ formData, handleInputChange, showPassword, setShowPassword, passwordInputRef }) => (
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
    </div>
  </>
);

export default BasicFields; 