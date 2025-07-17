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
import NewPassword from '../components/authentication/NewPassword';
import GoogleCallback from '../components/authentication/GoogleCallback';
import Dashboard from '../components/dashboard/Dashboard';

export default function AppRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<PageTransition><LandingDemo /></PageTransition>} />
        <Route path="/signin" element={<PageTransition><SignIn /></PageTransition>} />
        <Route path="/create-account" element={<PageTransition><Signup /></PageTransition>} />
        <Route path="/reset-password" element={<PageTransition><ResetPassword /></PageTransition>} />
        <Route path="/new-password" element={<PageTransition><NewPassword /></PageTransition>} />
        <Route path="/verify-code" element={<PageTransition><VerifyCode /></PageTransition>} />
        <Route path="/dashboard" element={<PageTransition><AuthGuard><Dashboard /></AuthGuard></PageTransition>} />
        <Route path="/auth/google/callback" element={<GoogleCallback />} />
      </Routes>
    </AnimatePresence>
  );
} 