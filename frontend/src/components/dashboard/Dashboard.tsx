import { useState } from 'react';
import logo from '../../assets/Round Logo.png';

// Import types
import type { TabType } from './types';
import type { Song } from '../../types/song';

// Import components
import { UploadSection } from './components/UploadSection';
import { SongsList } from './components/SongsList';
import { RecordingControl } from './components/RecordingControl';
import { SetHistoryTable } from './components/SetHistoryTable';
import { BottomNavigation } from './components/BottomNavigation';

// Import icons
import { UserIcon } from './icons/NavigationIcons';

// Import sample data
import { sampleSetHistory } from './data/sampleData';

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<TabType>('upload');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleSongUploaded = (song: Song) => {
    // Trigger refresh of songs list immediately with a small delay
    setTimeout(() => {
      setRefreshTrigger(prev => prev + 1);
    }, 500); // Small delay to ensure backend has processed the upload
    console.log('Song uploaded:', song);
  };

  const handleEditSong = (song: Song) => {
    // TODO: Implement edit functionality
    console.log('Edit song:', song);
  };

  const handleRefreshSongs = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-white sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <img src={logo} alt="Feedback Logo" className="w-8 h-8 md:w-10 md:h-10" />
          <h1 className="text-lg md:text-xl font-semibold text-gray-900">Artist Dashboard</h1>
        </div>
        <button className="rounded-full bg-gray-100 p-2 hover:bg-gray-200 transition-colors">
          <UserIcon />
        </button>
      </header>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200 bg-white">
        <nav className="flex px-2 md:px-4">
          <button
            onClick={() => setActiveTab('upload')}
            className={`flex-1 px-3 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'upload'
                ? 'border-black text-black'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Upload Songs
          </button>
          <button
            onClick={() => setActiveTab('track')}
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
            <SetHistoryTable setHistory={sampleSetHistory} />
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <BottomNavigation />
    </div>
  );
} 