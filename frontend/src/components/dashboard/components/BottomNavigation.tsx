import { HomeIcon, ReportIcon, UserIcon } from '../icons/NavigationIcons';
import { UploadIconSmall } from '../icons/UploadIcon';
import { useNavigate, useLocation } from 'react-router-dom';

const BottomNavigation = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  const handleNavigation = (path: string) => {
    navigate(path);
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-2 py-1.5 md:px-4 md:py-2 z-50">
      <div className="flex justify-around items-center max-w-md mx-auto">
        <button 
          onClick={() => handleNavigation('/dashboard')}
          className={`flex flex-col items-center p-1 transition-colors ${
            isActive('/dashboard') ? 'text-black' : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          <HomeIcon active={isActive('/dashboard')} />
          <span className={`text-xs mt-0.5 ${isActive('/dashboard') ? 'font-semibold' : ''}`}>
            Home
          </span>
        </button>
        
        <button 
          onClick={() => handleNavigation('/dashboard?tab=upload')}
          className={`flex flex-col items-center p-1 transition-colors ${
            location.search.includes('tab=upload') ? 'text-black' : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          <UploadIconSmall />
          <span className={`text-xs mt-0.5 ${location.search.includes('tab=upload') ? 'font-semibold' : ''}`}>
            Upload
          </span>
        </button>
        
        <button 
          onClick={() => handleNavigation('/dashboard?tab=track')}
          className={`flex flex-col items-center p-1 transition-colors ${
            location.search.includes('tab=track') ? 'text-black' : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
          </svg>
          <span className={`text-xs mt-0.5 ${location.search.includes('tab=track') ? 'font-semibold' : ''}`}>
            Track
          </span>
        </button>
        
        <button 
          onClick={() => handleNavigation('/dashboard/reports')}
          className={`flex flex-col items-center p-1 transition-colors ${
            isActive('/dashboard/reports') ? 'text-black' : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          <ReportIcon />
          <span className={`text-xs mt-0.5 ${isActive('/dashboard/reports') ? 'font-semibold' : ''}`}>
            Reports
          </span>
        </button>
        
        <button 
          onClick={() => handleNavigation('/dashboard/profile')}
          className={`flex flex-col items-center p-1 transition-colors ${
            isActive('/dashboard/profile') ? 'text-black' : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          <UserIcon />
          <span className={`text-xs mt-0.5 ${isActive('/dashboard/profile') ? 'font-semibold' : ''}`}>
            Profile
          </span>
        </button>
      </div>
    </nav>
  );
};

export default BottomNavigation; 