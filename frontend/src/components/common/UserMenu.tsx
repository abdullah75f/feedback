import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { logoutUser } from '../../api/api';
import AccountSwitching from '../authentication/AccountSwitching';
import { UserIcon } from '../dashboard/icons/NavigationIcons';
import { useGDPRCompliance } from '../../hooks/useGDPRCompliance';

interface UserMenuProps {
  currentUserId: string;
  userFullName: string;
  className?: string;
}

export const UserMenu: React.FC<UserMenuProps> = ({ 
  currentUserId, 
  userFullName, 
  className = "" 
}) => {
  const navigate = useNavigate();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showAccountSwitching, setShowAccountSwitching] = useState(false);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  const [showDataRequest, setShowDataRequest] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const { requestDataDeletion, requestDataExport } = useGDPRCompliance();

  // Close user menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await logoutUser();
      navigate('/signin');
    } catch (error) {
      console.error('Logout error:', error);
      // Still navigate to signin even if logout fails
      navigate('/signin');
    }
  };

  const handleSwitchAccounts = () => {
    setShowUserMenu(false);
    setShowAccountSwitching(true);
  };

  const handleAccountSwitched = (token: any) => {
    // Show loading state
    setIsSwitchingAccount(true);
    
    // Store new token - the API returns an object with access_token property
    localStorage.setItem('access_token', token.access_token);
    
    // Hide loading and close modal after a delay
    setTimeout(() => {
      setIsSwitchingAccount(false);
      setShowAccountSwitching(false);
      // Reload the page to refresh user data
      window.location.reload();
    }, 1000);
  };

  const handleCloseAccountSwitching = () => {
    setShowAccountSwitching(false);
  };

  const handlePrivacyNotice = () => {
    setShowUserMenu(false);
    setShowDataRequest(true);
  };

  return (
    <>
      {/* User Menu Button */}
      <div className={`relative ${className}`} ref={userMenuRef}>
        <button 
          onClick={() => setShowUserMenu(!showUserMenu)}
          className="rounded-full bg-gray-100 p-2 hover:bg-gray-200 transition-colors"
        >
          <UserIcon />
        </button>
        
        {/* Dropdown Menu */}
        {showUserMenu && (
          <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg border border-gray-200 py-1 z-20">
            <button
              onClick={handleSwitchAccounts}
              className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
            >
              Switch Accounts
            </button>
            <button
              onClick={handlePrivacyNotice}
              className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
            >
              Privacy Notice
            </button>
            <button
              onClick={handleLogout}
              className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
            >
              Sign Out
            </button>
          </div>
        )}
      </div>

      {/* Account Switching Modal */}
      {showAccountSwitching && (
        <AccountSwitching
          currentUserId={currentUserId}
          onAccountSwitched={handleAccountSwitched}
          onClose={handleCloseAccountSwitching}
        />
      )}

      {/* Account Switching Loading Overlay */}
      {isSwitchingAccount && (
        <div className="fixed inset-0 bg-white bg-opacity-80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-lg p-6 max-w-sm w-full mx-4">
            <div className="flex items-center justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black"></div>
              <span className="ml-3 text-gray-600">Switching account...</span>
            </div>
          </div>
        </div>
      )}

      {/* GDPR Data Request Modal */}
      {showDataRequest && (
        <div className="fixed inset-0 bg-white/90 backdrop-blur-lg flex items-center justify-center z-50 p-4">
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl border border-white/20 max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Privacy & Data Rights</h3>
              <button
                onClick={() => setShowDataRequest(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
            
            <div className="space-y-3">
              <button
                onClick={() => {
                  requestDataExport();
                  setShowDataRequest(false);
                }}
                className="w-full p-3 text-left border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <div className="font-medium flex items-center">
                  📄 Export My Data
                </div>
                <div className="text-sm text-gray-600">
                  Download all your data
                </div>
              </button>
              
              <button
                onClick={() => {
                  requestDataDeletion();
                  setShowDataRequest(false);
                }}
                className="w-full p-3 text-left border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
              >
                <div className="font-medium text-red-600 flex items-center">
                  🗑️ Delete My Data
                </div>
                <div className="text-sm text-gray-600">
                  Request complete data deletion
                </div>
              </button>
            </div>
            
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-xs text-blue-700">
                🔒 Your privacy matters. These requests will be processed within 30 days as required by GDPR/CCPA.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default UserMenu;
