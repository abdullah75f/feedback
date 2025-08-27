import { useState } from 'react';

interface LPRSubmissionModalProps {
  isVisible: boolean;
  onConfirm: (submitLPR: boolean) => void;
  onCancel: () => void;
  onBack: () => void;
}

export const LPRSubmissionModal = ({
  isVisible,
  onConfirm,
  onCancel,
  onBack
}: LPRSubmissionModalProps) => {
  const [selectedOption, setSelectedOption] = useState<boolean | null>(null);

  const handleConfirm = () => {
    if (selectedOption !== null) {
      onConfirm(selectedOption);
    }
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-transparent backdrop-blur-md flex items-start justify-center pt-8 p-4 z-50">
      <div className="bg-white/95 backdrop-blur-sm rounded-lg max-w-md w-full max-h-[80vh] overflow-hidden shadow-2xl border border-white/20 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">
              Live Performance Return
            </h2>
            <button
              onClick={onCancel}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <p className="text-sm text-gray-600 mt-2">
            Would you like us to submit your Live Performance Return?
          </p>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="space-y-3 pb-2">
            {/* Information */}
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-start">
                <svg className="w-5 h-5 text-blue-600 mt-0.5 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div className="text-sm text-blue-800">
                  <div className="font-medium mb-1">What is a Live Performance Return?</div>
                  <div>
                    A Live Performance Return (LPR) is a document that reports your performance details, 
                    including venue, ticket sales, and setlist information to relevant authorities.
                  </div>
                </div>
              </div>
            </div>

            {/* Options */}
            <div className="space-y-3">
              <button
                onClick={() => setSelectedOption(true)}
                className={`w-full p-3 text-left rounded-lg border transition-colors ${
                  selectedOption === true
                    ? 'border-green-500 bg-green-50 text-green-700'
                    : 'border-gray-200 bg-white hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center">
                  <div className={`w-4 h-4 rounded-full border-2 mr-3 ${
                    selectedOption === true
                      ? 'border-green-500 bg-green-500'
                      : 'border-gray-300'
                  }`}>
                    {selectedOption === true && (
                      <div className="w-2 h-2 bg-white rounded-full m-0.5"></div>
                    )}
                  </div>
                  <div>
                    <div className="font-medium">Yes, submit my LPR</div>
                    <div className="text-sm opacity-75">
                      We'll automatically generate and submit your Live Performance Return
                    </div>
                  </div>
                </div>
              </button>

              <button
                onClick={() => setSelectedOption(false)}
                className={`w-full p-3 text-left rounded-lg border transition-colors ${
                  selectedOption === false
                    ? 'border-gray-500 bg-gray-50 text-gray-700'
                    : 'border-gray-200 bg-white hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center">
                  <div className={`w-4 h-4 rounded-full border-2 mr-3 ${
                    selectedOption === false
                      ? 'border-gray-500 bg-gray-500'
                      : 'border-gray-300'
                  }`}>
                    {selectedOption === false && (
                      <div className="w-2 h-2 bg-white rounded-full m-0.5"></div>
                    )}
                  </div>
                  <div>
                    <div className="font-medium">No, I'll handle it myself</div>
                    <div className="text-sm opacity-75">
                      I'll submit my Live Performance Return manually
                    </div>
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Footer - Fixed */}
        <div className="p-4 pb-4 border-t border-gray-200 bg-gray-50 flex-shrink-0">
          <div className="flex space-x-3">
            <button
              onClick={onBack}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Back
            </button>
            <button
              onClick={onCancel}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={selectedOption === null}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Complete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
