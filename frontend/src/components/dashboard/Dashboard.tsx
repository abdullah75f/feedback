import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../../assets/Round Logo.png';

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    navigate('/signin');
  };

  const stats = [
    { label: 'Total Performances', value: '24', change: '+12%', changeType: 'positive' },
    { label: 'Avg. Rating', value: '4.8', change: '+0.3', changeType: 'positive' },
    { label: 'Hours Tracked', value: '156', change: '+23h', changeType: 'positive' },
    { label: 'Songs Analyzed', value: '89', change: '+15', changeType: 'positive' }
  ];

  const recentPerformances = [
    { id: 1, song: 'Midnight Blues', date: '2024-01-15', rating: 4.9, duration: '3:45' },
    { id: 2, song: 'Summer Rain', date: '2024-01-14', rating: 4.7, duration: '4:12' },
    { id: 3, song: 'Electric Dreams', date: '2024-01-13', rating: 4.8, duration: '3:58' },
    { id: 4, song: 'Neon Lights', date: '2024-01-12', rating: 4.6, duration: '4:05' }
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <div className="flex items-center">
              <img src={logo} alt="Feedback Logo" className="w-8 h-8 mr-3" />
              <span className="text-xl font-bold text-gray-900">Feedback</span>
            </div>
            
            {/* Navigation */}
            <nav className="hidden md:flex space-x-8">
              <button
                onClick={() => setActiveTab('overview')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'overview'
                    ? 'bg-black text-white'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Overview
              </button>
              <button
                onClick={() => setActiveTab('performances')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'performances'
                    ? 'bg-black text-white'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Performances
              </button>
              <button
                onClick={() => setActiveTab('analytics')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'analytics'
                    ? 'bg-black text-white'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Analytics
              </button>
              <button
                onClick={() => setActiveTab('settings')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'settings'
                    ? 'bg-black text-white'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Settings
              </button>
            </nav>

            {/* User Menu */}
            <div className="flex items-center space-x-4">
              <button className="text-gray-500 hover:text-gray-900">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-5 5v-5z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M9 11h.01M9 8h.01M15 14h.01M15 11h.01M15 8h.01" />
                </svg>
              </button>
              <button
                onClick={handleLogout}
                className="text-gray-500 hover:text-gray-900 text-sm font-medium"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Welcome back, Artist!</h1>
          <p className="text-gray-600">Track your music performance and get real-time feedback.</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {stats.map((stat, index) => (
            <div key={index} className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{stat.label}</p>
                  <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                </div>
                <div className={`text-sm font-medium ${
                  stat.changeType === 'positive' ? 'text-green-600' : 'text-red-600'
                }`}>
                  {stat.change}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Start Performance */}
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
            <div className="space-y-3">
              <button className="w-full bg-black text-white rounded-lg py-3 px-4 font-medium hover:bg-gray-900 transition-colors">
                Start New Performance
              </button>
              <button className="w-full border border-gray-300 text-gray-700 rounded-lg py-3 px-4 font-medium hover:bg-gray-50 transition-colors">
                Upload Recording
              </button>
              <button className="w-full border border-gray-300 text-gray-700 rounded-lg py-3 px-4 font-medium hover:bg-gray-50 transition-colors">
                View Analytics
              </button>
            </div>
          </div>

          {/* Recent Performances */}
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Performances</h3>
            <div className="space-y-3">
              {recentPerformances.map((performance) => (
                <div key={performance.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{performance.song}</p>
                    <p className="text-sm text-gray-500">{performance.date}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-gray-900">★ {performance.rating}</p>
                    <p className="text-sm text-gray-500">{performance.duration}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Performance Chart Placeholder */}
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Performance Trends</h3>
          <div className="h-64 bg-gray-100 rounded-lg flex items-center justify-center">
            <p className="text-gray-500">Chart visualization will be implemented here</p>
          </div>
        </div>
      </div>
    </div>
  );
} 