import React, { useState, useEffect } from 'react';
import type { Song } from '../../../types/song';
import { getUserSongs } from '../../../api/api';

interface ManualSongSelectionModalProps {
  isVisible: boolean;
  onConfirm: (selectedSongs: Song[], otherSongs: { title: string; artist: string }[]) => void;
  onCancel: () => void;
}

interface OtherSong {
  title: string;
  artist: string;
}

export const ManualSongSelectionModal = ({
  isVisible,
  onConfirm,
  onCancel
}: ManualSongSelectionModalProps) => {
  const [songs, setSongs] = useState<Song[]>([]);
  const [selectedSongs, setSelectedSongs] = useState<Set<string>>(new Set());
  const [otherSongs, setOtherSongs] = useState<OtherSong[]>([]);
  const [showAddOther, setShowAddOther] = useState(false);
  const [newOtherSong, setNewOtherSong] = useState({ title: '', artist: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load user's songs when modal opens and reset state
  useEffect(() => {
    if (isVisible) {
      loadUserSongs();
      // Reset all form state when modal opens
      setSelectedSongs(new Set());
      setOtherSongs([]);
      setNewOtherSong({ title: '', artist: '' });
      setShowAddOther(false);
      setError(null);
    }
  }, [isVisible]);

  const loadUserSongs = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getUserSongs();
      if (response.ok) {
        setSongs(response.data.songs || []);
      } else {
        setError('Failed to load songs');
      }
    } catch (err) {
      setError('Error loading songs');
      console.error('Error loading songs:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSongToggle = (songId: string) => {
    setSelectedSongs(prev => {
      const newSet = new Set(prev);
      if (newSet.has(songId)) {
        newSet.delete(songId);
      } else {
        newSet.add(songId);
      }
      return newSet;
    });
  };

  const handleAddOtherSong = () => {
    if (newOtherSong.title.trim() && newOtherSong.artist.trim()) {
      setOtherSongs(prev => [...prev, { ...newOtherSong }]);
      setNewOtherSong({ title: '', artist: '' });
      setShowAddOther(false);
    }
  };

  const handleRemoveOtherSong = (index: number) => {
    setOtherSongs(prev => prev.filter((_, i) => i !== index));
  };

  const handleConfirm = () => {
    const selectedSongsList = songs.filter(song => selectedSongs.has(song.id));
    onConfirm(selectedSongsList, otherSongs);
  };

  const handleCancel = () => {
    setSelectedSongs(new Set());
    setOtherSongs([]);
    setNewOtherSong({ title: '', artist: '' });
    setShowAddOther(false);
    onCancel();
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-transparent backdrop-blur-md flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[80vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6 flex-shrink-0">
          <h2 className="text-2xl font-bold text-center">Select Songs for Performance</h2>
          <p className="text-blue-100 text-center mt-2">
            Choose songs from your library that were performed
          </p>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="ml-3 text-gray-600">Loading your songs...</span>
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <div className="text-red-600 mb-4">❌ {error}</div>
              <button
                onClick={loadUserSongs}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Try Again
              </button>
            </div>
          ) : (
            <>
              {/* User's Songs */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">
                  Your Songs ({songs.length})
                </h3>
                {songs.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <div className="text-4xl mb-2">🎵</div>
                    <p>No songs in your library yet</p>
                    <p className="text-sm">Upload some songs first to use manual selection</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {songs.map((song) => (
                      <div
                        key={song.id}
                        onClick={() => handleSongToggle(song.id)}
                        className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                          selectedSongs.has(song.id)
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">{song.title}</h4>
                            <p className="text-sm text-gray-600">{song.audd_artist_name || 'Unknown Artist'}</p>
                            {song.audd_isrc && (
                              <p className="text-xs text-gray-500">ISRC: {song.audd_isrc}</p>
                            )}
                          </div>
                          <div className="ml-3">
                            {selectedSongs.has(song.id) ? (
                              <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center">
                                <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              </div>
                            ) : (
                              <div className="w-6 h-6 border-2 border-gray-300 rounded-full"></div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Other Songs Section */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-800">
                    Other Songs ({otherSongs.length})
                  </h3>
                  <button
                    onClick={() => setShowAddOther(true)}
                    className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 text-sm"
                  >
                    + Add Other Song
                  </button>
                </div>

                {/* Add Other Song Form */}
                {showAddOther && (
                  <div className="bg-gray-50 p-4 rounded-lg mb-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Song Title
                        </label>
                        <input
                          type="text"
                          value={newOtherSong.title}
                          onChange={(e) => setNewOtherSong(prev => ({ ...prev, title: e.target.value }))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="Enter song title"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Artist Name
                        </label>
                        <input
                          type="text"
                          value={newOtherSong.artist}
                          onChange={(e) => setNewOtherSong(prev => ({ ...prev, artist: e.target.value }))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="Enter artist name"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2 mt-4">
                      <button
                        onClick={handleAddOtherSong}
                        disabled={!newOtherSong.title.trim() || !newOtherSong.artist.trim()}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Add Song
                      </button>
                      <button
                        onClick={() => {
                          setShowAddOther(false);
                          setNewOtherSong({ title: '', artist: '' });
                        }}
                        className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Other Songs List */}
                {otherSongs.length > 0 && (
                  <div className="space-y-2">
                    {otherSongs.map((song, index) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div>
                          <h4 className="font-medium text-gray-900">{song.title}</h4>
                          <p className="text-sm text-gray-600">{song.artist}</p>
                        </div>
                        <button
                          onClick={() => handleRemoveOtherSong(index)}
                          className="text-red-600 hover:text-red-800"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="bg-gray-50 px-6 py-4 flex justify-between flex-shrink-0 border-t border-gray-200">
          <button
            onClick={handleCancel}
            className="px-6 py-2 text-gray-600 hover:text-gray-800 font-medium"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={selectedSongs.size === 0 && otherSongs.length === 0}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
          >
            Continue ({selectedSongs.size + otherSongs.length} songs selected)
          </button>
        </div>
      </div>
    </div>
  );
};
