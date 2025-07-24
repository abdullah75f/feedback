import React, { useState, useEffect } from 'react';
import type { Song } from '../../../types/song';
import { SongStatus, CommercialReleaseStatus } from '../../../types/song';
import { getSongs, deleteSong } from '../../../api/api';

interface SongsListProps {
  onEditSong: (song: Song) => void;
  onRefresh: () => void;
  refreshTrigger?: number;
}

// If using TypeScript, extend Song type to include file_path and encrypted_key
// import { Song as BaseSong } from '../../../types/song';
// interface Song extends BaseSong { file_path: string; encrypted_key: string; }

// Use browser-compatible base64 and buffer logic
function base64ToUint8Array(base64: string) {
  const binary_string = window.atob(base64);
  const len = binary_string.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary_string.charCodeAt(i);
  }
  return bytes;
}

function uint8ArrayToBase64(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

// Replace the old stringToUint8Array with a binary-safe version
function binaryStringToUint8Array(binary: string) {
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i) & 0xff;
  }
  return bytes;
}

function uint8ToBase64(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

// Helper to convert hex string to Uint8Array
function hexToUint8Array(hex: string) {
  if (hex.length % 2 !== 0) throw new Error('Invalid hex string');
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    arr[i / 2] = parseInt(hex.substr(i, 2), 16);
  }
  return arr;
}

