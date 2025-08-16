import React, { useState, useEffect } from 'react';
import DashboardSummary from './DashboardSummary';
import PerformanceHistoryTable from './PerformanceHistoryTable';
import BottomNavigation from './BottomNavigation';
import type { DashboardSummary as DashboardSummaryType, PerformanceHistoryItem } from '../types';
import { getDashboardSummary, getPerformanceHistory } from '../../../api/api';

const DashboardPage: React.FC = () => {
  const [summary, setSummary] = useState<DashboardSummaryType | null>(null);
  const [performances, setPerformances] = useState<PerformanceHistoryItem[]>([]);
  const [isLoadingSummary, setIsLoadingSummary] = useState(true);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setError(null);
      setIsLoadingSummary(true);
      setIsLoadingHistory(true);
      
      // Load summary and history in parallel, but handle each independently
      const summaryPromise = getDashboardSummary().catch(err => {
        console.error('Failed to load dashboard summary:', err);
        return null; // Return null instead of throwing
      });
      
      const historyPromise = getPerformanceHistory().catch(err => {
        console.error('Failed to load performance history:', err);
        return []; // Return empty array instead of throwing
      });
      
      const [summaryData, historyData] = await Promise.all([summaryPromise, historyPromise]);
      
      setSummary(summaryData);
      setPerformances(historyData || []);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      setError('Failed to load dashboard data. Please try again.');
    } finally {
      setIsLoadingSummary(false);
      setIsLoadingHistory(false);
    }
  };

  const handleRefresh = () => {
    loadDashboardData();
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6 pb-20">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
              <p className="mt-2 text-gray-600">
                Track your performances, royalties, and performance history
              </p>
            </div>
            <button
              onClick={handleRefresh}
              disabled={isLoadingSummary || isLoadingHistory}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh
            </button>
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Error loading dashboard</h3>
                <p className="mt-1 text-sm text-red-700">{error}</p>
              </div>
            </div>
          </div>
        )}

        {/* Summary Stats */}
        <DashboardSummary 
          summary={summary} 
          isLoading={isLoadingSummary} 
        />

        {/* Performance History */}
        <PerformanceHistoryTable 
          performances={performances} 
          isLoading={isLoadingHistory} 
        />
      </div>
      <BottomNavigation />
    </div>
  );
};

export default DashboardPage;
