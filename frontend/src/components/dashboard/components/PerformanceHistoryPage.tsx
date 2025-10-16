import { useState, useEffect, useRef } from 'react';
import { getPerformanceHistory } from '../../../api/api';
import UserMenu from '../../common/UserMenu';
import logo from '../../../assets/Round Logo.png';

interface WriterPublisherSplit {
  name: string;
  role: 'Writer' | 'Publisher';
  percentage: number;
  amount: number;
}

interface SongDetail {
  id: string;
  title: string;
  iswc: string | null;
  duration: string | null;
  performances_count: number;
  royalty_amount: number;
  splits: WriterPublisherSplit[] | null;
}

interface PerformanceData {
  id: string;
  date: string;
  venue_name: string;
  location: string;
  country: string;
  songs_count: number;
  total_royalty: number;
  songs: SongDetail[];
}

interface PerformanceHistoryStats {
  total_performances: number;
  unique_songs: number;
  total_royalties: number;
  most_played_song: {
    title: string;
    count: number;
  } | null;
}

interface PerformanceHistoryResponse {
  stats: PerformanceHistoryStats;
  performances: PerformanceData[];
}

export const PerformanceHistoryPage = () => {
  const [historyData, setHistoryData] = useState<PerformanceHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedPerformance, setExpandedPerformance] = useState<string | null>(null);
  const [expandedSong, setExpandedSong] = useState<string | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [userInfo, setUserInfo] = useState<{ fullName: string; ipi: string; userId: string }>({ 
    fullName: '', 
    ipi: '', 
    userId: '' 
  });
  
  // Refs for date inputs to force clear
  const startDateRef = useRef<HTMLInputElement>(null);
  const endDateRef = useRef<HTMLInputElement>(null);

  // Load current user info on component mount
  useEffect(() => {
    const loadUserInfo = async () => {
      try {
        const token = localStorage.getItem('access_token');
        if (token) {
          const payload = JSON.parse(atob(token.split('.')[1]));
          setCurrentUserId(payload.user_id);
          setUserInfo({
            fullName: payload.full_name || 'User',
            ipi: payload.ipi_number || 'N/A',
            userId: payload.user_id || ''
          });
        }
      } catch (error) {
        console.error('Error loading user info:', error);
      }
    };
    loadUserInfo();
  }, []);

  // Load performance history
  const loadPerformanceHistory = async () => {
    try {
      setLoading(true);
      const response = await getPerformanceHistory(startDate, endDate);
      console.log('📊 Performance history response:', response);
      if (response.ok) {
        console.log('✅ Performance data:', response.data);
        setHistoryData(response.data);
      } else {
        console.error('❌ Failed to load performance history:', response);
      }
    } catch (error) {
      console.error('❌ Error loading performance history:', error);
    } finally {
      setLoading(false);
    }
  };

  // Load performance history on initial mount only
  useEffect(() => {
    loadPerformanceHistory();
  }, []); // Empty dependency array - only runs on mount

  const togglePerformance = (performanceId: string) => {
    setExpandedPerformance(expandedPerformance === performanceId ? null : performanceId);
    setExpandedSong(null); // Close any open song when switching performances
  };

  const toggleSong = (songId: string) => {
    setExpandedSong(expandedSong === songId ? null : songId);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!historyData || !historyData.stats || !historyData.performances) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <p className="text-center text-gray-500">No performance history available</p>
      </div>
    );
  }

  const { stats, performances } = historyData;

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
              <h1 className="text-base sm:text-xl font-bold text-gray-900">Performance History</h1>
            </div>
            <p className="text-xs text-gray-500 ml-7 sm:ml-8 hidden sm:block">Track your music performance and royalty data</p>
          </div>
        </div>
        
        {/* User Info and Menu */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex flex-col text-right max-w-[120px] sm:max-w-none">
            <p className="text-xs sm:text-sm font-semibold text-gray-900 truncate">{userInfo.fullName}</p>
            <p className="text-[10px] sm:text-xs text-gray-500 truncate whitespace-nowrap">IPI: {userInfo.ipi}</p>
          </div>
          
          {/* User Menu */}
          <UserMenu currentUserId={currentUserId} />
        </div>
      </header>

      {/* Summary Cards */}
      <div className="px-4 sm:px-6 py-4 sm:py-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4 sm:mb-6">
          {/* Total Performances Card */}
          <div className="bg-white rounded-lg p-4 sm:p-5 border-l-4 border-blue-500 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <svg className="w-4 h-4 sm:w-5 sm:h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
              <span className="text-xs sm:text-sm text-gray-600 font-medium">Total Performances</span>
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-blue-600">{stats.total_performances}</p>
            <p className="text-xs text-gray-500 mt-1">This period</p>
          </div>

          {/* Unique Songs Card */}
          <div className="bg-white rounded-lg p-4 sm:p-5 border-l-4 border-green-500 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <svg className="w-4 h-4 sm:w-5 sm:h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
              </svg>
              <span className="text-xs sm:text-sm text-gray-600 font-medium">Unique Songs</span>
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-green-600">{stats.unique_songs}</p>
            <p className="text-xs text-gray-500 mt-1">In catalog</p>
          </div>

          {/* Royalties Generated Card */}
          <div className="bg-white rounded-lg p-4 sm:p-5 border-l-4 border-yellow-500 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <svg className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-xs sm:text-sm text-gray-600 font-medium">Royalties Generated</span>
            </div>
            <div className="flex items-baseline gap-1">
              <p className="text-2xl sm:text-3xl font-bold text-yellow-600">£{stats.total_royalties.toFixed(2)}</p>
            </div>
            <p className="text-xs text-gray-500 mt-1">Total earnings</p>
          </div>

          {/* Most Played Song Card */}
          <div className="bg-white rounded-lg p-4 sm:p-5 border-l-4 border-purple-500 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <svg className="w-4 h-4 sm:w-5 sm:h-5 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
              </svg>
              <span className="text-xs sm:text-sm text-gray-600 font-medium">Most Played Song</span>
            </div>
            <p className="text-base sm:text-lg font-bold text-purple-600 truncate">
              {stats.most_played_song?.title || 'N/A'}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {stats.most_played_song?.count || 0} {stats.most_played_song?.count === 1 ? 'performance' : 'performances'}
            </p>
          </div>
        </div>

        {/* Filter Section */}
        <div className="bg-white rounded-lg p-3 sm:p-4 shadow-sm mb-4 sm:mb-6">
          <div className="flex items-center gap-2 mb-2 sm:mb-3">
            <svg className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
            <h3 className="text-sm sm:text-base font-semibold text-gray-900">Filter Performance Data</h3>
          </div>
          <p className="text-xs sm:text-sm text-gray-500 mb-3 sm:mb-4">Select a date range to filter performance history</p>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full">
              <label className="text-xs sm:text-sm font-medium text-gray-700">Period:</label>
              <div className="flex items-center gap-2 flex-1">
                <input
                  ref={startDateRef}
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="flex-1 px-2 sm:px-3 py-1.5 sm:py-2 border border-gray-300 rounded-md text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Start"
                />
                <span className="text-xs sm:text-sm text-gray-500">to</span>
                <input
                  ref={endDateRef}
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="flex-1 px-2 sm:px-3 py-1.5 sm:py-2 border border-gray-300 rounded-md text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Finish"
                />
              </div>
            </div>
            
            {/* Filter Buttons - Clear on Left, Apply on Right */}
            <div className="flex gap-2 mt-3 sm:mt-4">
              <button
                onClick={async () => {
                  // Force clear the input fields
                  if (startDateRef.current) startDateRef.current.value = '';
                  if (endDateRef.current) endDateRef.current.value = '';
                  
                  // Clear state
                  setStartDate('');
                  setEndDate('');
                  
                  // Wait for state to update, then reload with cleared filters
                  setTimeout(async () => {
                    try {
                      setLoading(true);
                      const response = await getPerformanceHistory('', '');
                      if (response.ok) {
                        setHistoryData(response.data);
                      }
                    } catch (error) {
                      console.error('Error loading performance history:', error);
                    } finally {
                      setLoading(false);
                    }
                  }, 0);
                }}
                className="px-3 sm:px-4 py-1.5 sm:py-2 bg-gray-100 text-gray-700 text-xs sm:text-sm font-medium rounded-md hover:bg-gray-200 transition-colors border border-gray-300"
              >
                Clear Filters
              </button>
              <button
                onClick={loadPerformanceHistory}
                className="px-3 sm:px-4 py-1.5 sm:py-2 bg-blue-600 text-white text-xs sm:text-sm font-medium rounded-md hover:bg-blue-700 transition-colors"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>

        {/* Performance History List */}
        <div className="bg-white rounded-lg shadow-sm">
          <div className="flex items-center gap-2 p-3 sm:p-4 border-b border-gray-200">
            <svg className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
            </svg>
            <h3 className="text-base sm:text-lg font-semibold text-gray-900">Performance History</h3>
          </div>

          <div className="divide-y divide-gray-100">
            {performances.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 sm:py-16 px-4">
                <svg className="w-16 h-16 sm:w-20 sm:h-20 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                </svg>
                <h3 className="text-base sm:text-lg font-semibold text-gray-700 mb-2">No performances found</h3>
                <p className="text-sm text-gray-500 text-center max-w-sm mb-4">
                  {startDate || endDate 
                    ? 'No performances found for the selected period. Try adjusting your filters.'
                    : 'You haven\'t recorded any performances yet. Start by tracking your first set!'}
                </p>
                <button
                  onClick={() => window.location.href = '/dashboard?tab=track'}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Start Recording
                </button>
              </div>
            ) : (
              performances.map((performance) => (
                <div key={performance.id}>
                  {/* Performance Row - Mobile First */}
                  <div
                    onClick={() => togglePerformance(performance.id)}
                    className="p-3 sm:p-4 hover:bg-gray-50 cursor-pointer transition-colors"
                  >
                    <div className="flex items-start gap-2 sm:gap-4">
                      {/* Expand Button */}
                      <button className="text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0 pt-1">
                        <svg
                          className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform ${expandedPerformance === performance.id ? 'rotate-90' : ''}`}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                      
                      {/* Content - Stack on Mobile, Grid on Desktop */}
                      <div className="flex-1 min-w-0">
                        {/* Mobile: Vertical Stack */}
                        <div className="flex flex-col gap-2 sm:hidden">
                          {/* Date */}
                          <div className="flex items-center gap-2">
                            <svg className="w-4 h-4 text-blue-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            <span className="text-sm font-medium text-gray-900">{performance.date}</span>
                          </div>
                          {/* Venue */}
                          <div className="flex items-center gap-2">
                            <svg className="w-4 h-4 text-purple-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                            <span className="text-sm text-gray-700 truncate">{performance.venue_name}</span>
                          </div>
                          {/* Country */}
                          <div className="flex items-center gap-2">
                            <svg className="w-4 h-4 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span className="text-sm text-gray-700">{performance.country}</span>
                          </div>
                        </div>
                        
                        {/* Desktop: Grid Layout */}
                        <div className="hidden sm:grid sm:grid-cols-3 gap-4 lg:gap-6">
                          {/* Date */}
                          <div className="flex items-center gap-2">
                            <svg className="w-5 h-5 text-blue-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            <span className="text-base font-medium text-gray-900">{performance.date}</span>
                          </div>
                          {/* Venue */}
                          <div className="flex items-center gap-2">
                            <svg className="w-5 h-5 text-purple-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                            <span className="text-base text-gray-700 truncate">{performance.venue_name}</span>
                          </div>
                          {/* Country */}
                          <div className="flex items-center gap-2">
                            <svg className="w-5 h-5 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span className="text-base text-gray-700">{performance.country}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Songs List */}
                  {expandedPerformance === performance.id && (
                    <div className="bg-gray-50 px-3 sm:px-6 py-3 sm:py-4">
                      <div className="mb-3 text-xs sm:text-sm font-semibold text-gray-600 uppercase tracking-wide">
                        Songs ({performance.songs_count})
                      </div>
                      {performance.songs.map((song) => (
                        <div key={song.id} className="mb-2 last:mb-0">
                          {/* Song Row - Mobile First */}
                          <div
                            onClick={() => toggleSong(song.id)}
                            className="bg-white rounded-lg hover:bg-gray-100 cursor-pointer transition-colors overflow-hidden"
                          >
                            <div className="p-3 sm:p-4">
                              <div className="flex items-start gap-2 sm:gap-3">
                                {/* Expand Button */}
                                <button className="text-gray-400 hover:text-gray-600 flex-shrink-0 pt-1">
                                  <svg
                                    className={`w-3 h-3 sm:w-4 sm:h-4 transition-transform ${expandedSong === song.id ? 'rotate-90' : ''}`}
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                  </svg>
                                </button>
                                
                                {/* Song Icon */}
                                <svg className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                                </svg>
                                
                                {/* Song Info */}
                                <div className="flex-1 min-w-0">
                                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
                                    <span className="text-sm sm:text-base font-medium text-gray-900 truncate">{song.title}</span>
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs text-gray-500">Payment:</span>
                                      <span className="text-sm sm:text-base font-semibold text-green-600 whitespace-nowrap">
                                        £{song.royalty_amount.toFixed(2)}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Expanded Writer & Publisher Splits */}
                          {expandedSong === song.id && (
                            <div className="mt-2 ml-5 sm:ml-12 mr-0 sm:mr-0 p-3 sm:p-4 bg-white rounded-lg border border-gray-200 shadow-sm">
                              <h4 className="text-xs sm:text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">
                                Writer & Publisher Splits
                              </h4>
                              <div className="space-y-2">
                                {/* Placeholder splits with "X" values */}
                                {[
                                  { name: 'Writer 1', role: 'Writer' },
                                  { name: 'Writer 2', role: 'Writer' },
                                  { name: 'Publisher 1', role: 'Publisher' }
                                ].map((split, index) => (
                                  <div key={index} className="p-2 sm:p-3 hover:bg-gray-50 rounded transition-colors">
                                    <div className="flex items-start sm:items-center justify-between gap-3">
                                      {/* Left Side - Name & Role */}
                                      <div className="flex items-center gap-2 flex-1 min-w-0">
                                        <div className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full flex-shrink-0 ${split.role === 'Writer' ? 'bg-blue-500' : 'bg-green-500'}`}></div>
                                        <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2 min-w-0">
                                          <span className="text-sm sm:text-base font-medium text-gray-900 truncate">{split.name}</span>
                                          <span className="text-xs text-gray-500">({split.role})</span>
                                        </div>
                                      </div>
                                      {/* Right Side - Percentage & Amount */}
                                      <div className="flex items-center gap-3 flex-shrink-0">
                                        <span className="text-xs sm:text-sm font-medium text-gray-700 bg-gray-100 px-2 py-1 rounded">X%</span>
                                        <span className="text-sm sm:text-base font-semibold text-gray-400 min-w-[60px] text-right">
                                          £X
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                              <div className="mt-3 pt-3 border-t border-gray-200">
                                <p className="text-xs text-gray-500 italic flex items-start gap-2">
                                  <svg className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                  </svg>
                                  <span>Split data will be available once connected to your PRO</span>
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PerformanceHistoryPage;

