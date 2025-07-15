import React from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../assets/Round Logo.png';

const LandingDemo: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4 py-6">
      {/* Logo and App Name */}
      <img src={logo} alt="Feedback Logo" className="w-20 h-20 mb-4" />
      <h1 className="text-2xl font-bold text-black mb-2 text-center">Feedback</h1>
      <p className="text-gray-500 text-sm text-center max-w-sm mb-8">
        Welcome to Feedback
      </p>

      {/* Quick Access Buttons */}
      <div className="flex gap-3 w-full max-w-sm">
        <button
          onClick={() => navigate('/signin')}
          className="flex-1 bg-black text-white rounded-lg px-4 py-2.5 font-semibold hover:bg-gray-900 transition text-sm"
        >
          Sign In
        </button>
        <button
          onClick={() => navigate('/create-account')}
          className="flex-1 bg-white border border-black text-black rounded-lg px-4 py-2.5 font-semibold hover:bg-gray-100 transition text-sm"
        >
          Sign Up
        </button>
      </div>
    </div>
  );
};

export default LandingDemo; 