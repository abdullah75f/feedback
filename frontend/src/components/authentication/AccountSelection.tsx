import React, { useState } from 'react';
import { loginWithSpecificAccount } from '../../api/api';

interface AccountInfo {
  user_id: string;
  full_name: string;
  user_type: string;
  artist_band_name?: string;
}

interface AccountSelectionProps {
  accounts: AccountInfo[];
  email: string;
  password: string;
  onAccountSelected: (token: any) => void;
  onBack: () => void;
}

const AccountSelection: React.FC<AccountSelectionProps> = ({
  accounts,
  email,
  password,
  onAccountSelected,
  onBack
}) => {
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');

  const handleAccountSelect = async () => {
    if (!selectedAccountId) {
      setError('Please select an account');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const response = await loginWithSpecificAccount(selectedAccountId, email, password);
      
      if (response.ok) {
        onAccountSelected(response.data);
      } else {
        setError(response.data.detail || 'Login failed');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const getUserTypeDisplay = (userType: string) => {
    switch (userType) {
      case 'Songwriter': return 'Songwriter';
      case 'Manager': return 'Manager';
      case 'Publisher': return 'Publisher';
      case 'Other': return 'Other';
      default: return userType;
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            Select Account
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            Multiple accounts found for {email}. Please select which account you want to use.
          </p>
        </div>
        
        <div className="mt-8 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-md">
              {error}
            </div>
          )}
          
          <div className="space-y-3">
            {accounts.map((account) => (
              <label
                key={account.user_id}
                className={`relative flex items-center p-4 border rounded-lg cursor-pointer transition-colors ${
                  selectedAccountId === account.user_id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-300 hover:border-gray-400'
                }`}
              >
                <input
                  type="radio"
                  name="account"
                  value={account.user_id}
                  checked={selectedAccountId === account.user_id}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="sr-only"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-medium text-gray-900">
                      {account.full_name}
                    </h3>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      {getUserTypeDisplay(account.user_type)}
                    </span>
                  </div>
                  {account.artist_band_name && (
                    <p className="mt-1 text-sm text-gray-600">
                      {account.artist_band_name}
                    </p>
                  )}
                </div>
                {selectedAccountId === account.user_id && (
                  <div className="ml-3">
                    <div className="w-4 h-4 bg-blue-600 rounded-full flex items-center justify-center">
                      <div className="w-2 h-2 bg-white rounded-full"></div>
                    </div>
                  </div>
                )}
              </label>
            ))}
          </div>
          
          <div className="flex space-x-3">
            <button
              onClick={onBack}
              className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-4 rounded transition-colors"
            >
              Back
            </button>
            <button
              onClick={handleAccountSelect}
              disabled={!selectedAccountId || isLoading}
              className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-bold py-2 px-4 rounded transition-colors"
            >
              {isLoading ? 'Signing In...' : 'Continue'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AccountSelection;
