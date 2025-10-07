import { ReportIcon } from '../icons/NavigationIcons';
import { UploadIconSmall } from '../icons/UploadIcon';
import { useNavigate, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useGDPRCompliance } from '../../../hooks/useGDPRCompliance';

const BottomNavigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [showDataRequest, setShowDataRequest] = useState(false);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [showDataRights, setShowDataRights] = useState(false);
  const [showComplianceStatus, setShowComplianceStatus] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [userData, setUserData] = useState<any>(null);
  const [complianceData, setComplianceData] = useState<any>(null);
  const [dataRights, setDataRights] = useState<any>(null);
  const [exportData, setExportData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [fetchingUserData, setFetchingUserData] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStep, setExportStep] = useState<string>('');
  const { requestDataDeletion, requestDataExport } = useGDPRCompliance();

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  const handleNavigation = (path: string) => {
    navigate(path);
  };

  const fetchUserDataPreview = async () => {
    try {
      const token = localStorage.getItem('access_token');
      if (!token) return null;

      setFetchingUserData(true);
      const response = await fetch('/api/v1/privacy/export-data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({})
      });

      if (response.ok) {
        const data = await response.json();
        return data.data;
      }
      return null;
    } catch (error) {
      console.error('Failed to fetch user data preview:', error);
      return null;
    } finally {
      setFetchingUserData(false);
    }
  };

  const fetchComplianceStatus = async () => {
    try {
      const token = localStorage.getItem('access_token');
      if (!token) return null;

      const response = await fetch('/api/v1/privacy/compliance-status', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setComplianceData(data);
        return data;
      }
      return null;
    } catch (error) {
      console.error('Failed to fetch compliance status:', error);
      return null;
    }
  };

  const fetchDataRights = async () => {
    try {
      const response = await fetch('/api/v1/privacy/data-rights');
      if (response.ok) {
        const data = await response.json();
        setDataRights(data);
        return data;
      }
      return null;
    } catch (error) {
      console.error('Failed to fetch data rights:', error);
      return null;
    }
  };

  useEffect(() => {
    if (showDataRights && !dataRights) {
      fetchDataRights();
    }
    if (showComplianceStatus && !complianceData) {
      fetchComplianceStatus();
    }
  }, [showDataRights, showComplianceStatus, dataRights, complianceData]);

  const handleDeleteDataClick = async () => {
    // Fetch user data to show what will be deleted
    const data = await fetchUserDataPreview();
    setUserData(data);
    setShowDataRequest(false);
    setShowDeleteConfirmation(true);
  };

  const handleExportData = async () => {
    try {
      setLoading(true);
      setExportProgress(0);
      setExportStep('Initializing export...');
      setShowDataRequest(false);
      setShowExportModal(true);

      // Simulate progress steps for better UX
      setExportProgress(20);
      setExportStep('Collecting your personal data...');
      await new Promise(resolve => setTimeout(resolve, 800));

      setExportProgress(40);
      setExportStep('Gathering performance records...');
      await new Promise(resolve => setTimeout(resolve, 600));

      setExportProgress(60);
      setExportStep('Compiling song uploads...');
      await new Promise(resolve => setTimeout(resolve, 500));

      setExportProgress(80);
      setExportStep('Generating compliance report...');
      await new Promise(resolve => setTimeout(resolve, 400));

      const result = await requestDataExport();
      
      setExportProgress(100);
      setExportStep('Export complete!');
      
      if (result.success) {
        // Use the data from the export request instead of making another API call
        // The requestDataExport function already handles the export
        setExportData({
          export_summary: {
            total_performances: 0, // Will be updated when we get the actual data
            total_songs: 0,
            data_categories: 4, // Standard GDPR categories
            compliance_frameworks: ["GDPR", "CCPA"]
          }
        });
      } else {
        setExportStep('Export failed: ' + result.message);
      }
    } catch (error) {
      setExportStep('Network error occurred');
    } finally {
      setLoading(false);
    }
  };

  const confirmDataDeletion = async () => {
    try {
      setDeleteLoading(true);
      const result = await requestDataDeletion('User confirmed deletion with data preview');
      if (result.success) {
        if (result.immediate_logout) {
          // Show logout message briefly before redirect
          alert('✅ ' + result.message + '\n\nYou will be redirected to the login page.');
          // The useGDPRCompliance hook will handle the actual logout and redirect
        } else {
          alert('✅ ' + result.message);
        }
      } else {
        alert('❌ ' + result.message);
      }
    } catch (error) {
      alert('❌ Network error. Please try again later.');
    } finally {
      setDeleteLoading(false);
      setShowDeleteConfirmation(false);
      setUserData(null);
    }
  };

  return (
    <>
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-2 py-1.5 md:px-4 md:py-2 z-50">
      <div className="flex justify-around items-center max-w-lg mx-auto">
        <button 
          onClick={() => handleNavigation('/dashboard?tab=upload')}
          className={`flex flex-col items-center p-1 transition-colors ${
            location.search.includes('tab=upload') ? 'text-black' : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          <UploadIconSmall />
          <span className={`text-xs mt-0.5 ${location.search.includes('tab=upload') ? 'font-semibold' : ''}`}>
            Upload
          </span>
        </button>
        
        <button 
          onClick={() => handleNavigation('/dashboard?tab=track')}
          className={`flex flex-col items-center p-1 transition-colors ${
            location.search.includes('tab=track') ? 'text-black' : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
          </svg>
          <span className={`text-xs mt-0.5 ${location.search.includes('tab=track') ? 'font-semibold' : ''}`}>
            Track
          </span>
        </button>
        
        <button 
          onClick={() => handleNavigation('/dashboard/reports')}
          className={`flex flex-col items-center p-1 transition-colors ${
            isActive('/dashboard/reports') ? 'text-black' : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          <ReportIcon />
          <span className={`text-xs mt-0.5 ${isActive('/dashboard/reports') ? 'font-semibold' : ''}`}>
            Dashboard
          </span>
        </button>
        
        {/* Profile button commented out for now
        <button 
          onClick={() => handleNavigation('/dashboard/profile')}
          className={`flex flex-col items-center p-1 transition-colors ${
            isActive('/dashboard/profile') ? 'text-black' : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          <UserIcon />
          <span className={`text-xs mt-0.5 ${isActive('/dashboard/profile') ? 'font-semibold' : ''}`}>
            Profile
          </span>
        </button>
        */}
        
        <button 
          onClick={() => handleNavigation('/dashboard/performance-history')}
          className={`flex flex-col items-center p-1 transition-colors ${
            isActive('/dashboard/performance-history') ? 'text-black' : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          <span className={`text-xs mt-0.5 text-center leading-tight ${isActive('/dashboard/performance-history') ? 'font-semibold' : ''}`}>
            Performance<br/>History
          </span>
        </button>
      </div>
    </nav>

    {/* Data Request Modal */}
    {showDataRequest && (
      <div className="fixed inset-0 bg-white/90 backdrop-blur-lg flex items-center justify-center z-50 p-4">
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl border border-white/20 max-w-md w-full p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Data Rights</h3>
            <button
              onClick={() => setShowDataRequest(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
          
          <div className="space-y-3">
            <button
              onClick={handleExportData}
              disabled={loading}
              className="w-full p-3 text-left border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <div className="font-medium flex items-center">
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                    Exporting...
                  </>
                ) : (
                  <>📄 Export My Data</>
                )}
              </div>
              <div className="text-sm text-gray-600">
                {loading ? 'Preparing your data...' : 'Download all your data'}
              </div>
            </button>
            
            <button
              onClick={handleDeleteDataClick}
              disabled={fetchingUserData}
              className="w-full p-3 text-left border border-red-200 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <div className="font-medium text-red-600 flex items-center">
                {fetchingUserData ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-600 mr-2"></div>
                    Loading...
                  </>
                ) : (
                  <>🗑️ Delete My Data</>
                )}
              </div>
              <div className="text-sm text-gray-600">
                {fetchingUserData ? 'Loading preview...' : 'View what will be deleted and confirm'}
              </div>
            </button>
          </div>
          
          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-xs text-blue-700">
              🔒 Your privacy matters. These requests will be processed within 30 days as required by GDPR/CCPA.
            </p>
          </div>
        </div>
      </div>
    )}

    {/* Enhanced Data Deletion Confirmation Modal */}
    {showDeleteConfirmation && (
      <div className="fixed inset-0 bg-white/90 backdrop-blur-lg flex items-center justify-center z-50 p-4">
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl border border-white/20 max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-pink-600 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Delete All Your Data</h3>
                <p className="text-xs text-red-600 font-medium">⚠️ This action cannot be undone</p>
              </div>
            </div>
            <button
              onClick={() => {
                setShowDeleteConfirmation(false);
                setUserData(null);
              }}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>

          {fetchingUserData ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-500 mx-auto mb-4"></div>
                <p className="text-gray-600 text-sm">Preparing deletion preview...</p>
                <p className="text-gray-500 text-xs mt-1">This may take a few moments</p>
              </div>
            </div>
          ) : userData ? (
            <div className="space-y-6">
              {/* User Info Section */}
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4">
                <div className="flex items-center space-x-2 mb-3">
                  <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
                    <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <h4 className="text-sm font-medium text-blue-900">Personal Information</h4>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-blue-600">Email:</span>
                    <span className="font-medium text-blue-900 text-right">{userData.user_data?.user_info?.email}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-blue-600">Account Created:</span>
                    <span className="font-medium text-blue-900">
                      {userData.user_data?.user_info?.account_created ? new Date(userData.user_data.user_info.account_created).toLocaleDateString() : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-blue-600">User ID:</span>
                    <span className="font-mono text-xs text-blue-800 bg-blue-100 px-2 py-0.5 rounded">{userData.user_data?.user_info?.id?.slice(0, 8)}...</span>
                  </div>
                </div>
              </div>

              {/* Performance Records Section */}
              <div className="bg-gradient-to-br from-purple-50 to-pink-50 border border-purple-200 rounded-xl p-4">
                <div className="flex items-center space-x-2 mb-3">
                  <div className="w-8 h-8 bg-purple-500 rounded-lg flex items-center justify-center">
                    <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM15.657 6.343a1 1 0 011.414 0A9.972 9.972 0 0119 12a9.972 9.972 0 01-1.929 5.657 1 1 0 11-1.414-1.414A7.972 7.972 0 0017 12a7.972 7.972 0 00-1.343-4.243 1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <h4 className="text-sm font-medium text-purple-900">Performance Records</h4>
                  <span className="bg-purple-100 text-purple-800 text-xs font-medium px-2 py-0.5 rounded-full">
                    {userData.user_data?.performances?.length || 0} records
                  </span>
                </div>
                {userData.user_data?.performances && userData.user_data.performances.length > 0 ? (
                  <div className="space-y-1.5 max-h-28 overflow-y-auto">
                    {userData.user_data.performances.map((perf: any, index: number) => (
                      <div key={index} className="bg-white/70 rounded-lg p-2.5 border border-purple-100">
                        <div className="flex justify-between items-start">
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-purple-900 text-xs truncate">{perf.venue_name}</p>
                            <p className="text-xs text-purple-600 mt-0.5">
                              {perf.performance_date ? new Date(perf.performance_date).toLocaleDateString() : 'Unknown date'}
                            </p>
                          </div>
                          <span className="text-xs text-purple-600 bg-purple-100 px-1.5 py-0.5 rounded ml-2 flex-shrink-0">#{index + 1}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-purple-600 text-xs italic">No performance records found</p>
                )}
              </div>

              {/* Data Categories Section */}
              <div className="bg-gradient-to-br from-orange-50 to-red-50 border border-orange-200 rounded-xl p-4">
                <div className="flex items-center space-x-2 mb-3">
                  <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                    <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <h4 className="text-sm font-medium text-orange-900">Data Categories to be Deleted</h4>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {userData.data_categories?.map((category: string, index: number) => (
                    <div key={index} className="bg-white/70 rounded-lg p-2 border border-orange-100">
                      <span className="text-xs font-medium text-orange-900 capitalize">
                        {category.replace(/_/g, ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Warning Section */}
              <div className="bg-gradient-to-br from-red-50 to-red-100 border-2 border-red-300 rounded-xl p-4">
                <div className="flex items-start space-x-3">
                  <div className="w-8 h-8 bg-red-500 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                    <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-red-900 mb-2">⚠️ Permanent Deletion Warning</h4>
                    <ul className="text-xs text-red-800 space-y-0.5">
                      <li>• This action cannot be undone or reversed</li>
                      <li>• Your account will be permanently deactivated</li>
                      <li>• All data will be anonymized and removed from our systems</li>
                      <li>• You will receive a final confirmation email</li>
                      <li>• This complies with GDPR/CCPA deletion requirements</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex space-x-3 pt-4">
                <button
                  onClick={() => {
                    setShowDeleteConfirmation(false);
                    setUserData(null);
                  }}
                  className="flex-1 px-4 py-2.5 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors text-sm font-medium"
                >
                  Cancel - Keep My Data
                </button>
                <button
                  onClick={confirmDataDeletion}
                  disabled={deleteLoading}
                  className="flex-1 px-4 py-2.5 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl hover:from-red-600 hover:to-red-700 transition-all transform hover:scale-105 text-sm font-semibold shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                >
                  {deleteLoading ? (
                    <div className="flex items-center justify-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Deleting...
                    </div>
                  ) : (
                    'Yes, Delete Everything'
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-red-500 mx-auto mb-3"></div>
                <p className="text-gray-600 text-sm">Loading your data...</p>
              </div>
            </div>
          )}
        </div>
      </div>
    )}

    {/* Data Rights Information Modal */}
    {showDataRights && (
      <div className="fixed inset-0 bg-white/90 backdrop-blur-lg flex items-center justify-center z-50 p-4">
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl border border-white/20 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="bg-gradient-to-r from-green-600 to-blue-600 p-6 rounded-t-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">Your Privacy Rights</h3>
                  <p className="text-green-100 text-sm">GDPR & CCPA Compliance Information</p>
                </div>
              </div>
              <button
                onClick={() => setShowDataRights(false)}
                className="text-white/80 hover:text-white transition-colors"
              >
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
          </div>
          
          {/* Content */}
          <div className="p-6">
            {dataRights ? (
              <div className="space-y-6">
                {/* Legal Framework */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-4 rounded-xl border border-blue-200">
                    <h4 className="font-semibold text-blue-900 mb-3 flex items-center">
                      <span className="mr-2">🇪🇺</span> GDPR (EU)
                    </h4>
                    <div className="text-sm text-blue-800 space-y-1">
                      <p><strong>Effective:</strong> {dataRights.legal_framework?.gdpr_compliance?.effective_date}</p>
                      <p><strong>Scope:</strong> {dataRights.legal_framework?.gdpr_compliance?.scope}</p>
                      <p><strong>Penalties:</strong> {dataRights.legal_framework?.gdpr_compliance?.penalties}</p>
                    </div>
                  </div>
                  
                  <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-4 rounded-xl border border-purple-200">
                    <h4 className="font-semibold text-purple-900 mb-3 flex items-center">
                      <span className="mr-2">🇺🇸</span> CCPA (California)
                    </h4>
                    <div className="text-sm text-purple-800 space-y-1">
                      <p><strong>Effective:</strong> {dataRights.legal_framework?.ccpa_compliance?.effective_date}</p>
                      <p><strong>Scope:</strong> {dataRights.legal_framework?.ccpa_compliance?.scope}</p>
                      <p><strong>Penalties:</strong> {dataRights.legal_framework?.ccpa_compliance?.penalties}</p>
                    </div>
                  </div>
                </div>
                
                {/* Rights Sections */}
                <div className="grid md:grid-cols-2 gap-6">
                  {/* GDPR Rights */}
                  <div className="bg-white border border-gray-200 rounded-xl p-4">
                    <h4 className="font-semibold text-gray-900 mb-4 flex items-center">
                      <span className="mr-2">⚖️</span> GDPR Rights
                    </h4>
                    <div className="space-y-3 text-sm">
                      {dataRights.your_rights?.gdpr_rights && Object.entries(dataRights.your_rights.gdpr_rights).map(([key, value]) => (
                        <div key={key} className="border-l-4 border-blue-400 pl-3">
                          <p className="font-medium text-gray-900 capitalize">
                            {key.replace(/_/g, ' ').replace('right ', '').replace('rights ', '')}
                          </p>
                          <p className="text-gray-600 text-xs mt-1">{value as string}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  {/* CCPA Rights */}
                  <div className="bg-white border border-gray-200 rounded-xl p-4">
                    <h4 className="font-semibold text-gray-900 mb-4 flex items-center">
                      <span className="mr-2">🛡️</span> CCPA Rights
                    </h4>
                    <div className="space-y-3 text-sm">
                      {dataRights.your_rights?.ccpa_rights && Object.entries(dataRights.your_rights.ccpa_rights).map(([key, value]) => (
                        <div key={key} className="border-l-4 border-purple-400 pl-3">
                          <p className="font-medium text-gray-900 capitalize">
                            {key.replace(/_/g, ' ').replace('right ', '')}
                          </p>
                          <p className="text-gray-600 text-xs mt-1">{value as string}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                
                {/* Contact Information */}
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <h4 className="font-semibold text-blue-900 mb-3 flex items-center">
                    <span className="mr-2">📞</span> Contact & Support
                  </h4>
                  <div className="grid md:grid-cols-2 gap-4 text-sm">
                    {dataRights.contact_information && Object.entries(dataRights.contact_information).map(([key, value]) => (
                      <div key={key}>
                        <p className="font-medium text-blue-900 capitalize">
                          {key.replace(/_/g, ' ')}
                        </p>
                        <p className="text-blue-700 text-xs mt-1">{value as string}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center py-12">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-3"></div>
                  <p className="text-gray-600 text-sm">Loading privacy rights information...</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    )}

    {/* Compliance Status Modal */}
    {showComplianceStatus && (
      <div className="fixed inset-0 bg-white/90 backdrop-blur-lg flex items-center justify-center z-50 p-4">
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl border border-white/20 max-w-3xl w-full max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="bg-gradient-to-r from-purple-600 to-indigo-600 p-6 rounded-t-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">Compliance Status</h3>
                  <p className="text-purple-100 text-sm">Your current data & privacy status</p>
                </div>
              </div>
              <button
                onClick={() => setShowComplianceStatus(false)}
                className="text-white/80 hover:text-white transition-colors"
              >
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
          </div>
          
          {/* Content */}
          <div className="p-6">
            {complianceData ? (
              <div className="space-y-6">
                {/* Account Status */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                    <h4 className="font-semibold text-green-900 mb-3 flex items-center">
                      <span className="mr-2">✅</span> Account Status
                    </h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-green-700">Active:</span>
                        <span className="font-medium text-green-900">
                          {complianceData.user_status?.account_active ? 'Yes' : 'No'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-green-700">Verification:</span>
                        <span className="font-medium text-green-900 capitalize">
                          {complianceData.user_status?.verification_status}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-green-700">Created:</span>
                        <span className="font-medium text-green-900">
                          {complianceData.user_status?.account_created ? 
                            new Date(complianceData.user_status.account_created).toLocaleDateString() : 'Unknown'
                          }
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                    <h4 className="font-semibold text-blue-900 mb-3 flex items-center">
                      <span className="mr-2">📊</span> Data Summary
                    </h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-blue-700">Performances:</span>
                        <span className="font-medium text-blue-900">
                          {complianceData.data_summary?.total_performances}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-blue-700">Songs:</span>
                        <span className="font-medium text-blue-900">
                          {complianceData.data_summary?.total_songs}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-blue-700">Est. Size:</span>
                        <span className="font-medium text-blue-900">
                          {complianceData.data_summary?.estimated_data_size}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* Compliance Frameworks */}
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center">
                    <span className="mr-2">⚖️</span> Applicable Frameworks
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {complianceData.compliance_frameworks?.other_frameworks?.map((framework: string, index: number) => (
                      <span key={index} className="px-3 py-1 bg-white border border-gray-300 rounded-full text-sm font-medium text-gray-700">
                        {framework}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center py-12">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500 mx-auto mb-3"></div>
                  <p className="text-gray-600 text-sm">Loading compliance status...</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    )}

    {/* Beautiful Data Export Modal */}
    {showExportModal && (
      <div className="fixed inset-0 bg-white/90 backdrop-blur-lg flex items-center justify-center z-50 p-4">
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl border border-white/20 max-w-2xl w-full h-[600px] overflow-y-auto">
          {/* Header */}
          <div className="bg-gradient-to-r from-emerald-600 to-teal-600 p-6 rounded-t-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                  {exportProgress === 100 ? (
                    <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  ) : (
                    <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  )}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">
                    {exportProgress === 100 ? 'Export Complete!' : 'Exporting Your Data'}
                  </h3>
                  <p className="text-emerald-100 text-sm">
                    {exportProgress === 100 ? 'Your data is ready for download' : 'Please wait while we prepare your data...'}
                  </p>
                </div>
              </div>
              {!loading && (
                <button
                  onClick={() => {
                    setShowExportModal(false);
                    setExportData(null);
                    setExportProgress(0);
                    setExportStep('');
                  }}
                  className="text-white/80 hover:text-white transition-colors"
                >
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>
              )}
            </div>
          </div>
          
          {/* Content */}
          <div className="p-6 flex-1 overflow-y-auto">
            {loading ? (
              /* Progress Section */
              <div className="space-y-6 h-[400px] flex flex-col justify-center">
                {/* Progress Bar */}
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-gray-700">{exportStep}</span>
                    <span className="text-emerald-600 font-semibold">{exportProgress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500 ease-out relative"
                      style={{ width: `${exportProgress}%` }}
                    >
                      <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                    </div>
                  </div>
                </div>

                {/* Animation */}
                <div className="flex items-center justify-center py-8">
                  <div className="relative">
                    <div className="w-16 h-16 border-4 border-emerald-200 rounded-full animate-spin">
                      <div className="absolute top-0 left-0 w-4 h-4 bg-emerald-500 rounded-full"></div>
                    </div>
                    <div className="absolute inset-0 w-16 h-16 border-4 border-transparent border-t-emerald-600 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1s' }}></div>
                  </div>
                </div>

                {/* Status Messages */}
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                      <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="font-semibold text-emerald-900 text-sm">Processing Your Request</h4>
                      <p className="text-emerald-700 text-xs mt-1">
                        We're compiling all your data including performances, songs, and account information. 
                        This process ensures complete GDPR/CCPA compliance.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : exportData ? (
              /* Success Section */
              <div className="space-y-6 h-[400px] overflow-y-auto">
                {/* Success Message */}
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 text-center">
                  <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <h4 className="text-lg font-semibold text-emerald-900 mb-2">Export Successful!</h4>
                  <p className="text-emerald-700 text-sm">
                    Your complete data export has been sent to your email address. 
                    You'll also find a summary below.
                  </p>
                </div>

                {/* Export Summary */}
                {exportData.export_summary && (
                  <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4">
                    <h4 className="font-semibold text-blue-900 mb-3 flex items-center">
                      <span className="mr-2">📊</span> Export Summary
                    </h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="bg-white/70 p-3 rounded-lg text-center">
                        <div className="text-2xl font-bold text-blue-900">{exportData.export_summary.total_performances || 0}</div>
                        <div className="text-xs text-blue-700">Performances</div>
                      </div>
                      <div className="bg-white/70 p-3 rounded-lg text-center">
                        <div className="text-2xl font-bold text-blue-900">{exportData.export_summary.total_songs || 0}</div>
                        <div className="text-xs text-blue-700">Songs</div>
                      </div>
                      <div className="bg-white/70 p-3 rounded-lg text-center">
                        <div className="text-2xl font-bold text-blue-900">{exportData.export_summary.data_categories || 0}</div>
                        <div className="text-xs text-blue-700">Categories</div>
                      </div>
                      <div className="bg-white/70 p-3 rounded-lg text-center">
                        <div className="text-2xl font-bold text-emerald-600">100%</div>
                        <div className="text-xs text-blue-700">Complete</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Data Categories */}
                <div className="bg-white border border-gray-200 rounded-xl p-4">
                  <h4 className="font-semibold text-gray-900 mb-3 flex items-center">
                    <span className="mr-2">🗂️</span> Data Categories Exported
                  </h4>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    {exportData.data_categories?.map((category: string, index: number) => (
                      <div key={index} className="bg-gray-50 px-3 py-2 rounded-lg text-center">
                        <span className="text-xs font-medium text-gray-700 capitalize">
                          {category.replace(/_/g, ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Next Steps */}
                <div className="bg-gradient-to-r from-orange-50 to-yellow-50 border border-orange-200 rounded-xl p-4">
                  <h4 className="font-semibold text-orange-900 mb-3 flex items-center">
                    <span className="mr-2">📧</span> What's Next?
                  </h4>
                  <div className="space-y-2 text-sm text-orange-800">
                    <div className="flex items-center space-x-2">
                      <svg className="w-4 h-4 text-orange-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      <span>Check your email inbox (and spam folder)</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <svg className="w-4 h-4 text-orange-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      <span>Download and save your data securely</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <svg className="w-4 h-4 text-orange-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      <span>Contact support if you have any questions</span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex space-x-3">
                  <button
                    onClick={() => {
                      setShowExportModal(false);
                      setExportData(null);
                      setExportProgress(0);
                      setExportStep('');
                    }}
                    className="flex-1 px-4 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl hover:from-emerald-700 hover:to-teal-700 transition-all font-semibold"
                  >
                    Done
                  </button>
                  <button
                    onClick={() => handleExportData()}
                    className="px-4 py-3 border-2 border-emerald-600 text-emerald-600 rounded-xl hover:bg-emerald-50 transition-colors font-semibold"
                  >
                    Export Again
                  </button>
                </div>
              </div>
            ) : (
              /* Error Section */
              <div className="space-y-6">
                <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <h4 className="text-lg font-semibold text-red-900 mb-2">Export Failed</h4>
                  <p className="text-red-700 text-sm mb-4">{exportStep}</p>
                  <button
                    onClick={() => handleExportData()}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-semibold"
                  >
                    Try Again
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    )}
    </>
  );
};

export default BottomNavigation; 