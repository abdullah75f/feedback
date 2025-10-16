import { useState, useEffect, useRef } from 'react';
import { getDashboardStats, getAvailableTerritories } from '../../../api/api';
import UserMenu from '../../common/UserMenu';
import logo from '../../../assets/Round Logo.png';

interface DashboardStats {
  total_shows: number;
  total_shows_period: string;
  cumulative_royalties: number;
  cumulative_currency: string;
  top_earner_work: string | null;
  top_earner_amount: number | null;
}

interface MonthlyRoyalty {
  month: string;
  year: number;
  amount: number;
}

interface TerritoryRoyalty {
  territory: string;
  amount: number;
  percentage: number;
  shows_count: number;
}

interface SongRoyalty {
  song_title: string;
  artist: string;
  amount: number;
  performances_count: number;
}

interface DashboardData {
  stats: DashboardStats;
  monthly_royalties: MonthlyRoyalty[];
  royalties_by_territory: TerritoryRoyalty[];
  royalties_by_song: SongRoyalty[];
}

export const DashboardPage = () => {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedTerritory, setSelectedTerritory] = useState('All Territories');
  const [territories, setTerritories] = useState<string[]>(['All Territories']);
  const [activeView, setActiveView] = useState<'territory' | 'songs'>('territory');
  const [userInfo, setUserInfo] = useState<{ fullName: string; ipi: string; userId: string }>({ 
    fullName: '', 
    ipi: '', 
    userId: '' 
  });
  
  // Refs for date inputs to force clear
  const startDateRef = useRef<HTMLInputElement>(null);
  const endDateRef = useRef<HTMLInputElement>(null);

  // Load user info from token
  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setUserInfo({
          fullName: payload.full_name || 'User',
          ipi: payload.ipi_number || 'N/A',
          userId: payload.user_id || ''
        });
      } catch (error) {
        console.error('Error loading user info:', error);
      }
    }
  }, []);

  // Load territories
  useEffect(() => {
    const loadTerritories = async () => {
      try {
        const response = await getAvailableTerritories();
        if (response.ok) {
          setTerritories(response.data);
        }
      } catch (error) {
        console.error('Error loading territories:', error);
      }
    };
    loadTerritories();
  }, []);

  // Load dashboard data
  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const response = await getDashboardStats(startDate, endDate, selectedTerritory);
      if (response.ok) {
        setDashboardData(response.data);
      } else {
        console.error('Failed to load dashboard data');
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
      setIsInitialLoad(false);
    }
  };

  // Load dashboard data on mount
  useEffect(() => {
    loadDashboardData();
  }, []);

  // Only show full-screen loading on initial page load
  if (loading && isInitialLoad) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!dashboardData) {
    return (
      <div className="p-8 text-center">
        <p className="text-gray-500">No data available</p>
      </div>
    );
  }

  const { stats, monthly_royalties, royalties_by_territory, royalties_by_song } = dashboardData;

  // Filter monthly royalties to show only latest year when no filters are applied
  const displayMonthlyRoyalties = (() => {
    if (!monthly_royalties || monthly_royalties.length === 0) {
      return [];
    }

    // If date filters are applied, show all data from the filtered range
    if (startDate || endDate) {
      return monthly_royalties;
    }

    // If no filters applied, show only the latest year
    const latestYear = Math.max(...monthly_royalties.map(m => m.year));
    return monthly_royalties.filter(m => m.year === latestYear);
  })();

  // Calculate max value for chart scaling using filtered data
  const maxMonthlyRoyalty = Math.max(...displayMonthlyRoyalties.map(m => m.amount), 0);

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
        {/* Header */}
      <header className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-200 bg-white sticky top-0 z-10">
        <div className="flex items-center gap-2 sm:gap-3">
          <img src={logo} alt="Feedback Logo" className="w-8 h-8 sm:w-10 sm:h-10" />
            <div>
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
              </svg>
              <h1 className="text-base sm:text-xl font-bold text-gray-900">Dashboard</h1>
            </div>
            <p className="text-xs text-gray-500 ml-7 sm:ml-8 hidden sm:block">Overview of your music performance and earnings</p>
          </div>
        </div>
        
        {/* User Info and Menu */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex flex-col text-right">
            <p className="text-xs sm:text-sm font-semibold text-gray-900">{userInfo.fullName}</p>
            <p className="text-xs text-gray-500">IPI: {userInfo.ipi}</p>
          </div>
          
          {/* User Menu */}
          <UserMenu currentUserId={userInfo.userId} />
        </div>
      </header>

      {/* Filters - Mobile First */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 md:px-6 md:py-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-6">
          {/* Date Filters */}
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <span className="text-xs md:text-sm font-medium text-gray-700">Period:</span>
            <div className="flex items-center gap-2">
              <input
                ref={startDateRef}
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="flex-1 md:flex-none px-2 md:px-3 py-1.5 md:py-2 border border-gray-300 rounded-md text-xs md:text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Start"
              />
              <span className="text-xs md:text-sm text-gray-500">to</span>
              <input
                ref={endDateRef}
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="flex-1 md:flex-none px-2 md:px-3 py-1.5 md:py-2 border border-gray-300 rounded-md text-xs md:text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Finish"
              />
            </div>
          </div>
          
          {/* Filter Buttons - Clear on Left, Apply on Right */}
          <div className="flex gap-2">
            <button
              onClick={async () => {
                // Force clear the input fields
                if (startDateRef.current) startDateRef.current.value = '';
                if (endDateRef.current) endDateRef.current.value = '';
                
                // Clear state
                setStartDate('');
                setEndDate('');
                setSelectedTerritory('All Territories');
                
                // Reload with cleared filters immediately
                try {
                  setLoading(true);
                  const response = await getDashboardStats('', '', 'All Territories');
                  if (response.ok) {
                    setDashboardData(response.data);
                  }
                } catch (error) {
                  console.error('Error loading dashboard data:', error);
                } finally {
                  setLoading(false);
                }
              }}
              className="px-4 py-2 bg-gray-100 text-gray-700 text-xs md:text-sm font-medium rounded-md hover:bg-gray-200 transition-colors border border-gray-300"
            >
              Clear Filters
            </button>
            <button
              onClick={loadDashboardData}
              className="px-4 py-2 bg-blue-600 text-white text-xs md:text-sm font-medium rounded-md hover:bg-blue-700 transition-colors"
            >
              Apply Filters
            </button>
          </div>
          
          {/* Territory Filter */}
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <span className="text-xs md:text-sm font-medium text-gray-700">Territory:</span>
            <select
              value={selectedTerritory}
              onChange={(e) => setSelectedTerritory(e.target.value)}
              className="w-full md:w-auto px-2 md:px-3 py-1.5 md:py-2 border border-gray-300 rounded-md text-xs md:text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              {territories.map((territory) => (
                <option key={territory} value={territory}>
                  {territory}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Stats Cards - Mobile First */}
      <div className="px-4 py-4 md:px-6 md:py-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-6 mb-4 md:mb-6">
          {/* Total Shows Card */}
          <div className="bg-white rounded-lg p-4 md:p-6 border-l-4 border-blue-600 shadow-sm">
            <div className="flex items-center gap-2 md:gap-3 mb-2">
              <svg className="w-6 h-6 md:w-8 md:h-8 text-blue-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="text-sm md:text-base text-gray-600 font-medium">Total Shows</span>
            </div>
            <p className="text-3xl md:text-4xl font-bold text-blue-600 mb-1">{stats.total_shows}</p>
            <p className="text-xs md:text-sm text-gray-500">{stats.total_shows_period}</p>
          </div>

          {/* Cumulative Royalties Card */}
          <div className="bg-white rounded-lg p-4 md:p-6 border-l-4 border-green-600 shadow-sm">
            <div className="flex items-center gap-2 md:gap-3 mb-2">
              <svg className="w-6 h-6 md:w-8 md:h-8 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-sm md:text-base text-gray-600 font-medium">Cumulative Royalties</span>
            </div>
            <div className="flex items-baseline gap-1 md:gap-2">
              <span className="text-xl md:text-2xl font-semibold text-green-600">£</span>
              <p className="text-3xl md:text-4xl font-bold text-green-600">{stats.cumulative_royalties.toLocaleString()}</p>
            </div>
            <p className="text-xs md:text-sm text-gray-500">Total earned</p>
          </div>

          {/* Top Earner Card */}
          <div className="bg-white rounded-lg p-4 md:p-6 border-l-4 border-purple-600 shadow-sm">
            <div className="flex items-center gap-2 md:gap-3 mb-2">
              <svg className="w-6 h-6 md:w-8 md:h-8 text-purple-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
              </svg>
              <span className="text-sm md:text-base text-gray-600 font-medium">Top Earner</span>
            </div>
            <p className="text-xl md:text-2xl font-bold text-purple-600 mb-1 truncate">
              {stats.top_earner_work || 'N/A'}
            </p>
            <p className="text-xs md:text-sm text-gray-500">
              £{stats.top_earner_amount?.toLocaleString() || '0'} earned
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 md:gap-6">
          {/* Royalties Generated Chart - Mobile Optimized */}
          <div className="lg:col-span-2 bg-white rounded-lg p-4 md:p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4 md:mb-6">
              <svg className="w-5 h-5 md:w-6 md:h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
              <h3 className="text-base md:text-lg font-semibold text-gray-900">Royalties Generated</h3>
            </div>
            
            {/* Chart - Mobile: show last 6, Desktop: show last 8 */}
            {displayMonthlyRoyalties.length > 0 && maxMonthlyRoyalty > 0 ? (
              <div className="h-48 md:h-64 flex items-end justify-between gap-1 md:gap-2 overflow-x-auto">
                {displayMonthlyRoyalties.slice(-6).map((data, index) => {
                  const height = maxMonthlyRoyalty > 0 ? (data.amount / maxMonthlyRoyalty) * 100 : 0;
                  return (
                    <div key={index} className="flex-1 flex flex-col items-center min-w-[40px] md:min-w-0">
                      <div className="w-full flex items-end justify-center mb-1 md:mb-2" style={{ height: '160px' }}>
                        <div
                          className="w-full bg-blue-500 rounded-t hover:bg-blue-600 transition-colors relative group"
                          style={{ height: `${height}%`, minHeight: data.amount > 0 ? '20px' : '0' }}
                        >
                          {/* Tooltip positioned inside the chart area */}
                          <div className="absolute top-2 left-1/2 transform -translate-x-1/2 bg-gray-100 text-gray-900 px-2 py-1.5 rounded text-[10px] md:text-xs opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10 shadow-md border">
                            <div className="text-center">
                              <div className="font-medium">{data.month}</div>
                              <div className="text-gray-600">Royalties £{data.amount.toFixed(2)}</div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] md:text-xs text-gray-600 mt-1">{data.month}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-48 md:h-64 flex flex-col items-center justify-center text-center px-4">
                <div className="w-16 h-16 md:w-20 md:h-20 bg-gray-100 rounded-full flex items-center justify-center mb-3 md:mb-4">
                  <svg className="w-8 h-8 md:w-10 md:h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                </div>
                <h4 className="text-sm md:text-base font-semibold text-gray-900 mb-1 md:mb-2">No royalty data yet</h4>
                <p className="text-xs md:text-sm text-gray-500 max-w-xs">
                  Upload your performances and track your shows to start seeing royalty analytics here.
                </p>
              </div>
            )}
          </div>

          {/* Revenue by Territory/Songs - Mobile Optimized */}
          <div className="bg-white rounded-lg p-4 md:p-6 shadow-sm">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between mb-4 md:mb-6">
              <h3 className="text-base md:text-lg font-semibold text-gray-900">
                Revenue by {activeView === 'territory' ? 'Territory' : 'Songs'}
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveView('territory')}
                  className={`flex-1 md:flex-none px-3 py-1.5 md:py-1 text-xs font-medium rounded-full transition-colors ${
                    activeView === 'territory'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  Territory
                </button>
                <button
                  onClick={() => setActiveView('songs')}
                  className={`flex-1 md:flex-none px-3 py-1.5 md:py-1 text-xs font-medium rounded-full transition-colors ${
                    activeView === 'songs'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  Songs
                </button>
              </div>
            </div>

            {activeView === 'territory' ? (
              royalties_by_territory.length > 0 ? (
                <div className="space-y-3 md:space-y-4">
                  {/* Donut Chart - Mobile Optimized */}
                  <div className="flex justify-center mb-3 md:mb-4">
                    <div className="relative w-32 h-32 md:w-40 md:h-40 group">
                      <svg viewBox="0 0 100 100" className="transform -rotate-90">
                        {royalties_by_territory.slice(0, 3).map((territory, index) => {
                          const colors = ['#8B5CF6', '#06B6D4', '#10B981'];
                          const radius = 40;
                          const circumference = 2 * Math.PI * radius; // 251.33
                          
                          // Calculate the length of this segment based on percentage
                          const segmentLength = (territory.percentage / 100) * circumference;
                          
                          // Calculate offset (sum of all previous segments)
                          const offset = royalties_by_territory
                            .slice(0, index)
                            .reduce((acc, t) => acc + (t.percentage / 100) * circumference, 0);
                          
                          return (
                            <g key={index} className="cursor-pointer group/segment">
                              <title>{`${territory.territory}: £${territory.amount.toLocaleString()} (${territory.percentage.toFixed(1)}%)`}</title>
                              <circle
                                cx="50"
                                cy="50"
                                r={radius}
                                fill="none"
                                stroke={colors[index]}
                                strokeWidth="20"
                                strokeDasharray={`${segmentLength} ${circumference}`}
                                strokeDashoffset={-offset}
                                className="transition-all duration-200 group-hover/segment:stroke-[22] group-hover/segment:opacity-90"
                                style={{ filter: 'drop-shadow(0 0 0 transparent)' }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.filter = 'drop-shadow(0 0 4px rgba(0,0,0,0.3))';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.filter = 'drop-shadow(0 0 0 transparent)';
                                }}
                              />
                            </g>
                          );
                        })}
                      </svg>
                      {/* Center label */}
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="text-center">
                          <p className="text-xs md:text-sm font-bold text-gray-700">Total</p>
                          <p className="text-sm md:text-base font-semibold text-gray-900">
                            £{royalties_by_territory.reduce((sum, t) => sum + t.amount, 0).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                  {royalties_by_territory.slice(0, 5).map((territory, index) => {
                    const colors = ['bg-purple-500', 'bg-cyan-500', 'bg-green-500', 'bg-yellow-500', 'bg-red-500'];
                    return (
                      <div key={index} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <div className={`w-2.5 h-2.5 md:w-3 md:h-3 rounded-full ${colors[index]} flex-shrink-0`}></div>
                          <span className="text-xs md:text-sm text-gray-700 truncate">{territory.territory}</span>
                        </div>
                        <span className="text-xs md:text-sm font-semibold text-gray-900 flex-shrink-0">
                          £{territory.amount.toLocaleString()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-8 md:py-12 px-4">
                  <div className="w-12 h-12 md:w-16 md:h-16 bg-gray-100 rounded-full flex items-center justify-center mb-3">
                    <svg className="w-6 h-6 md:w-8 md:h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <h4 className="text-sm md:text-base font-semibold text-gray-900 mb-1">No territory data</h4>
                  <p className="text-xs md:text-sm text-gray-500">
                    Start performing to see revenue by territory
                  </p>
                </div>
              )
            ) : (
              royalties_by_song.length > 0 ? (
                <div className="space-y-2 md:space-y-3">
                  {royalties_by_song.slice(0, 6).map((song, index) => (
                    <div key={index} className="border-b border-gray-100 pb-2 last:border-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs md:text-sm font-medium text-gray-900 truncate">{song.song_title}</p>
                          <p className="text-[10px] md:text-xs text-gray-500 truncate">{song.artist}</p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-xs md:text-sm font-semibold text-gray-900">£{song.amount.toFixed(2)}</p>
                          <p className="text-[10px] md:text-xs text-gray-500">{song.performances_count} shows</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-8 md:py-12 px-4">
                  <div className="w-12 h-12 md:w-16 md:h-16 bg-gray-100 rounded-full flex items-center justify-center mb-3">
                    <svg className="w-6 h-6 md:w-8 md:h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                    </svg>
                  </div>
                  <h4 className="text-sm md:text-base font-semibold text-gray-900 mb-1">No song data</h4>
                  <p className="text-xs md:text-sm text-gray-500">
                    Upload and perform songs to see your top earners
                  </p>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
