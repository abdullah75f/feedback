import React from 'react';
import { useNavigate } from 'react-router-dom';

const LandingDemo: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
      <h1>Welcome to the Demo Landing Page</h1>
      <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
        <button onClick={() => navigate('/signup')} style={{ padding: '1rem 2rem', fontSize: '1rem' }}>Sign Up</button>
        <button onClick={() => navigate('/create-account')} style={{ padding: '1rem 2rem', fontSize: '1rem' }}>Create Account</button>
      </div>
    </div>
  );
};

export default LandingDemo; 