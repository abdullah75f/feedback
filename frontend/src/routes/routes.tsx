import { Routes, Route } from 'react-router-dom';
import CreateAccount from '../components/authentication/signup/CreateNewAccount';
// import SignUp from '../components/authentication/SignUp';
import LandingDemo from '../components/LandingDemo';
import SignIn from '../components/authentication/SignIn';

export default function AppRoutes() {
  return (
    <Routes>
      {/* <Route path="/signup" element={<SignUp />} /> */}
      <Route path="/create-account" element={<CreateAccount />} />
      <Route path="/" element={<LandingDemo />} />
      <Route path="/signin" element={<SignIn />} />
    </Routes>
  );
} 