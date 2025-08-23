import React, { useState, useEffect } from 'react';

interface OfflineModeHandlerProps {
  children: React.ReactNode;
}

interface BufferedData {
  id: string;
  type: 'performance' | 'venue' | 'financial';
  data: any;
  timestamp: number;
}

const OfflineModeHandler: React.FC<OfflineModeHandlerProps> = ({ children }) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [bufferedData, setBufferedData] = useState<BufferedData[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showOfflineBanner, setShowOfflineBanner] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowOfflineBanner(false);
      syncBufferedData();
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowOfflineBanner(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Load buffered data from localStorage
    const saved = localStorage.getItem('bufferedData');
    if (saved) {
      try {
        setBufferedData(JSON.parse(saved));
      } catch (error) {
        console.error('Failed to parse buffered data:', error);
      }
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const syncBufferedData = async () => {
    if (bufferedData.length === 0) return;

    setIsSyncing(true);
    const dataToSync = [...bufferedData];
    
    try {
      for (const item of dataToSync) {
        try {
          // Attempt to sync each item
          switch (item.type) {
            case 'performance':
              // Sync performance data
              await syncPerformanceData(item.data);
              break;
            case 'venue':
              // Sync venue data
              await syncVenueData(item.data);
              break;
            case 'financial':
              // Sync financial data
              await syncFinancialData(item.data);
              break;
          }
          
          // Remove successfully synced item
          setBufferedData(prev => prev.filter(d => d.id !== item.id));
        } catch (error) {
          console.error(`Failed to sync ${item.type} data:`, error);
        }
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const syncPerformanceData = async (data: any) => {
    // Implementation for syncing performance data
    console.log('Syncing performance data:', data);
  };

  const syncVenueData = async (data: any) => {
    // Implementation for syncing venue data
    console.log('Syncing venue data:', data);
  };

  const syncFinancialData = async (data: any) => {
    // Implementation for syncing financial data
    console.log('Syncing financial data:', data);
  };

  const addToBuffer = (type: BufferedData['type'], data: any) => {
    const newItem: BufferedData = {
      id: `${type}_${Date.now()}_${Math.random()}`,
      type,
      data,
      timestamp: Date.now()
    };

    const updatedBuffer = [...bufferedData, newItem];
    setBufferedData(updatedBuffer);
    localStorage.setItem('bufferedData', JSON.stringify(updatedBuffer));
  };

  // Expose buffer function to children via context or props
  const bufferContext = {
    addToBuffer,
    isOnline,
    bufferedData,
    isSyncing
  };

  return (
    <>
      {/* Offline Banner */}
      {showOfflineBanner && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-yellow-500 text-white px-4 py-2 text-center">
          <div className="flex items-center justify-center space-x-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <span>You're offline. Data will be saved locally and synced when connection is restored.</span>
          </div>
        </div>
      )}

      {/* Sync Status */}
      {isSyncing && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-blue-500 text-white px-4 py-2 text-center">
          <div className="flex items-center justify-center space-x-2">
            <svg className="w-5 h-5 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>Syncing {bufferedData.length} items...</span>
          </div>
        </div>
      )}

      {/* Connection Status Indicator */}
      <div className="fixed bottom-20 right-4 z-40">
        <div className={`w-3 h-3 rounded-full ${isOnline ? 'bg-green-500' : 'bg-red-500'} shadow-lg`} />
      </div>

      {/* Render children with buffer context */}
      <div className={showOfflineBanner ? 'pt-12' : ''}>
        {children}
      </div>
    </>
  );
};

export default OfflineModeHandler;