export const SongsList: React.FC<SongsListProps> = ({ onEditSong, onRefresh, refreshTrigger }) => {
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalSongs, setTotalSongs] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null); // <-- add this line

  const loadSongs = async () => {
    try {
      setLoading(true);
      const response = await getSongs(page, 20, statusFilter || undefined, search || undefined);
      
      if (response.ok) {
        setSongs(response.data.songs);
        setTotalPages(Math.ceil(response.data.total / 20));
        setTotalSongs(response.data.total);
      } else {
        console.error('Failed to load songs:', response.data);
      }
    } catch (error) {
      console.error('Error loading songs:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSongs();
  }, [page, statusFilter, search, refreshTrigger]);

  // Immediate refresh when refreshTrigger changes
  useEffect(() => {
    if (refreshTrigger && refreshTrigger > 0) {
      loadSongs();
    }
  }, [refreshTrigger]);

  const handleDelete = async (songId: string) => {
    if (window.confirm('Are you sure you want to delete this song? This action cannot be undone.')) {
      try {
        const response = await deleteSong(songId);
        if (response.ok) {
          onRefresh();
          loadSongs();
        } else {
          alert('Failed to delete song');
        }
      } catch (error) {
        console.error('Error deleting song:', error);
        alert('Error deleting song');
      }
    }
  };

  const handlePlay = async (song: Song & { nonce?: string }) => {
    if (!song.file_path) {
      alert('No audio file path found for this song.');
      console.error('Song object missing file_path:', song);
      return;
    }
    if (!song.encrypted_key || !song.nonce) {
      alert('Missing AES-GCM key or nonce for this song.');
      console.error('Song object missing encrypted_key or nonce:', song);
      return;
    }
    try {
      console.log('handlePlay called for song:', song);
      // 1. Fetch the encrypted file as ArrayBuffer
      const response = await fetch(song.file_path);
      const encryptedBuffer = await response.arrayBuffer();
      console.log('Fetched encrypted data:', encryptedBuffer.byteLength);

      // 2. Extract nonce and ciphertext
      const nonce = hexToUint8Array(song.nonce);
      const keyBytes = hexToUint8Array(song.encrypted_key);
      const ciphertext = new Uint8Array(encryptedBuffer).slice(12); // skip first 12 bytes (nonce)
      const iv = new Uint8Array(encryptedBuffer).slice(0, 12);
      // 3. Import the key
      const cryptoKey = await window.crypto.subtle.importKey(
        'raw',
        keyBytes,
        { name: 'AES-GCM' },
        false,
        ['decrypt']
      );
      // 4. Decrypt
      let decryptedBuffer;
      try {
        decryptedBuffer = await window.crypto.subtle.decrypt(
          { name: 'AES-GCM', iv },
          cryptoKey,
          ciphertext
        );
      } catch (decryptionError: any) {
        console.error('AES-GCM decryption error:', decryptionError);
        alert('AES-GCM decryption failed: ' + (decryptionError.message || decryptionError));
        return;
      }
      const decryptedBytes = new Uint8Array(decryptedBuffer);
      // Diagnostic logging
      console.log('Decrypted bytes:', decryptedBytes.slice(0, 16));
      console.log('Decrypted bytes (as hex):', Array.from(decryptedBytes.slice(0, 16)).map(b => b.toString(16).padStart(2, '0')).join(' '));
      // 5. Create a data URL and set it in state for playback
      const base64Audio = uint8ToBase64(decryptedBytes);
      const dataUrl = `data:audio/mpeg;base64,${base64Audio}`;
      setAudioUrl(dataUrl);
    } catch (err: any) {
      console.error('Playback error:', err);
      alert('Failed to play audio: ' + (err.message || err));
    }
  };

  const getStatusBadge = (status: SongStatus) => {
    const statusConfig = {
      [SongStatus.PENDING]: { color: 'bg-yellow-100 text-yellow-800', label: 'Pending' },
      [SongStatus.VERIFIED]: { color: 'bg-green-100 text-green-800', label: 'Verified' },
      [SongStatus.FLAGGED]: { color: 'bg-red-100 text-red-800', label: 'Flagged' },
      [SongStatus.PROCESSING]: { color: 'bg-blue-100 text-blue-800', label: 'Processing' },
    };

    const config = statusConfig[status];
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.color}`}>
        {config.label}
      </span>
    );
  };

  const formatDuration = (duration?: number) => {
    if (!duration) return 'N/A';
    const minutes = Math.floor(duration / 60);
    const seconds = Math.floor(duration % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const formatFileSize = (bytes: number) => {
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Only show songs that are pending or verified
  const visibleSongs = songs.filter(song => song.status === 'pending' || song.status === 'verified');

  return (
    <div className="bg-white rounded-lg shadow">
      {/* Header with search and filters */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h2 className="text-lg font-semibold text-gray-900">
            Your Songs ({visibleSongs.length})
          </h2>
          
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Search */}
            <div className="relative">
              <input
                type="text"
                placeholder="Search songs..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <svg
                className="absolute left-3 top-2.5 h-4 w-4 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">All Status</option>
              <option value="pending">Pending</option>
              <option value="verified">Verified</option>
              <option value="flagged">Flagged</option>
              <option value="processing">Processing</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-2 text-gray-500">Loading songs...</p>
          </div>
        ) : visibleSongs.length === 0 ? (
          <div className="p-8 text-center">
            <svg
              className="mx-auto h-12 w-12 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No songs found</h3>
            <p className="mt-1 text-sm text-gray-500">
              {search || statusFilter ? 'Try adjusting your search or filters.' : 'Upload your first song to get started.'}
            </p>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Song
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  ISRC
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Duration
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Size
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Uploaded
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {visibleSongs.map((song) => (
                <tr key={song.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handlePlay(song)}
                        className="p-1 rounded-full bg-gray-200 hover:bg-gray-300 focus:outline-none"
                        title="Play"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-gray-700">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.25v13.5l13.5-6.75-13.5-6.75z" />
                        </svg>
                      </button>
                      <div>
                        <div className="text-sm font-medium text-gray-900">{song.title}</div>
                        <div className="text-sm text-gray-500">{song.file_name}</div>
                        {song.audd_artist_name && (
                          <div className="text-xs text-blue-600">
                            Artist: {song.audd_artist_name}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {song.isrc || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {formatDuration(song.duration)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {formatFileSize(song.file_size)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {getStatusBadge(song.status)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {formatDate(song.created_at)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex justify-end space-x-2">
                      <button
                        onClick={() => onEditSong(song)}
                        className="text-blue-600 hover:text-blue-900"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(song.id)}
                        className="text-red-600 hover:text-red-900"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="px-6 py-3 border-t border-gray-200">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-700">
              Showing page {page} of {totalPages}
            </div>
            <div className="flex space-x-2">
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Render the audio player if audioUrl is set */}
      {audioUrl && (
        <audio controls autoPlay src={audioUrl} style={{ width: '100%', marginTop: 16 }} />
      )}
    </div>
  );
}; 