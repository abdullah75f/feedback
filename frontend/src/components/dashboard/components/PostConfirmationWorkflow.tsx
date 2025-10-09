import React, { useState } from 'react';
import type { 
  VenueData, 
  FinancialData, 
  LPRSubmission, 
  DetectedSong,
  PostConfirmationStep 
} from '../types';
import { VenueConfirmationModal } from './VenueConfirmationModal';
import { FinancialDataModal } from './FinancialDataModal';
import { LPRSubmissionModal } from './LPRSubmissionModal';
import { createPerformance, createManualUploadSongs } from '../../../api/api';

interface PostConfirmationWorkflowProps {
  isVisible: boolean;
  confirmedSongs: DetectedSong[];
  coordinates: { lat: number; lng: number } | null;
  onComplete: (submission: LPRSubmission) => void;
  onCancel: () => void;
  manualUploadData?: {
    selectedSongs: any[];
    otherSongs: { title: string; artist: string }[];
  };
}

export const PostConfirmationWorkflow = ({
  isVisible,
  confirmedSongs,
  coordinates,
  onComplete,
  onCancel,
  manualUploadData
}: PostConfirmationWorkflowProps) => {
  const [currentStep, setCurrentStep] = useState<PostConfirmationStep>('venue');
  const [venue, setVenue] = useState<VenueData | null>(null);
  const [financial, setFinancial] = useState<FinancialData | null>(null);
  const [lprSubmission, setLprSubmission] = useState<boolean | null>(null);

  // Reset state when modal becomes visible
  React.useEffect(() => {
    if (isVisible) {
      setCurrentStep('venue');
      setVenue(null);
      setFinancial(null);
      setLprSubmission(null);
    }
  }, [isVisible]);

  const handleVenueConfirm = (venueData: VenueData) => {
    setVenue(venueData);
    setCurrentStep('financial');
  };

  const handleFinancialConfirm = (financialData: FinancialData) => {
    setFinancial(financialData);
    setCurrentStep('lpr');
  };

  const handleLPRConfirm = async (submitLPR: boolean) => {
    setLprSubmission(submitLPR);
    
    // Move to completion step instead of immediately completing
    setCurrentStep('complete');
    
    // Send to backend in the background
    if (venue && financial) {
      // const submission: LPRSubmission = {
      //   submitLPR,
      //   venue,
      //   financial,
      //   confirmedSongs
      // };
      
      // Send to backend
      try {
        // Calculate number of works for manual uploads
        const numberOfWorks = manualUploadData 
          ? (manualUploadData.selectedSongs.length + manualUploadData.otherSongs.length)
          : confirmedSongs.length;

        const performanceData = {
          recording_id: `recording_${Date.now()}`, // Generate a temporary recording ID
          venue: {
            name: venue.name,
            address: venue.address,
            lat: venue.coordinates.lat,
            lng: venue.coordinates.lng,
            ...(venue.country && { country: venue.country }) // Include country for pre-recorded uploads
          },
          financial: {
            gross_ticket_sales: financial.grossTicketSales,
            additional_income: financial.additionalIncome,
            total_incomes: financial.totalIncomes,
            show_type: financial.showType,
            currency: financial.currency
          },
          lpr_submission: {
            submit_lpr: submitLPR
          },
          number_of_works: numberOfWorks, // Include number of works for manual uploads
          // Only include confirmed_songs if this is NOT a manual upload
          confirmed_songs: manualUploadData ? [] : confirmedSongs.map(song => ({
            detected_song_id: `detected_${Date.now()}_${Math.random()}`, // Generate temporary ID
            final_song_name: song.song.split('/')[1] || song.song,
            final_artist_name: song.song.split('/')[0] || 'Unknown Artist',
            is_included: true
          }))
        };
        
        const response = await createPerformance(performanceData);
        if (response.ok) {
          // Save manual upload songs if this is a manual upload
          if (manualUploadData && (manualUploadData.selectedSongs.length > 0 || manualUploadData.otherSongs.length > 0)) {
            try {
              const manualUploadSongsData = [
                // Songs selected from user's library
                ...manualUploadData.selectedSongs.map(song => ({
                  upload_type: 'SELECTED_FROM_LIBRARY',
                  original_song_id: song.id,
                  final_song_name: song.title,
                  final_artist_name: song.audd_artist_name || 'Unknown Artist',
                  is_included: true
                })),
                // Manually entered songs
                ...manualUploadData.otherSongs.map(song => ({
                  upload_type: 'MANUALLY_ENTERED',
                  manual_title: song.title,
                  manual_artist_name: song.artist,
                  final_song_name: song.title,
                  final_artist_name: song.artist,
                  is_included: true
                }))
              ];

              const manualUploadResponse = await createManualUploadSongs({
                performance_id: response.data.id,
                manual_upload_songs: manualUploadSongsData
              });

              if (manualUploadResponse.ok) {
                console.log('✅ Manual upload songs saved successfully');
              } else {
                console.error('❌ Failed to save manual upload songs:', manualUploadResponse.data);
              }
            } catch (error) {
              console.error('❌ Error saving manual upload songs:', error);
            }
          }
        } else {
          console.error('❌ Failed to create performance:', response.data);
        }
      } catch (error) {
        console.error('❌ Error creating performance:', error);
      }
    }
  };

  const handleComplete = () => {
    if (venue && financial && lprSubmission !== null) {
      const submission: LPRSubmission = {
        submitLPR: lprSubmission,
        venue,
        financial,
        confirmedSongs
      };
      onComplete(submission);
    }
  };

  const handleBack = () => {
    switch (currentStep) {
      case 'financial':
        setCurrentStep('venue');
        break;
      case 'lpr':
        setCurrentStep('financial');
        break;
    }
  };

  const handleCancel = () => {
    // Reset state
    setCurrentStep('venue');
    setVenue(null);
    setFinancial(null);
    setLprSubmission(null);
    onCancel();
  };

  const getStepTitle = () => {
    switch (currentStep) {
      case 'venue':
        return 'Step 1: Confirm Venue';
      case 'financial':
        return 'Step 2: Financial Information';
      case 'lpr':
        return 'Step 3: LPR Submission';
      case 'complete':
        return 'Complete!';
      default:
        return '';
    }
  };

  const getStepDescription = () => {
    switch (currentStep) {
      case 'venue':
        return 'Confirm or edit the venue information for your performance';
      case 'financial':
        return 'Enter the gross ticket sales for your performance';
      case 'lpr':
        return 'Choose whether to submit your Live Performance Return';
      case 'complete':
        return 'Your performance has been successfully recorded';
      default:
        return '';
    }
  };

  if (!isVisible) return null;

      return (
      <div className="fixed inset-0 bg-transparent backdrop-blur-md flex items-start justify-center pt-2 p-4 z-50">
        <div className="bg-white/95 backdrop-blur-sm rounded-lg max-w-2xl w-full max-h-[95vh] shadow-2xl border border-white/20">
        {/* Header with Progress */}
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">
              {getStepTitle()}
            </h2>
            <button
              onClick={handleCancel}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          
          {/* Progress Bar */}
          <div className="mb-4">
            <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
              <span>Progress</span>
              <span>{currentStep === 'venue' ? '1' : currentStep === 'financial' ? '2' : currentStep === 'lpr' ? '3' : '4'}/4</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ 
                  width: currentStep === 'venue' ? '25%' : currentStep === 'financial' ? '50%' : currentStep === 'lpr' ? '75%' : '100%' 
                }}
              ></div>
            </div>
          </div>
          
          <p className="text-sm text-gray-600">
            {getStepDescription()}
          </p>
        </div>

        {/* Step Content */}
        <div className="p-6">
          {/* Venue Step */}
          {currentStep === 'venue' && (
            <VenueConfirmationModal
              isVisible={true}
              coordinates={coordinates}
              onConfirm={handleVenueConfirm}
              onCancel={onCancel}
            />
          )}

          {/* Financial Step */}
          {currentStep === 'financial' && (
            <FinancialDataModal
              isVisible={true}
              onConfirm={handleFinancialConfirm}
              onCancel={handleCancel}
              onBack={handleBack}
            />
          )}

          {/* LPR Step */}
          {currentStep === 'lpr' && (
            <LPRSubmissionModal
              isVisible={true}
              onConfirm={handleLPRConfirm}
              onCancel={handleCancel}
              onBack={handleBack}
            />
          )}
        </div>

        {/* Completion Step */}
        {currentStep === 'complete' && (
          <div className="p-4 text-center">
            <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg className="w-7 h-7 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            
            <h3 className="text-lg font-bold text-gray-900 mb-2">
              Successfully Recorded!
            </h3>
            
            <p className="text-gray-600 mb-4 text-sm">
              Performance saved securely.
              {lprSubmission && ' LPR will be submitted.'}
            </p>

            {/* Compact Summary */}
            <div className="bg-gray-50 rounded-lg p-3 mb-4">
              <div className="grid grid-cols-2 gap-2 text-sm">
                {venue && (
                  <div className="text-left">
                    <span className="text-gray-600">Venue:</span>
                    <div className="font-medium text-gray-900 truncate">{venue.name}</div>
                  </div>
                )}
                {financial && (
                  <div className="text-left">
                    <span className="text-gray-600">Sales:</span>
                    <div className="font-medium text-gray-900">{financial.grossTicketSales} {financial.currency}</div>
                  </div>
                )}
                <div className="text-left">
                  <span className="text-gray-600">Songs:</span>
                  <div className="font-medium text-gray-900">{confirmedSongs.length}</div>
                </div>
                <div className="text-left">
                  <span className="text-gray-600">LPR:</span>
                  <div className="font-medium text-gray-900">{lprSubmission ? 'Yes' : 'No'}</div>
                </div>
              </div>
            </div>

            <button
              onClick={handleComplete}
              className="px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              Return to Dashboard
            </button>
          </div>
        )}

        {/* Summary Footer */}
        {(currentStep === 'financial' || currentStep === 'lpr') && (
          <div className="p-6 border-t border-gray-200 bg-gray-50">
            <div className="text-sm text-gray-600">
              <div className="font-medium mb-2">Summary:</div>
              {venue && (
                <div className="mb-1">📍 Venue: {venue.name}</div>
              )}
              {financial && (
                <div className="mb-1">💰 Sales: {financial.grossTicketSales} {financial.currency}</div>
              )}
              <div>🎵 Songs: {confirmedSongs.length} confirmed</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
