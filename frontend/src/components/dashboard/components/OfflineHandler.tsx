import React, { useState, useEffect } from 'react';

interface OfflineHandlerProps {
  children: React.ReactNode;
}

const OfflineHandler: React.FC<OfflineHandlerProps> = ({ children }) => {
  // const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showOfflineBanner, setShowOfflineBanner] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      // setIsOnline(true);
      setShowOfflineBanner(false);
    };

    const handleOffline = () => {
      // setIsOnline(false);
      setShowOfflineBanner(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <>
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

      <div className={showOfflineBanner ? 'pt-12' : ''}>
        {children}
      </div>
    </>
  );
};

export default OfflineHandler;
