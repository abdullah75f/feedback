import { useState } from 'react';
import logo from '../../assets/Round Logo.png';

// Import types
import type { TabType } from './types';

// Import components
import { UploadSection } from './components/UploadSection';
import { SongsTable } from './components/SongsTable';
import { RecordingControl } from './components/RecordingControl';
import { SetHistoryTable } from './components/SetHistoryTable';
import { BottomNavigation } from './components/BottomNavigation';

// Import icons
import { UserIcon } from './icons/NavigationIcons';

// Import sample data
import { sampleSongs, sampleSetHistory } from './data/sampleData';

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<TabType>('upload');

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <img src={logo} alt="Feedback Logo" className="w-10 h-10" />
          <h1 className="text-xl font-semibold text-gray-900">Artist Dashboard</h1>
        </div>
        <button className="rounded-full bg-gray-100 p-2 hover:bg-gray-200 transition-colors">
          <UserIcon />
        </button>
      </header>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="flex px-4">
          <button
            onClick={() => setActiveTab('upload')}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'upload'
                ? 'border-black text-black'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Upload Songs
          </button>
          <button
            onClick={() => setActiveTab('track')}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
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
      <main className="flex-1 p-3 pb-20 md:p-4">
        {activeTab === 'upload' && (
          <div className="space-y-4 md:space-y-6">
            <UploadSection />
            <SongsTable songs={sampleSongs} />
          </div>
        )}

        {activeTab === 'track' && (
          <div className="space-y-4 md:space-y-4">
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