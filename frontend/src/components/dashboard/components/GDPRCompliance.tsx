import React, { useState } from 'react';
import { useGDPRCompliance } from '../../../hooks/useGDPRCompliance';

interface GDPRBannerProps {
  onAcceptAll: () => void;
  onEssentialOnly: () => void;
  onCustomize: () => void;
}

const GDPRBanner: React.FC<GDPRBannerProps> = ({ onAcceptAll, onEssentialOnly, onCustomize }) => (
  <div className="fixed bottom-0 left-0 right-0 bg-white border-t-2 border-blue-600 shadow-lg z-50 p-4">
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900 mb-2">🍪 Cookie & Privacy Consent</h3>
          <p className="text-sm text-gray-600">
            We use cookies and collect data to improve your experience, analyze performance, and provide personalized content. 
            You can manage your preferences below or in settings.
          </p>
          <p className="text-xs text-gray-500 mt-1">
            By continuing to use this app, you agree to our use of essential cookies for functionality.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 min-w-fit">
          <button
            onClick={onCustomize}
            className="px-4 py-2 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
          >
            Customize
          </button>
          <button
            onClick={onEssentialOnly}
            className="px-4 py-2 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
          >
            Essential Only
          </button>
          <button
            onClick={onAcceptAll}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Accept All
          </button>
        </div>
      </div>
    </div>
  </div>
);

interface ConsentPreferencesModalProps {
  isVisible: boolean;
  onSave: (preferences: any) => void;
  onCancel: () => void;
  currentConsent: any;
}

