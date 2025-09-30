import { useState, useEffect } from 'react';
import type { DetectedSong } from '../types';

interface SongConfirmationModalProps {
  isVisible: boolean;
  detectedSongs: DetectedSong[];
  onConfirm: (confirmedSongs: DetectedSong[]) => void;
  onCancel: () => void;
  isProcessing?: boolean;
}

export const SongConfirmationModal = ({
  isVisible,
  detectedSongs,
  onConfirm,
  onCancel,
  isProcessing = false
}: SongConfirmationModalProps) => {
  const [confirmedSongs, setConfirmedSongs] = useState<DetectedSong[]>([]);
  const [uncertainSongs, setUncertainSongs] = useState<DetectedSong[]>([]);
  const [editingSong, setEditingSong] = useState<DetectedSong | null>(null);
  const [editForm, setEditForm] = useState({ artist: '', title: '' });

  // Separate songs into confirmed and uncertain based on confidence threshold
  useEffect(() => {
    const threshold = 0.4; // Songs below 40% confidence are uncertain
    const confirmed = detectedSongs.filter(song => song.confidence >= threshold);
    const uncertain = detectedSongs.filter(song => song.confidence < threshold);
    
    setConfirmedSongs(confirmed);
    setUncertainSongs(uncertain);
  }, [detectedSongs]);

  const handleSongToggle = (song: DetectedSong, isConfirmed: boolean) => {
    if (isConfirmed) {
      setConfirmedSongs(prev => prev.filter(s => s !== song));
    } else {
      setConfirmedSongs(prev => [...prev, song]);
    }
  };

  const handleEditSong = (song: DetectedSong) => {
    const [artist, title] = song.song.split('/');
    setEditForm({ artist: artist || '', title: title || '' });
    setEditingSong(song);
  };

  const handleSaveEdit = () => {
    if (!editingSong) return;
    
    const updatedSong: DetectedSong = {
      ...editingSong,
      song: `${editForm.artist}/${editForm.title}`
    };

    // Update the song in the appropriate list
    if (confirmedSongs.includes(editingSong)) {
      setConfirmedSongs(prev => prev.map(s => s === editingSong ? updatedSong : s));
    } else {
      setUncertainSongs(prev => prev.map(s => s === editingSong ? updatedSong : s));
    }

    setEditingSong(null);
    setEditForm({ artist: '', title: '' });
  };

  const handleConfirmAll = () => {
    const allConfirmed = [...confirmedSongs, ...uncertainSongs];
    onConfirm(allConfirmed);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatSongName = (songString: string) => {
    // Handle low confidence songs that return "***/***"
    if (songString === '***/***' || songString.includes('***')) {
      return { artist: 'Unknown Artist', title: 'Unknown Title' };
    }
    
    // Split the song string which should be in format "Artist/Title"
    const parts = songString.split('/');
    if (parts.length >= 2) {
      const artist = parts[0] || 'Unknown Artist';
      const title = parts[1] || 'Unknown Title';
      return { artist, title };
    }
    
    // Fallback if format is unexpected
    return { artist: 'Unknown Artist', title: songString || 'Unknown Title' };
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-transparent backdrop-blur-md flex items-center justify-center p-4 z-50">
      <div className="bg-white/95 backdrop-blur-sm rounded-lg max-w-2xl w-full max-h-[85vh] overflow-hidden shadow-2xl border border-white/20 flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">
              Confirm Detected Songs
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
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto p-4">
          {isProcessing ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Analyzing recording...</p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Confirmed Songs */}
              {confirmedSongs.length > 0 && (
                <div>
                  <h3 className="text-lg font-medium text-green-700 mb-2 flex items-center">
                    <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    Confirmed Songs ({confirmedSongs.length})
                  </h3>
                  <div className="space-y-2">
                    {confirmedSongs.map((song, index) => {
                      const { artist, title } = formatSongName(song.song);
                      return (
                        <div key={index} className="bg-green-50 border border-green-200 rounded-lg p-3">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="font-medium text-green-900">{title}</div>
                              <div className="text-sm text-green-700">{artist}</div>
                              <div className="text-xs text-green-600 mt-1">
                                Detected at {formatTime(song.t1)} • Confidence: {Math.round(song.confidence * 100)}%
                              </div>
                            </div>
                            <div className="flex items-center space-x-2">
                              <button
                                onClick={() => handleEditSong(song)}
                                className="text-green-600 hover:text-green-800 text-sm"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleSongToggle(song, true)}
                                className="text-red-600 hover:text-red-800 text-sm"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Uncertain Songs */}
              {uncertainSongs.length > 0 && (
                <div>
                  <h3 className="text-lg font-medium text-yellow-700 mb-2 flex items-center">
                    <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    Uncertain Songs ({uncertainSongs.length})
                  </h3>
                  <div className="space-y-2">
                    {uncertainSongs.map((song, index) => {
                      const { artist, title } = formatSongName(song.song);
                      return (
                        <div key={index} className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="font-medium text-yellow-900">{title}</div>
                              <div className="text-sm text-yellow-700">{artist}</div>
                              <div className="text-xs text-yellow-600 mt-1">
                                Detected at {formatTime(song.t1)} • Confidence: {Math.round(song.confidence * 100)}%
                              </div>
                            </div>
                            <div className="flex items-center space-x-2">
                              <button
                                onClick={() => handleEditSong(song)}
                                className="text-yellow-600 hover:text-yellow-800 text-sm"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleSongToggle(song, false)}
                                className="text-green-600 hover:text-green-800 text-sm"
                              >
                                Confirm
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {detectedSongs.length === 0 && (
                <div className="text-center py-8">
                  <p className="text-gray-500">No songs were detected in this recording.</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer - Fixed */}
        <div className="p-3 pb-4 border-t border-gray-200 bg-gray-50 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-600">
              {confirmedSongs.length + uncertainSongs.length} songs detected
            </div>
            <div className="flex space-x-3">
              <button
                onClick={onCancel}
                className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmAll}
                disabled={detectedSongs.length === 0}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Confirm All Songs
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {editingSong && (
        <div className="fixed inset-0 bg-transparent backdrop-blur-md flex items-center justify-center p-4 z-60">
          <div className="bg-white/95 backdrop-blur-sm rounded-lg p-6 w-full max-w-md shadow-2xl border border-white/20">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Edit Song</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Artist
                </label>
                <input
                  type="text"
                  value={editForm.artist}
                  onChange={(e) => setEditForm(prev => ({ ...prev, artist: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={editForm.title}
                  onChange={(e) => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => {
                  setEditingSong(null);
                  setEditForm({ artist: '', title: '' });
                }}
                className="flex-1 px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEdit}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
