import { HomeIcon, ReportIcon, UserIcon } from '../icons/NavigationIcons';
import { UploadIconSmall } from '../icons/UploadIcon';

export const BottomNavigation = () => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-2 py-1.5 md:px-4 md:py-2">
      <div className="flex justify-around items-center max-w-md mx-auto">
        <button className="flex flex-col items-center text-black p-1">
          <HomeIcon active />
          <span className="text-xs font-semibold mt-0.5">Home</span>
        </button>
        <button className="flex flex-col items-center text-gray-400 p-1">
          <UploadIconSmall />
          <span className="text-xs mt-0.5">Upload</span>
        </button>
        <button className="flex flex-col items-center text-gray-400 p-1">
          <ReportIcon />
          <span className="text-xs mt-0.5">Reports</span>
        </button>
        <button className="flex flex-col items-center text-gray-400 p-1">
          <UserIcon />
          <span className="text-xs mt-0.5">Profile</span>
        </button>
      </div>
    </nav>
  );
}; 