const ConsentPreferencesModal: React.FC<ConsentPreferencesModalProps> = ({
  isVisible,
  onSave,
  onCancel,
  currentConsent
}) => {
  const [preferences, setPreferences] = useState({
    functional: currentConsent?.functional !== false,
    analytics: currentConsent?.analytics || false,
    performance: currentConsent?.performance || false,
    advertising: currentConsent?.advertising || false
  });

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-semibold text-gray-900">Cookie Preferences</h3>
            <button onClick={onCancel} className="text-gray-400 hover:text-gray-600">
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>

          <div className="space-y-6">
            {/* Functional Cookies */}
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 mt-1">
                <input
                  type="checkbox"
                  checked={preferences.functional}
                  onChange={(e) => setPreferences(prev => ({ ...prev, functional: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                  disabled // Essential cookies are required
                />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h4 className="font-medium text-gray-900">Functional Cookies</h4>
                  <span className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">Required</span>
                </div>
                <p className="text-sm text-gray-600 mt-1">
                  Essential for app functionality, including authentication, preferences, and security features.
                </p>
              </div>
            </div>

            {/* Analytics Cookies */}
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 mt-1">
                <input
                  type="checkbox"
                  checked={preferences.analytics}
                  onChange={(e) => setPreferences(prev => ({ ...prev, analytics: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                />
              </div>
              <div className="flex-1">
                <h4 className="font-medium text-gray-900">Analytics Cookies</h4>
                <p className="text-sm text-gray-600 mt-1">
                  Help us understand how you use the app so we can improve your experience.
                </p>
              </div>
            </div>

            {/* Performance Cookies */}
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 mt-1">
                <input
                  type="checkbox"
                  checked={preferences.performance}
                  onChange={(e) => setPreferences(prev => ({ ...prev, performance: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                />
              </div>
              <div className="flex-1">
                <h4 className="font-medium text-gray-900">Performance Monitoring</h4>
                <p className="text-sm text-gray-600 mt-1">
                  Monitor app performance, errors, and usage patterns to provide better service.
                </p>
              </div>
            </div>

            {/* Advertising Cookies */}
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 mt-1">
                <input
                  type="checkbox"
                  checked={preferences.advertising}
                  onChange={(e) => setPreferences(prev => ({ ...prev, advertising: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                />
              </div>
              <div className="flex-1">
                <h4 className="font-medium text-gray-900">Advertising Cookies</h4>
                <p className="text-sm text-gray-600 mt-1">
                  Currently not used. Reserved for future personalized content features.
                </p>
              </div>
            </div>
          </div>

          <div className="flex gap-3 mt-8">
            <button
              onClick={onCancel}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => onSave(preferences)}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Save Preferences
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface DataRequestModalProps {
  isVisible: boolean;
  onClose: () => void;
  onSubmitDeletion: (email: string, reason?: string) => Promise<{ success: boolean; message: string }>;
  onSubmitExport: (email: string) => Promise<{ success: boolean; message: string }>;
}

const DataRequestModal: React.FC<DataRequestModalProps> = ({
  isVisible,
  onClose,
  onSubmitDeletion,
  onSubmitExport
}) => {
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [requestType, setRequestType] = useState<'delete' | 'export'>('delete');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  if (!isVisible) return null;

  const handleSubmit = async () => {
    if (!email) return;

    setIsSubmitting(true);
    setResult(null);

    try {
      const response = requestType === 'delete' 
        ? await onSubmitDeletion(email, reason)
        : await onSubmitExport(email);
      
      setResult(response);
      
      if (response.success) {
        // Reset form on success
        setTimeout(() => {
          setEmail('');
          setReason('');
          setResult(null);
          onClose();
        }, 3000);
      }
    } catch (error) {
      setResult({
        success: false,
        message: 'An unexpected error occurred. Please try again.'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-semibold text-gray-900">Data Request</h3>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>

          <div className="space-y-4">
            {/* Request Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Request Type</label>
              <div className="flex gap-4">
                <label className="flex items-center">
                  <input
                    type="radio"
                    value="delete"
                    checked={requestType === 'delete'}
                    onChange={(e) => setRequestType(e.target.value as 'delete')}
                    className="mr-2"
                  />
                  Delete My Data
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    value="export"
                    checked={requestType === 'export'}
                    onChange={(e) => setRequestType(e.target.value as 'export')}
                    className="mr-2"
                  />
                  Export My Data
                </label>
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your.email@example.com"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            {/* Reason (for deletion only) */}
            {requestType === 'delete' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Reason (Optional)
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Please let us know why you want to delete your data"
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            {/* Result Message */}
            {result && (
              <div className={`p-3 rounded-lg ${
                result.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
              }`}>
                <p className={`text-sm ${
                  result.success ? 'text-green-700' : 'text-red-700'
                }`}>
                  {result.message}
                </p>
              </div>
            )}

            {/* Information */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-xs text-blue-700">
                {requestType === 'delete' 
                  ? '⚠️ This will permanently delete all your data including songs, performances, and account information. This action cannot be undone.'
                  : '📄 We will send you a complete export of your data including songs, performances, and account information.'
                }
              </p>
            </div>
          </div>

          <div className="flex gap-3 mt-6">
            <button
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!email || isSubmitting}
              className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Submitting...' : `Submit ${requestType === 'delete' ? 'Deletion' : 'Export'} Request`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const GDPRCompliance: React.FC = () => {
  const {
    showConsentBanner,
    consentState,
    acceptAllCookies,
    acceptEssentialOnly,
    updateConsentPreferences,
    requestDataDeletion,
    requestDataExport
  } = useGDPRCompliance();

  const [showPreferences, setShowPreferences] = useState(false);
  const [showDataRequest, setShowDataRequest] = useState(false);

  return (
    <>
      {/* GDPR Consent Banner */}
      {showConsentBanner && (
        <GDPRBanner
          onAcceptAll={acceptAllCookies}
          onEssentialOnly={acceptEssentialOnly}
          onCustomize={() => setShowPreferences(true)}
        />
      )}

      {/* Consent Preferences Modal */}
      <ConsentPreferencesModal
        isVisible={showPreferences}
        currentConsent={consentState}
        onSave={(preferences) => {
          updateConsentPreferences(preferences);
          setShowPreferences(false);
        }}
        onCancel={() => setShowPreferences(false)}
      />

      {/* Data Request Modal */}
      <DataRequestModal
        isVisible={showDataRequest}
        onClose={() => setShowDataRequest(false)}
        onSubmitDeletion={requestDataDeletion}
        onSubmitExport={requestDataExport}
      />

      {/* Privacy Controls (visible in settings or footer) */}
      <div className="fixed bottom-4 right-4 z-50">
        <button
          onClick={() => setShowDataRequest(true)}
          className="bg-red-600 text-white text-sm px-4 py-3 rounded-lg hover:bg-red-700 shadow-xl border-2 border-white"
          title="GDPR Data Rights"
        >
          🔒 Data Rights
        </button>
      </div>
    </>
  );
};

export default GDPRCompliance;
