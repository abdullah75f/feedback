import { Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import PageTransition from '../components/common/PageTransition';
import AuthGuard from '../components/common/AuthGuard';
import Signup from '../components/authentication/signup/Signup';
// import SignUp from '../components/authentication/SignUp';
import LandingDemo from '../components/LandingDemo';
import SignIn from '../components/authentication/SignIn';
import ResetPassword from '../components/authentication/ResetPassword';
import VerifyCode from '../components/authentication/VerifyCode';
import GoogleCallback from '../components/authentication/GoogleCallback';
import Dashboard from '../components/dashboard/Dashboard';
import DashboardPage from '../components/dashboard/components/DashboardPage';
import PerformanceHistoryPage from '../components/dashboard/components/PerformanceHistoryPage';
import BottomNavigation from '../components/dashboard/components/BottomNavigation';

// Profile Page Component
const ProfilePage = () => (
  <div className="min-h-screen bg-gray-50 p-6 pb-20">
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Profile</h1>
      <p className="text-gray-600">Profile page coming soon...</p>
    </div>
    <BottomNavigation />
  </div>
);

export default function AppRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<PageTransition><LandingDemo /></PageTransition>} />
        <Route path="/signin" element={<PageTransition><SignIn /></PageTransition>} />
        <Route path="/create-account" element={<PageTransition><Signup /></PageTransition>} />
        <Route path="/reset-password" element={<PageTransition><ResetPassword /></PageTransition>} />
        <Route path="/verify-code" element={<PageTransition><VerifyCode /></PageTransition>} />
        <Route path="/dashboard" element={<PageTransition><AuthGuard><Dashboard /></AuthGuard></PageTransition>} />
        <Route path="/dashboard/reports" element={<PageTransition><AuthGuard><DashboardPage /></AuthGuard></PageTransition>} />
        <Route path="/dashboard/performance-history" element={<PageTransition><AuthGuard><PerformanceHistoryPage /></AuthGuard></PageTransition>} />
        <Route path="/dashboard/profile" element={<PageTransition><AuthGuard><ProfilePage /></AuthGuard></PageTransition>} />
        <Route path="/auth/google/callback" element={<GoogleCallback />} />
      </Routes>
    </AnimatePresence>
  );
} 