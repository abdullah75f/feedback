import { useLocation } from 'react-router-dom';
import AppRoutes from './routes/routes';
import LogoutNotification from './components/common/LogoutNotification';
import BottomNavigation from './components/dashboard/components/BottomNavigation';

function App() {
  const location = useLocation();
  
  // Show bottom navigation on dashboard routes
  const showBottomNav = location.pathname.startsWith('/dashboard');

  return (
    <>
      <AppRoutes />
      <LogoutNotification />
      {showBottomNav && <BottomNavigation />}
    </>
  );
}

export default App;
