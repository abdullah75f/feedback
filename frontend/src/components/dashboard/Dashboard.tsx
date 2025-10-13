import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import logo from '../../assets/Round Logo.png';

// Import types
import type { TabType } from './types';
import type { Song } from '../../types/song';

// Import components
import { UploadSection } from './components/UploadSection';
import { SongsList } from './components/SongsList';
import { RecordingControl } from './components/RecordingControl';
import UserMenu from '../common/UserMenu';



export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<TabType>('upload');
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [currentUserFullName, setCurrentUserFullName] = useState<string>('');

  // Sync tab with URL parameters
  useEffect(() => {
    const urlParams = new URLSearchParams(location.search);
    const tabParam = urlParams.get('tab') as TabType;
    if (tabParam && (tabParam === 'upload' || tabParam === 'track')) {
      setActiveTab(tabParam);
    }
  }, [location.search]);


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


  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-200 bg-white sticky top-0 z-10">
        <div className="flex items-center gap-2 sm:gap-3">
          <img src={logo} alt="Feedback Logo" className="w-8 h-8 sm:w-10 sm:h-10" />
          <div>
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
              </svg>
              <h1 className="text-base sm:text-xl font-bold text-gray-900">Artist Dashboard</h1>
            </div>
            <p className="text-xs text-gray-500 ml-7 sm:ml-8 hidden sm:block">Upload and track your music</p>
          </div>
        </div>
        
        {/* User Menu */}
        <UserMenu 
          currentUserId={currentUserId}
        />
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
    </div>
  );
} 