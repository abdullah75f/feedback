import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../assets/Logo_Rectangle_3W(1).png';
import heroBg from '../assets/image_2025-07-16_12-51-13.png';


const LandingDemo: React.FC = () => {
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  return (
    <div className="w-full min-h-screen bg-black flex flex-col">
      {/* Header (white bar with logo, Try It Now, menu) */}
      <div className="w-full bg-white shadow-md relative flex items-end justify-between px-4 pt-5 pb-2" style={{ minHeight: '110px' }}>
        {/* Left: Try It Now */}
        <button 
          onClick={() => navigate('/signin')}
          className="bg-black text-white font-semibold p-2 px-4 text-sm rounded-md shadow border border-black z-10 mb-2 mr-2 hover:bg-gray-900 transition-all active:scale-95"
        >
          Try It Now
        </button>
        {/* Center: Logo */}
        <div className="absolute left-1/2 top-2 transform -translate-x-1/2 -translate-y-1/3 z-20 flex justify-center w-full pointer-events-none mb-4 ">
          <img
            src={logo}
            alt="Feedback Logo"
            className="w-72 h-auto object-contain"
            style={{ maxWidth: '300px' }}
          />
        </div>
        {/* Right: Hamburger (mobile) or Nav (desktop) */}
        {/* Hamburger for mobile only */}
        <div className="relative md:hidden" ref={menuRef}>
          <button 
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="ml-2 p-2 rounded focus:outline-none focus:ring-2 focus:ring-black z-10 mb-2 mt-2"
          >
            <svg width="32" height="32" fill="none" viewBox="0 0 24 24" stroke="currentColor" className="text-black">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          
          {/* Mobile Menu Dropdown */}
          {isMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-50">
              <div className="py-2">
                <button
                  onClick={() => {
                    navigate('/create-account');
                    setIsMenuOpen(false);
                  }}
                  className="w-full text-left px-4 py-3 text-sm font-medium text-black hover:bg-gray-100 transition-colors"
                >
                  Sign Up
                </button>
                <button
                  onClick={() => {
                    navigate('/signin');
                    setIsMenuOpen(false);
                  }}
                  className="w-full text-left px-4 py-3 text-sm font-medium text-black hover:bg-gray-100 transition-colors"
                >
                  Sign In
                </button>
              </div>
            </div>
          )}
        </div>
        {/* Desktop navigation (hidden on mobile) */}
        <nav className="hidden md:flex items-center gap-x-8 z-10 mb-2 mt-2">
          <a href="#home" className="text-black font-medium hover:underline transition">Home</a>
          <a href="#features" className="text-black font-medium hover:underline transition">Features</a>
          <a href="#pricing" className="text-black font-medium hover:underline transition">Pricing</a>
          <button
            onClick={() => navigate('/signin')}
            className="bg-black text-white font-semibold rounded px-4 py-2 text-sm shadow hover:bg-gray-900 transition-all active:scale-95 ml-2"
          >
            Sign In
          </button>
        </nav>
      </div>
      {/* Hero Section with background image */}
      <div className="relative w-screen h-screen bg-black flex flex-col items-center justify-center px-4 pb-10 md:flex-row md:items-stretch md:justify-between md:px-16 md:pb-0">
        {/* Hero Content (left on desktop) */}
        <div className="relative z-10 w-full flex flex-col items-start justify-center gap-y-6 md:w-1/2 md:justify-center md:items-start md:py-0 py-16">
          <h1 className="text-white font-extrabold text-2xl leading-[40px] mb-4 font-playfair md:text-5xl md:leading-[64px] text-left">
            The Smarter Way to Track<br className="hidden md:block" />Your Music in Real Time
          </h1>
          <p className="text-gray-100 text-base font-normal md:text-xl max-w-xl text-left">
            Welcome to <span className="font-bold text-white">Feedback</span> – the powerful, tool built for artists and creators who want control and clarity over their live performances.
          </p>
          <button
            onClick={() => navigate('/signin')}
            className="bg-white text-black font-semibold rounded-lg px-7 py-3 text-lg shadow hover:bg-gray-100 transition-all active:scale-95 text-left"
          >
            Start Now
          </button>
        </div>
        {/* Hero Image (right on desktop) */}
        <div className="hidden md:flex md:w-1/2 md:items-center md:justify-end">
          <img
            src={heroBg}
            alt="Guitarist Hero"
            className="object-contain max-h-[80vh] max-w-[600px] rounded-bl-3xl shadow-2xl"
            style={{ filter: 'brightness(0.92)' }}
          />
        </div>
        {/* Mobile background image (only on mobile) */}
        <img
          src={heroBg}
          alt="Guitarist Hero"
          className="absolute left-0 top-0 w-screen h-screen object-cover z-0 object-center md:hidden"
          style={{ filter: 'brightness(0.55)' }}
        />
      </div>
    </div>
  );
};

export default LandingDemo; 