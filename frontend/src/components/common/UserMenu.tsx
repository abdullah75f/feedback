import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { logoutUser } from '../../api/api';
import AccountSwitching from '../authentication/AccountSwitching';
import { UserIcon } from '../dashboard/icons/NavigationIcons';
import { useGDPRCompliance } from '../../hooks/useGDPRCompliance';

interface UserMenuProps {
  currentUserId: string;
  className?: string;
}

export const UserMenu: React.FC<UserMenuProps> = ({ 
  currentUserId, 
  className = "" 
}) => {
  const navigate = useNavigate();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showAccountSwitching, setShowAccountSwitching] = useState(false);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  const [showDataRequest, setShowDataRequest] = useState(false);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [userData, setUserData] = useState<any>(null);
  const [fetchingUserData, setFetchingUserData] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const { requestDataDeletion, requestDataExport, isExporting, isDeleting } = useGDPRCompliance();

  const fetchUserDataPreview = async () => {
    try {
      const token = localStorage.getItem('access_token');
      if (!token) return null;

      setFetchingUserData(true);
      const response = await fetch('/api/v1/privacy/export-data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({})
      });

      if (response.ok) {
        const data = await response.json();
        return data.data;
      }
      return null;
    } catch (error) {
      console.error('Failed to fetch user data preview:', error);
      return null;
    } finally {
      setFetchingUserData(false);
    }
  };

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
                onClick={async () => {
                  await requestDataExport();
                  if (!isExporting) {
                    setShowDataRequest(false);
                  }
                }}
                disabled={isExporting || isDeleting}
                className="w-full p-3 text-left border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="font-medium flex items-center gap-2">
                  {isExporting ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                      <span>Exporting...</span>
                    </>
                  ) : (
                    <>
                      📄 Export My Data
                    </>
                  )}
                </div>
                <div className="text-sm text-gray-600">
                  {isExporting ? 'Please wait while we prepare your data' : 'Download all your data'}
                </div>
              </button>
              
              <button
                onClick={async () => {
                  const data = await fetchUserDataPreview();
                  setUserData(data);
                  setShowDataRequest(false);
                  setShowDeleteConfirmation(true);
                }}
                disabled={isExporting || fetchingUserData}
                className="w-full p-3 text-left border border-red-200 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="font-medium text-red-600 flex items-center gap-2">
                  {fetchingUserData ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-600"></div>
                      <span>Loading preview...</span>
                    </>
                  ) : (
                    <>
                      🗑️ Delete My Data
                    </>
                  )}
                </div>
                <div className="text-sm text-gray-600">
                  {fetchingUserData ? 'Please wait...' : 'View what will be deleted and confirm'}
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

      {/* Delete Confirmation Modal */}
      {showDeleteConfirmation && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-pink-600 rounded-xl flex items-center justify-center">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Delete All Your Data</h3>
                  <p className="text-xs text-red-600 font-medium">⚠️ This action cannot be undone</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowDeleteConfirmation(false);
                  setUserData(null);
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>

            {userData && (
              <div className="space-y-4">
                {/* User Info */}
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <h4 className="text-sm font-semibold text-blue-900 mb-3">📋 Personal Information</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-blue-700">Email:</span>
                      <span className="font-medium text-blue-900">{userData.user_data?.user_info?.email}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-blue-700">Full Name:</span>
                      <span className="font-medium text-blue-900">{userData.user_data?.user_info?.full_name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-blue-700">Account Created:</span>
                      <span className="font-medium text-blue-900">
                        {userData.user_data?.user_info?.account_created ? new Date(userData.user_data.user_info.account_created).toLocaleDateString() : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Performances */}
                <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-semibold text-purple-900">🎭 Performance Records</h4>
                    <span className="bg-purple-200 text-purple-800 text-xs font-medium px-2 py-1 rounded-full">
                      {userData.user_data?.performances?.length || 0} records
                    </span>
                  </div>
                  {userData.user_data?.performances && userData.user_data.performances.length > 0 ? (
                    <div className="space-y-2 max-h-32 overflow-y-auto">
                      {userData.user_data.performances.slice(0, 5).map((perf: any, index: number) => (
                        <div key={index} className="bg-white rounded-lg p-2 border border-purple-100 text-xs">
                          <p className="font-medium text-purple-900">{perf.venue_name}</p>
                          <p className="text-purple-600">{perf.venue_address}</p>
                        </div>
                      ))}
                      {userData.user_data.performances.length > 5 && (
                        <p className="text-xs text-purple-600 italic">And {userData.user_data.performances.length - 5} more...</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-purple-600 text-xs italic">No performances</p>
                  )}
                </div>

                {/* Songs */}
                <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-semibold text-green-900">🎵 Uploaded Songs</h4>
                    <span className="bg-green-200 text-green-800 text-xs font-medium px-2 py-1 rounded-full">
                      {userData.user_data?.uploaded_songs?.length || 0} songs
                    </span>
                  </div>
                  {userData.user_data?.uploaded_songs && userData.user_data.uploaded_songs.length > 0 ? (
                    <div className="space-y-2 max-h-32 overflow-y-auto">
                      {userData.user_data.uploaded_songs.slice(0, 5).map((song: any, index: number) => (
                        <div key={index} className="bg-white rounded-lg p-2 border border-green-100 text-xs">
                          <p className="font-medium text-green-900">{song.title}</p>
                          <p className="text-green-600">Uploaded: {song.upload_date ? new Date(song.upload_date).toLocaleDateString() : 'Unknown'}</p>
                        </div>
                      ))}
                      {userData.user_data.uploaded_songs.length > 5 && (
                        <p className="text-xs text-green-600 italic">And {userData.user_data.uploaded_songs.length - 5} more...</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-green-600 text-xs italic">No uploaded songs</p>
                  )}
                </div>

                {/* Warning */}
                <div className="bg-red-50 border-2 border-red-300 rounded-xl p-4">
                  <h4 className="text-sm font-semibold text-red-900 mb-2">⚠️ Permanent Deletion Warning</h4>
                  <ul className="text-xs text-red-800 space-y-1">
                    <li>• This action cannot be undone or reversed</li>
                    <li>• Your account will be permanently deactivated</li>
                    <li>• All data will be removed from our systems</li>
                    <li>• You will receive a final confirmation email</li>
                    <li>• This complies with GDPR/CCPA requirements</li>
                  </ul>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => {
                      setShowDeleteConfirmation(false);
                      setUserData(null);
                    }}
                    disabled={isDeleting}
                    className="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={async () => {
                      const result = await requestDataDeletion();
                      if (result.success) {
                        setShowDeleteConfirmation(false);
                        setUserData(null);
                      }
                    }}
                    disabled={isDeleting}
                    className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isDeleting ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        <span>Deleting...</span>
                      </>
                    ) : (
                      'Confirm Deletion'
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default UserMenu;
