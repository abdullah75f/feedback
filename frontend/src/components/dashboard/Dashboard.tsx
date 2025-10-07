import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import logo from '../../assets/Round Logo.png';

// Import types
import type { TabType } from './types';
import type { Song } from '../../types/song';

// Import components
import { UploadSection } from './components/UploadSection';
import { SongsList } from './components/SongsList';
import { RecordingControl } from './components/RecordingControl';
import BottomNavigation from './components/BottomNavigation';

// Import icons
import { UserIcon } from './icons/NavigationIcons';

// Import API functions
import { logoutUser } from '../../api/api';

// Import components
import AccountSwitching from '../authentication/AccountSwitching';



export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<TabType>('upload');
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showAccountSwitching, setShowAccountSwitching] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [currentUserFullName, setCurrentUserFullName] = useState<string>('');
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Sync tab with URL parameters
  useEffect(() => {
    const urlParams = new URLSearchParams(location.search);
    const tabParam = urlParams.get('tab') as TabType;
    if (tabParam && (tabParam === 'upload' || tabParam === 'track')) {
      setActiveTab(tabParam);
    }
  }, [location.search]);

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

  // Load current user info on component mount
  useEffect(() => {
    const loadUserInfo = async () => {
      try {
        // Get current user info from token
        const token = localStorage.getItem('access_token');
        if (token) {
          // Decode JWT token to get user info (simple base64 decode)
          const payload = JSON.parse(atob(token.split('.')[1]));
          setCurrentUserId(payload.user_id);
          setCurrentUserFullName(payload.full_name);
        }
      } catch (error) {
        console.error('Error loading user info:', error);
      }
    };

    loadUserInfo();
  }, []);

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    navigate(`/dashboard?tab=${tab}`);
  };

  const handleSongUploaded = (_song: Song) => {
    // Trigger refresh of songs list immediately with a small delay
    setTimeout(() => {
      setRefreshTrigger(prev => prev + 1);
    }, 500); // Small delay to ensure backend has processed the upload

  };

  const handleEditSong = (_song: Song) => {
    // TODO: Implement edit functionality

  };

  const handleRefreshSongs = () => {
    setRefreshTrigger(prev => prev + 1);
  };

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
    
    // Store new token
    localStorage.setItem('access_token', token.access_token);
    
    // Update current user ID and full name
    const payload = JSON.parse(atob(token.access_token.split('.')[1]));
    setCurrentUserId(payload.user_id);
    setCurrentUserFullName(payload.full_name);
    
    // Close modal and refresh page to load new user data
    setShowAccountSwitching(false);
    
    // Add a small delay to show the loading effect
    setTimeout(() => {
      window.location.reload();
    }, 500);
  };

  const handleCloseAccountSwitching = () => {
    setShowAccountSwitching(false);
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-white sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <img src={logo} alt="Feedback Logo" className="w-8 h-8 md:w-10 md:h-10" />
          <h1 className="text-lg md:text-xl font-semibold text-gray-900">Artist Dashboard</h1>
        </div>
        
        {/* User Menu */}
        <div className="relative" ref={userMenuRef}>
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
                onClick={() => {
                  setShowUserMenu(false);
                  navigate('/dashboard/privacy');
                }}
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
      </header>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200 bg-white">
        <nav className="flex px-2 md:px-4">
          <button
            onClick={() => handleTabChange('upload')}
            className={`flex-1 px-3 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'upload'
                ? 'border-black text-black'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Upload Songs
          </button>
          <button
            onClick={() => handleTabChange('track')}
            className={`flex-1 px-3 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'track'
                ? 'border-black text-black'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Track Your Set
          </button>
        </nav>
      </div>

      {/* User Greeting */}
      {currentUserFullName && (
        <div className="px-4 py-3 bg-gray-50 border-l-4 border-blue-500">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
              <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <p className="text-sm font-medium text-gray-700">
              Welcome back, <span className="text-blue-600 font-semibold">{currentUserFullName}</span>
            </p>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 p-3 pb-20 md:p-4 md:pb-20">
        {activeTab === 'upload' && (
          <div className="space-y-4 md:space-y-6 max-w-4xl mx-auto">
            <UploadSection onSongUploaded={handleSongUploaded} />
            <SongsList 
              onEditSong={handleEditSong} 
              onRefresh={handleRefreshSongs}
              refreshTrigger={refreshTrigger}
            />
          </div>
        )}

        {activeTab === 'track' && (
          <div className="space-y-4 md:space-y-6 max-w-4xl mx-auto">
            <RecordingControl />
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <BottomNavigation />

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
    </div>
  );
} 