import { useState, useEffect } from 'react';
import type { VenueData } from '../types';
import { lookupAllVenuesFromCoordinates, validateVenueEntry, formatVenueTypes } from '../../../services/venueService';

interface VenueConfirmationModalProps {
  isVisible: boolean;
  coordinates: { lat: number; lng: number } | null;
  onConfirm: (venue: VenueData) => void;
  onCancel: () => void;
  // onBack?: () => void;
}

export const VenueConfirmationModal = ({
  isVisible,
  coordinates,
  onConfirm,
  onCancel,
}: VenueConfirmationModalProps) => {
  const [venues, setVenues] = useState<VenueData[]>([]);
  const [selectedVenue, setSelectedVenue] = useState<VenueData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', address: '', country: '' });
  const [error, setError] = useState<string | null>(null);
  const [hasLookedUp, setHasLookedUp] = useState(false);
  
  // Check if this is a pre-recorded upload (no GPS coordinates)
  const isPreRecorded = coordinates === null;

  // Lookup venues when modal opens (only for mic recordings with coordinates)
  useEffect(() => {
    if (isVisible && coordinates && !hasLookedUp) {
      lookupVenues();
    } else if (isVisible && isPreRecorded) {
      // For pre-recorded uploads, go directly to manual entry mode
      setIsEditing(true);
    }
  }, [isVisible, coordinates?.lat, coordinates?.lng]);

  const lookupVenues = async () => {
    if (!coordinates || hasLookedUp) return;
    
    setIsLoading(true);
    setError(null);
    setHasLookedUp(true);
    
    try {
      const venueList = await lookupAllVenuesFromCoordinates(coordinates.lat, coordinates.lng);
      
      if (venueList.length > 0) {
        setVenues(venueList);
        // Auto-select the first venue (usually the most relevant)
        setSelectedVenue(venueList[0]);
        setEditForm({ name: venueList[0].name, address: venueList[0].address, country: '' });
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

  const handleVenueSelect = (venue: VenueData) => {
    setSelectedVenue(venue);
    setEditForm({ name: venue.name, address: venue.address, country: '' });
  };

  const handleEdit = () => {
    setIsEditing(true);
    setEditForm({ name: selectedVenue?.name || '', address: selectedVenue?.address || '', country: '' });
  };

  const handleSaveEdit = () => {
    if (!validateVenueEntry(editForm.name, editForm.address)) {
      setError('Please enter both venue name and address.');
      return;
    }
    
    // For pre-recorded uploads, require country field
    if (isPreRecorded && !editForm.country.trim()) {
      setError('Please enter the country.');
      return;
    }

    const updatedVenue: VenueData = {
      name: editForm.name.trim(),
      address: editForm.address.trim(),
      coordinates: coordinates || { lat: 0, lng: 0 },
      isManualEntry: true,
      country: isPreRecorded ? editForm.country.trim() : undefined
    };

    setSelectedVenue(updatedVenue);
    setIsEditing(false);
    setError(null);
  };

  const handleConfirm = () => {
    if (selectedVenue) {
      onConfirm(selectedVenue);
    }
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-transparent backdrop-blur-md flex items-start justify-center pt-8 p-4 z-50">
      <div className="bg-white/95 backdrop-blur-sm rounded-lg max-w-2xl w-full max-h-[85vh] overflow-hidden shadow-2xl border border-white/20 flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">
              Select Venue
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
            Choose the venue for your performance or enter manually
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
              {isPreRecorded && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Country *
                  </label>
                  <input
                    type="text"
                    value={editForm.country}
                    onChange={(e) => setEditForm(prev => ({ ...prev, country: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter country"
                  />
                </div>
              )}
              {error && (
                <div className="text-red-600 text-sm">{error}</div>
              )}
            </div>
          ) : venues.length > 0 ? (
            <div className="space-y-4">
              <div className="text-sm text-gray-600 mb-4">
                Found {venues.length} venue{venues.length !== 1 ? 's' : ''} near your location:
              </div>
              
              {/* Venue List - Fixed height with scroll */}
              <div className="space-y-3 max-h-[40vh] overflow-y-auto">
                {venues.map((venue, index) => (
                  <div
                    key={venue.placeId || index}
                    onClick={() => handleVenueSelect(venue)}
                    className={`p-4 border rounded-lg cursor-pointer transition-all ${
                      selectedVenue?.placeId === venue.placeId
                        ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="font-medium text-gray-900 mb-1">
                          {venue.name}
                        </div>
                        <div className="text-sm text-gray-600 mb-2">
                          {venue.address}
                        </div>
                        {venue.types && venue.types.length > 0 && (
                          <div className="text-xs text-gray-500 mb-2">
                            {formatVenueTypes(venue.types)}
                          </div>
                        )}
                        {venue.rating && (
                          <div className="flex items-center text-xs text-gray-500">
                            <span className="text-yellow-500 mr-1">★</span>
                            <span>{venue.rating}</span>
                          </div>
                        )}
                      </div>
                      {selectedVenue?.placeId === venue.placeId && (
                        <div className="ml-3">
                          <svg className="w-5 h-5 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Manual Entry Option */}
              <div className="pt-4 border-t border-gray-200">
                <button
                  onClick={handleEdit}
                  className="w-full px-4 py-2 text-blue-600 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
                >
                  Enter Venue Manually
                </button>
              </div>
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
                disabled={!selectedVenue}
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
