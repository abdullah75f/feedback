import { useState, useEffect } from 'react';
import type { VenueData } from '../types';
import { lookupVenueFromCoordinates, validateVenueEntry, formatVenueDisplay } from '../../../services/venueService';

interface VenueConfirmationModalProps {
  isVisible: boolean;
  coordinates: { lat: number; lng: number } | null;
  onConfirm: (venue: VenueData) => void;
  onCancel: () => void;
  onBack?: () => void;
}

export const VenueConfirmationModal = ({
  isVisible,
  coordinates,
  onConfirm,
  onCancel,
  onBack
}: VenueConfirmationModalProps) => {
  const [venue, setVenue] = useState<VenueData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', address: '' });
  const [error, setError] = useState<string | null>(null);
  const [hasLookedUp, setHasLookedUp] = useState(false);

  // Lookup venue when modal opens
  useEffect(() => {
    if (isVisible && coordinates && !venue && !hasLookedUp) {
      lookupVenue();
    }
  }, [isVisible, coordinates?.lat, coordinates?.lng]);

  const lookupVenue = async () => {
    if (!coordinates || hasLookedUp) return;
    
    setIsLoading(true);
    setError(null);
    setHasLookedUp(true);
    
    try {
      const venueData = await lookupVenueFromCoordinates(coordinates.lat, coordinates.lng);
      
      if (venueData) {
        setVenue(venueData);
        setEditForm({ name: venueData.name, address: venueData.address });
      } else {
        setError('Could not find venue information for this location. Please enter manually.');
        setIsEditing(true);
      }
    } catch (err) {
      console.error('Venue lookup error:', err);
      setError('Failed to lookup venue. Please enter manually.');
      setIsEditing(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = () => {
    setIsEditing(true);
    setEditForm({ name: venue?.name || '', address: venue?.address || '' });
  };

  const handleSaveEdit = () => {
    if (!validateVenueEntry(editForm.name, editForm.address)) {
      setError('Please enter both venue name and address.');
      return;
    }

    const updatedVenue: VenueData = {
      name: editForm.name.trim(),
      address: editForm.address.trim(),
      coordinates: coordinates || { lat: 0, lng: 0 },
      isManualEntry: true
    };

    setVenue(updatedVenue);
    setIsEditing(false);
    setError(null);
  };

  const handleConfirm = () => {
    if (venue) {
      onConfirm(venue);
    }
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-transparent backdrop-blur-md flex items-center justify-center p-4 z-50">
      <div className="bg-white/95 backdrop-blur-sm rounded-lg max-w-md w-full max-h-[90vh] overflow-hidden shadow-2xl border border-white/20 flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">
              Confirm Venue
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
            Confirm or edit the venue information for your performance
          </p>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Looking up venue information...</p>
            </div>
          ) : isEditing ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Venue Name *
                </label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter venue name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Address *
                </label>
                <textarea
                  value={editForm.address}
                  onChange={(e) => setEditForm(prev => ({ ...prev, address: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter venue address"
                  rows={3}
                />
              </div>
              {error && (
                <div className="text-red-600 text-sm">{error}</div>
              )}
            </div>
          ) : venue ? (
            <div className="space-y-4">
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="font-medium text-green-800 mb-2">
                  {formatVenueDisplay(venue)}
                </div>
                <div className="text-sm text-green-600">
                  {venue.address}
                </div>
                <div className="text-xs text-green-500 mt-2">
                  Coordinates: {venue.coordinates.lat.toFixed(4)}, {venue.coordinates.lng.toFixed(4)}
                </div>
              </div>
              <button
                onClick={handleEdit}
                className="w-full px-4 py-2 text-blue-600 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
              >
                Edit Venue Information
              </button>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-500">No venue information available.</p>
            </div>
          )}
        </div>

        {/* Footer - Fixed */}
        <div className="p-6 pb-8 border-t border-gray-200 bg-gray-50 flex-shrink-0">
          <div className="flex space-x-3">
            <button
              onClick={onCancel}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            {isEditing ? (
              <button
                onClick={handleSaveEdit}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Save
              </button>
            ) : (
              <button
                onClick={handleConfirm}
                disabled={!venue}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Confirm Venue
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
