import React, { useState, useEffect } from 'react';
import type { Song } from '../../../types/song';
import { SongStatus, CommercialReleaseStatus } from '../../../types/song';
import { 
  getSongs, 
  deleteSong, 
  updateSongMetadata, 
  reuploadSong, 
  revertSongAfterReupload 
} from '../../../api/api';
import { SongMetadataForm } from './SongMetadataForm';

interface SongsListProps {
  onEditSong: (song: Song) => void;
  onRefresh: () => void;
  refreshTrigger?: number;
}

// If using TypeScript, extend Song type to include file_path and encrypted_key
// import { Song as BaseSong } from '../../../types/song';
// interface Song extends BaseSong { file_path: string; encrypted_key: string; }

// Use browser-compatible base64 and buffer logic
// function base64ToUint8Array(base64: string) {
//   const binary_string = window.atob(base64);
//   const len = binary_string.length;
//   const bytes = new Uint8Array(len);
//   for (let i = 0; i < len; i++) {
//     bytes[i] = binary_string.charCodeAt(i);
//   }
//   return bytes;
// }

// function uint8ArrayToBase64(bytes: Uint8Array) {
//   let binary = '';
//   for (let i = 0; i < bytes.byteLength; i++) {
//     binary += String.fromCharCode(bytes[i]);
//   }
//   return window.btoa(binary);
// }

// Replace the old stringToUint8Array with a binary-safe version
// function binaryStringToUint8Array(binary: string) {
//   const len = binary.length;
//   const bytes = new Uint8Array(len);
//   for (let i = 0; i < len; i++) {
//     bytes[i] = binary.charCodeAt(i) & 0xff;
//   }
//   return bytes;
// }

// function uint8ToBase64(bytes: Uint8Array) {
//   let binary = '';
//   for (let i = 0; i < bytes.byteLength; i++) {
//     binary += String.fromCharCode(bytes[i]);
//   }
//   return window.btoa(binary);
// }

// Helper to convert hex string to Uint8Array
// function hexToUint8Array(hex: string) {
//   if (hex.length % 2 !== 0) throw new Error('Invalid hex string');
//   const arr = new Uint8Array(hex.length / 2);
//   for (let i = 0; i < hex.length; i += 2) {
//     arr[i / 2] = parseInt(hex.substr(i, 2), 16);
//   }
//   return arr;
// }

// Add a hook to detect mobile
// function useIsMobile() {
//   const [isMobile, setIsMobile] = useState(false);
//   useEffect(() => {
//     const checkMobile = () => setIsMobile(window.innerWidth < 640);
//     checkMobile();
//     window.addEventListener('resize', checkMobile);
//     return () => window.removeEventListener('resize', checkMobile);
//   }, []);
//   return isMobile;
// }

