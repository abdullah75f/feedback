import { Routes, Route } from 'react-router-dom';
import Signup from '../components/authentication/signup/Signup';
// import SignUp from '../components/authentication/SignUp';
import LandingDemo from '../components/LandingDemo';
import SignIn from '../components/authentication/SignIn';
import ResetPassword from '../components/authentication/ResetPassword';
import VerifyCode from '../components/authentication/VerifyCode';

export default function AppRoutes() {
  return (
    <Routes>
      {/* <Route path="/signup" element={<SignUp />} /> */}
      <Route path="/create-account" element={<Signup />} />
      <Route path="/" element={<LandingDemo />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify-code" element={<VerifyCode />} />
    </Routes>
  );
} 