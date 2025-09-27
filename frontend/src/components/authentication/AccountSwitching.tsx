import React, { useState, useEffect } from 'react';
import { getUserAccounts, switchToAccount } from '../../api/api';
import logo from '../../assets/Round Logo.png';

interface AccountInfo {
  user_id: string;
  full_name: string;
  user_type: string;
  artist_band_name?: string;
}

interface AccountSwitchingProps {
  currentUserId: string;
  onAccountSwitched: (token: any) => void;
  onClose: () => void;
}

const AccountSwitching: React.FC<AccountSwitchingProps> = ({
  currentUserId,
  onAccountSwitched,
  onClose,
}) => {
  const [accounts, setAccounts] = useState<AccountInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [switching, setSwitching] = useState<string | null>(null);

  useEffect(() => {
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      setError(null);
      const { ok, data } = await getUserAccounts();
      if (ok) {
        setAccounts(data);
      } else {
        setError('Failed to load accounts. Please try again.');
      }
    } catch (err) {
      setError('Network error. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchAccount = async (account: AccountInfo) => {
    if (account.user_id === currentUserId) {
      // Same account, just close
      onClose();
      return;
    }

    setSwitching(account.user_id);
    setError(null);

    try {
      // For account switching, we can use the existing token to get a new token for the target account
      // We'll create a new endpoint for this or modify the existing one
      const { ok, data } = await switchToAccount(account.user_id);
      if (ok) {
        onAccountSwitched(data);
      } else {
        setError(data.detail || 'Failed to switch account.');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setSwitching(null);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-white bg-opacity-80 backdrop-blur-sm flex items-center justify-center z-50">
        <div className="bg-white rounded-xl shadow-lg p-6 max-w-sm w-full mx-4">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black"></div>
            <span className="ml-3 text-gray-600">Loading accounts...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-white bg-opacity-80 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-lg p-6 max-w-md w-full mx-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <img src={logo} alt="Feedback Logo" className="w-8 h-8" />
            <h2 className="text-xl font-bold text-gray-900">Switch Account</h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-600 text-sm">{error}</p>
          </div>
        )}

        <div className="space-y-3">
          {accounts.length === 0 ? (
            <p className="text-gray-500 text-center py-4">No accounts found.</p>
          ) : accounts.length === 1 ? (
            <div className="text-center py-6">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <p className="text-gray-600 mb-2">You only have one account</p>
              {accounts[0] && !['Songwriter', 'Other'].includes(accounts[0].user_type) && (
                <p className="text-sm text-gray-500">Create additional accounts to use this feature</p>
              )}
            </div>
          ) : (
            accounts.map((account) => (
              <button
                key={account.user_id}
                onClick={() => handleSwitchAccount(account)}
                disabled={switching === account.user_id}
                className={`w-full flex items-center justify-between p-4 border rounded-lg transition-all ${
                  account.user_id === currentUserId
                    ? 'border-blue-300 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                } ${switching === account.user_id ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <div className="flex-1 text-left">
                  <div className="flex items-center gap-2">
                    <div className="font-medium text-gray-900">{account.full_name}</div>
                    {account.user_id === currentUserId && (
                      <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                        Current
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-gray-600">{account.user_type}</div>
                  {account.artist_band_name && (
                    <div className="text-xs text-gray-500">({account.artist_band_name})</div>
                  )}
                </div>
                {switching === account.user_id ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-black"></div>
                ) : (
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                )}
              </button>
            ))
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-gray-200">
          <button
            onClick={onClose}
            className="w-full bg-gray-100 text-gray-700 rounded-lg py-2.5 font-medium hover:bg-gray-200 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default AccountSwitching;