// Add this modal component inside SongsList (before the return statement)
const EditMetadataModal = ({ song, open, onClose, onSave }: { song: Song | null, open: boolean, onClose: () => void, onSave: () => void }) => {
  const [title, setTitle] = useState(song?.title || '');
  const [isrc, setIsrc] = useState(song?.isrc || '');
  const [commercialRelease, setCommercialRelease] = useState<CommercialReleaseStatus>(song?.commercial_release || 'no');
  useEffect(() => {
    setTitle(song?.title || '');
    setIsrc(song?.isrc || '');
    setCommercialRelease(song?.commercial_release || 'no');
  }, [song]);
  if (!open || !song) return null;
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: any = {};
    if (title !== song.title) payload.title = title;
    if (isrc !== song.isrc) payload.isrc = isrc;
    if (commercialRelease !== song.commercial_release) payload.commercial_release = commercialRelease;
    // If nothing changed, just close
    if (Object.keys(payload).length === 0) {
      onClose();
      return;
    }
    const result = await updateSongMetadata(song.id, payload);
    if (result.ok) {
      onSave();
      onClose();
    } else {
      alert('Failed to update metadata');
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none backdrop-blur-sm">
      <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-md pointer-events-auto">
        <h2 className="text-lg font-semibold mb-4">Edit Song Metadata</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Title</label>
            <input
              type="text"
              value={title}
              maxLength={255}
              onChange={e => setTitle(e.target.value.slice(0, 255))}
              className="mt-1 block w-full border border-gray-300 rounded-md p-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">ISRC</label>
            <input
              type="text"
              value={isrc}
              maxLength={12}
              onChange={e => setIsrc(e.target.value.toUpperCase().slice(0, 12))}
              className="mt-1 block w-full border border-gray-300 rounded-md p-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Commercial Release</label>
            <select value={commercialRelease} onChange={e => setCommercialRelease(e.target.value as CommercialReleaseStatus)} className="mt-1 block w-full border border-gray-300 rounded-md p-2">
              <option value="no">No</option>
              <option value="yes">Yes</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700">Save</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const SongsList: React.FC<SongsListProps> = ({ onEditSong: _onEditSong, onRefresh, refreshTrigger }) => {
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  // const [totalSongs, setTotalSongs] = useState(0);
  const [playingSongId, setPlayingSongId] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  // const [audioRef, setAudioRef] = useState<HTMLAudioElement | null>(null);
  // const [audioDuration, setAudioDuration] = useState<number>(0);
  const [deletingSongId, setDeletingSongId] = useState<string | null>(null);
  const [userError, setUserError] = useState<string | null>(null);
  // const isMobile = useIsMobile();

  const loadSongs = async () => {
    try {
      setLoading(true);
      const response = await getSongs(page, 20, statusFilter || undefined, search || undefined);
      
      if (response.ok) {
        setSongs(response.data.songs);
        setTotalPages(Math.ceil(response.data.total / 20));
        // setTotalSongs(response.data.total);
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

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (openMenu && !(event.target as Element).closest('.menu-container')) {
        setOpenMenu(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [openMenu]);

  const handleDelete = async (songId: string) => {
    if (window.confirm('Are you sure you want to delete this song? This action cannot be undone.')) {
      try {
        setDeletingSongId(songId);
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
      } finally {
        setDeletingSongId(null);
      }
    }
  };

  const handlePlay = async (song: Song & { nonce?: string }) => {
    try {
      // Use our backend endpoint to stream the decrypted audio
      const token = localStorage.getItem('access_token');
      
      const response = await fetch(`/api/v1/songs/${song.id}/audio`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      // Get the audio blob
      const audioBlob = await response.blob();
      
      // Create a URL for the blob
      const audioUrl = URL.createObjectURL(audioBlob);
      setAudioUrl(audioUrl);
      setPlayingSongId(song.id);
      
      // Reset duration
      // setAudioDuration(0);
      
      // Audio loaded successfully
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



  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Show all songs based on the current filter
  const visibleSongs = songs;

  // Add state and handler for re-upload
  const [reuploadSongState, setReuploadSongState] = useState<Song | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editSong, setEditSong] = useState<Song | null>(null);
  const [showReuploadMetadataForm, setShowReuploadMetadataForm] = useState(false);
  const [reuploadedSongData, setReuploadedSongData] = useState<any>(null);
  const [originalSongData, setOriginalSongData] = useState<Song | null>(null);
  const [originalFileInfo, setOriginalFileInfo] = useState<any>(null);
  const [isReuploading, setIsReuploading] = useState(false);

  const handleReupload = (song: Song) => {
    setReuploadSongState(song);
    setOriginalSongData(song); // Store original song data
    document.getElementById('reupload-input')?.click();
  };

  const handleReuploadFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!reuploadSongState || !event.target.files?.[0]) return;
    const file = event.target.files[0];
    
    setIsReuploading(true);
    try {
      // Call backend re-upload endpoint
      const result = await reuploadSong(reuploadSongState.id, file);
      if (result.ok) {
        // Store the reuploaded song data and show metadata form
        setReuploadedSongData(result.data);
        setOriginalFileInfo(result.data.original_file_info); // Store original file info
        setShowReuploadMetadataForm(true);
        // Don't refresh the songs list yet - wait for metadata submission
      } else {
        console.error('Reupload failed:', result.data);
        let errorMessage = result.data?.detail || 'Unknown error';
        if (errorMessage.includes('ISRC already exists for this user')) {
          errorMessage = 'This song has already been uploaded! The ISRC code matches an existing song in your library.';
        }
        alert(`Failed to re-upload song: ${errorMessage}`);
      }
    } catch (error) {
      console.error('Reupload error:', error);
      alert('Failed to re-upload song. Please try again.');
    } finally {
      setIsReuploading(false);
      setReuploadSongState(null);
      event.target.value = '';
    }
  };

  const handleReuploadMetadataSubmit = async (metadata: {
    title: string;
    isrc?: string;
    commercial_release: any;
  }, clearISRC: () => void) => {
    if (!reuploadedSongData) return;
    
    try {

      
      // Update the song metadata
      const result = await updateSongMetadata(reuploadedSongData.id, metadata);
      if (result.ok) {
        setShowReuploadMetadataForm(false);
        setReuploadedSongData(null);
        setOriginalSongData(null);
        onRefresh(); // Refresh to show updated data
        clearISRC();
      } else {
        console.error('Metadata update failed:', result.data);
        let errorMessage = result.data?.detail || 'Unknown error';
        if (errorMessage.includes('ISRC already exists for this user')) {
          errorMessage = 'This song has already been uploaded! The ISRC code matches an existing song in your library.';
        }
        setUserError(`Failed to update song metadata: ${errorMessage}`);
      }
    } catch (error) {
      console.error('Metadata update error:', error);
      alert('Failed to update song metadata. Please try again.');
    }
  };

  const handleReuploadMetadataCancel = async () => {
    if (reuploadedSongData && originalSongData) {
      try {
        // Combine original song data with original file info for complete revert
        const completeOriginalData = {
          ...originalSongData,
          ...originalFileInfo
        };
        
        // Revert the song back to its original state by calling the backend
        const revertResult = await revertSongAfterReupload(reuploadedSongData.id, completeOriginalData);
        
        if (revertResult.ok) {
          // Successfully reverted - the backend will handle restoring AudD data
          console.log('Successfully reverted song to original state');
        } else {
          console.error('Failed to revert song:', revertResult);
          alert('Failed to revert song to original state. Please refresh the page.');
        }
      } catch (error) {
        console.error('Error reverting song:', error);
        alert('Error reverting song to original state. Please refresh the page.');
      }
    }
    
    setShowReuploadMetadataForm(false);
    setReuploadedSongData(null);
    setOriginalSongData(null);
    setOriginalFileInfo(null);
    // Refresh to show the reverted state
    onRefresh();
  };

  return (
    <div className="bg-white rounded-lg shadow">
      {/* Header with search and filters */}
      <div className="p-4 border-b border-gray-200">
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
            <div className="flex space-x-2">
              <button
                onClick={() => setStatusFilter('')}
                className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  statusFilter === '' 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setStatusFilter('pending')}
                className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  statusFilter === 'pending' 
                    ? 'bg-yellow-600 text-white' 
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Pending
              </button>
              <button
                onClick={() => setStatusFilter('verified')}
                className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  statusFilter === 'verified' 
                    ? 'bg-green-600 text-white' 
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Verified
              </button>
              <button
                onClick={() => setStatusFilter('flagged')}
                className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  statusFilter === 'flagged' 
                    ? 'bg-red-600 text-white' 
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Flagged
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Error Display */}
      {userError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Error</h3>
              <p className="mt-1 text-sm text-red-700">{userError}</p>
            </div>
            <div className="ml-auto pl-3">
              <div className="-mx-1.5 -my-1.5">
                <button
                  type="button"
                  onClick={() => setUserError(null)}
                  className="inline-flex bg-red-50 rounded-md p-1.5 text-red-500 hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-red-50 focus:ring-red-600"
                >
                  <span className="sr-only">Dismiss</span>
                  <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Simple and Elegant List */}
      <div className="space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-400"></div>
            <span className="ml-3 text-gray-600">Loading...</span>
          </div>
        ) : visibleSongs.length === 0 ? (
          <div className="text-center py-12">
            <svg className="mx-auto h-12 w-12 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No songs found</h3>
            <p className="mt-1 text-sm text-gray-500">
              {search || statusFilter ? 'Try adjusting your search or filters.' : 'Upload your first song to get started.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleSongs.map(song => (
              <div key={song.id} className="bg-white border border-gray-200 rounded-lg p-3 hover:border-gray-300 hover:shadow-md transition-all duration-200">
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-4 flex-1 min-w-0">
                    <button
                      onClick={() => handlePlay(song)}
                      className="p-2 rounded-full bg-gray-100 hover:bg-blue-100 hover:scale-105 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 mt-0.5"
                      title="Play"
                    >
                      <svg className="w-5 h-5 text-gray-600 hover:text-blue-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.25 5.25v13.5l13.5-6.75-13.5-6.75z" />
                      </svg>
                    </button>
                    
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-medium text-gray-900 truncate leading-tight">{song.title}</h3>
                      <div className="flex items-center space-x-4 mt-1 text-sm text-gray-500 leading-tight">
                        <span>{formatDuration(song.duration)}</span>
                        {song.audd_artist_name && (
                          <>
                            <span>•</span>
                            <span className="text-blue-600">{song.audd_artist_name}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-3 flex-shrink-0">
                    {getStatusBadge(song.status)}
                    
                    {/* Three dots menu */}
                    <div className="relative menu-container">
                       <button
                         onClick={() => setOpenMenu(openMenu === song.id ? null : song.id)}
                         className="p-2 rounded-full hover:bg-gray-100 hover:scale-105 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                         title="More options"
                       >
                         <svg className="w-5 h-5 text-gray-500 hover:text-gray-700 transition-colors" fill="currentColor" viewBox="0 0 24 24">
                           <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
                         </svg>
                       </button>
                       
                       {/* Dropdown menu */}
                       {openMenu === song.id && (
                         <div className="absolute right-0 bottom-full mb-2 w-52 bg-white rounded-lg shadow-xl border border-gray-200 z-50 transform opacity-100 scale-100 transition-all duration-200">
                           <div className="py-2">
                             <div className="px-3 py-2 border-b border-gray-100">
                               <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Actions</p>
                             </div>
                             
                             <button
                               onClick={() => {
                                 setEditSong(song);
                                 setShowEditModal(true);
                                 setOpenMenu(null);
                               }}
                               className="flex items-center w-full px-4 py-3 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition-all duration-150 group"
                             >
                               <svg className="w-4 h-4 mr-3 text-gray-400 group-hover:text-blue-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                               </svg>
                               <span className="font-medium">Edit Metadata</span>
                             </button>
                             
                             <button
                               onClick={() => {
                                 handleReupload(song);
                                 setOpenMenu(null);
                               }}
                               className="flex items-center w-full px-4 py-3 text-sm text-gray-700 hover:bg-green-50 hover:text-green-700 transition-all duration-150 group"
                             >
                               <svg className="w-4 h-4 mr-3 text-gray-400 group-hover:text-green-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                               </svg>
                               <span className="font-medium">Re-upload File</span>
                             </button>
                             
                             <div className="border-t border-gray-100 my-1"></div>
                             
                             <button
                               onClick={() => {
                                 handleDelete(song.id);
                                 setOpenMenu(null);
                               }}
                               disabled={deletingSongId === song.id}
                               className="flex items-center w-full px-4 py-3 text-sm text-red-600 hover:bg-red-50 transition-all duration-150 group disabled:opacity-50 disabled:cursor-not-allowed"
                             >
                               {deletingSongId === song.id ? (
                                 <>
                                   <svg className="animate-spin w-4 h-4 mr-3 text-red-400" fill="none" viewBox="0 0 24 24">
                                     <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                     <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                   </svg>
                                   <span className="font-medium">Deleting...</span>
                                 </>
                               ) : (
                                 <>
                                   <svg className="w-4 h-4 mr-3 text-red-400 group-hover:text-red-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                   </svg>
                                   <span className="font-medium">Delete Song</span>
                                 </>
                               )}
                             </button>
                           </div>
                         </div>
                       )}
                     </div>
                   </div>
                </div>
                
                {/* Duplicate Warning Notification */}
                {song.verification_notes && song.verification_notes.includes('Duplicate ISRC detected') && (
                  <div className="mt-3 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                    <div className="flex items-start">
                      <div className="flex-shrink-0">
                        <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                      </div>
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-yellow-800">
                          Duplicate Song Detected
                        </h3>
                        <div className="mt-1 text-sm text-yellow-700">
                          {song.verification_notes}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                
                {/* Additional info row */}
                <div className="mt-4 pt-3 border-t border-gray-100">
                  <div className="flex items-center justify-between text-sm text-gray-500 leading-tight">
                    <span className="font-medium">ISRC: <span className="font-normal">{song.isrc || 'Not specified'}</span></span>
                    <span>{formatDate(song.created_at)}</span>
                  </div>
                </div>

                {/* Audio Player */}
                {playingSongId === song.id && audioUrl && (
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <audio 
                      // ref={setAudioRef}
                      controls 
                      src={audioUrl} 
                      className="w-full"
                      onLoadedMetadata={(_e) => {
                        // const audio = e.target as HTMLAudioElement;
                        // setAudioDuration(audio.duration);
                      }}
                      onError={(_e) => {
                        // const audio = e.target as HTMLAudioElement;
                        // console.error('Audio error:', audio.error);
                        // console.error('Audio error details:', {
                        //   code: audio.error?.code,
                        //   message: audio.error?.message
                        // });
                      }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="px-4 py-2 border-t border-gray-200">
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
      {/* Add a hidden file input for re-upload */}
      <input
        id="reupload-input"
        type="file"
        accept="audio/*"
        style={{ display: 'none' }}
        onChange={handleReuploadFile}
      />
      <EditMetadataModal
        song={editSong}
        open={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSave={onRefresh}
      />

      {/* Reupload Metadata Form Modal */}
      {showReuploadMetadataForm && reuploadedSongData && (
        <div className="fixed inset-0 bg-white bg-opacity-80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Update Song Metadata
            </h3>
            <SongMetadataForm
              onSubmit={handleReuploadMetadataSubmit}
              onCancel={handleReuploadMetadataCancel}
              isLoading={isReuploading}
              error={userError || undefined}
              onClearError={() => setUserError(null)}
            />
          </div>
        </div>
      )}

      {/* Reupload Loading Overlay */}
      {isReuploading && (
        <div className="fixed inset-0 bg-white bg-opacity-80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-sm w-full mx-4 text-center shadow-xl">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Reuploading Song...
            </h3>
            <p className="text-gray-600">
              Please wait while we process your new audio file.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}; 