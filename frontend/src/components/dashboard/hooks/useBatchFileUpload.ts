import { useState, useRef } from 'react';
import { uploadSong, updateSongMetadata, deleteSong } from '../../../api/api';
import type { FileUploadState, UploadSession } from '../../../types/song';

export function useBatchFileUpload() {
  // const [files, setFiles] = useState<FileUploadState[]>([]);
  // const [currentIndex, setCurrentIndex] = useState(0);
  const [showMetadataForm, setShowMetadataForm] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSession, setUploadSession] = useState<UploadSession>({ files: [], totalProgress: 0, isUploading: false });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadedSongId, setUploadedSongId] = useState<string | null>(null);
  const [userError, setUserError] = useState<string | null>(null);
  const uploadedSongIdsRef = useRef<string[]>([]); // Track all uploaded song IDs in this batch
  const metadataCompletionResolver = useRef<(() => void) | null>(null);

  const handleBatchFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const filesArr = Array.from(e.target.files);
    // Clear any previous errors when new files are selected
    setUserError(null);
    // Clear upload session to reset state
    setUploadSession({ files: [], totalProgress: 0, isUploading: false });
    // Filter for audio files
    const audioFiles = filesArr.filter(file =>
      file.type.startsWith('audio/') ||
      ['.mp3', '.wav', '.aac', '.flac'].some(ext => file.name.toLowerCase().endsWith(ext))
    );
    if (audioFiles.length === 0) {
      setUserError('Some selected files are not supported. Please choose MP3, WAV, AAC, or FLAC files.');
      return;
    }
    // Check individual file sizes (100MB limit)
    const oversizedFiles = audioFiles.filter(file => file.size > 100 * 1024 * 1024);
    if (oversizedFiles.length > 0) {
      setUserError(`The following files exceed the 100MB limit: ${oversizedFiles.map(f => f.name).join(', ')}`);
      return;
    }
    // Check total session size (1GB limit)
    const totalSize = audioFiles.reduce((sum, file) => sum + file.size, 0);
    if (totalSize > 1024 * 1024 * 1024) {
      setUserError('Total upload size exceeds 1GB limit. Please reduce the number of files.');
      return;
    }
    setUserError(null);
    const fileStates: FileUploadState[] = audioFiles.map(file => ({
      file,
      progress: 0,
      status: 'pending',
    }));
    // setFiles(fileStates);
    // setCurrentIndex(0);
    setShowMetadataForm(false);
    uploadedSongIdsRef.current = [];
    startSequentialBatchUpload(fileStates.map(f => f.file));
  };

  const startSequentialBatchUpload = async (fileList: File[]) => {
    const fileStates: FileUploadState[] = fileList.map(file => ({ file, progress: 0, status: 'pending' }));
    setUploadSession({ files: fileStates, totalProgress: 0, isUploading: true });
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      setUploadSession(prev => ({
        ...prev,
        files: prev.files.map((f, idx) => idx === i ? { ...f, status: 'uploading' } : f)
      }));
      const response = await uploadSong(file, '');
      if (response.ok) {
        setUploadSession(prev => ({
          ...prev,
          files: prev.files.map((f, idx) => idx === i ? { ...f, status: 'completed', song: response.data, progress: 100 } : f),
          totalProgress: ((i + 1) / fileList.length) * 100
        }));
        setUploadedSongId(response.data.id);
        uploadedSongIdsRef.current.push(response.data.id);
        setSelectedFile(file);
        
        // Check if AudD found a match
        const auddTitle = response.data.audd_title;
        const auddArtist = response.data.audd_artist_name;
        const auddIsrc = response.data.audd_isrc;
        
        // Check if AudD found artist information - this determines commercial release status
        const isCommercialRelease = !!(auddTitle && auddArtist);
        
        // Store AudD results for the metadata form
        setUploadSession(prev => ({
          ...prev,
          auddResults: {
            title: auddTitle,
            artist: auddArtist,
            isrc: auddIsrc,
            isCommercialRelease: isCommercialRelease
          }
        }));
        
        setShowMetadataForm(true);
        await new Promise<void>(resolve => {
          metadataCompletionResolver.current = resolve;
        });
      } else {
        // Check for specific embedding error and show user-friendly message
        let errorMessage = response.data?.detail || 'Upload failed';
        if (errorMessage.includes('Audio not long enough for any feature embedding windows')) {
          errorMessage = 'Song is too short! Please upload songs that are at least 20 seconds long for proper audio processing.';
        } else if (errorMessage.includes('ISRC already exists for this user')) {
          errorMessage = 'This song has already been uploaded! The ISRC code matches an existing song in your library.';
        }
        
        setUploadSession(prev => ({
          ...prev,
          files: prev.files.map((f, idx) => idx === i ? { ...f, status: 'error', error: errorMessage } : f)
        }));
      }
    }
    setUploadSession(prev => ({ ...prev, isUploading: false }));
    setSelectedFile(null);
    // Clear the upload session to hide the progress UI
    setUploadSession({ files: [], totalProgress: 0, isUploading: false });
    uploadedSongIdsRef.current = [];
    // Trigger a custom event to refresh the songs list instead of reloading the page
    window.dispatchEvent(new CustomEvent('batchUploadComplete'));
  };

  // Cancel current file (from metadata form)
  const cancelCurrentFile = async () => {
    if (uploadedSongId) {
      await deleteSong(uploadedSongId);
      // Mark the file as cancelled in uploadSession
      setUploadSession(prev => ({
        ...prev,
        files: prev.files.map(f =>
          f.file === selectedFile ? { ...f, status: 'cancelled' } : f
        )
      }));
      setShowMetadataForm(false);
      setUploadedSongId(null);
      if (metadataCompletionResolver.current) {
        metadataCompletionResolver.current();
        metadataCompletionResolver.current = null;
      }
    }
  };

  // Cancel the entire batch
  const cancelBatchUpload = async () => {
    // Delete all uploaded songs in this batch
    for (const songId of uploadedSongIdsRef.current) {
      await deleteSong(songId);
    }
    setUploadSession({ files: [], totalProgress: 0, isUploading: false });
    setShowMetadataForm(false);
    setSelectedFile(null);
    // setFiles([]);
    setIsUploading(false);
    uploadedSongIdsRef.current = [];
  };

  const handleMetadataSubmitImmediate = async (metadata: { title: string; isrc?: string; commercial_release: string }, clearISRC?: () => void) => {
    if (!uploadedSongId) return;
    try {
      const cleanedISRC = metadata.isrc ? metadata.isrc.replace(/[- ]/g, '').toUpperCase() : undefined;
      const commercialReleaseValue = metadata.commercial_release === 'yes' ? 'yes' : 'no';
      const response = await updateSongMetadata(uploadedSongId, {
        title: metadata.title,
        isrc: cleanedISRC,
        commercial_release: commercialReleaseValue
      });
      if (response.ok) {
        setShowMetadataForm(false);
        setUploadedSongId(null);
        if (clearISRC) clearISRC();
        if (metadataCompletionResolver.current) {
          metadataCompletionResolver.current();
          metadataCompletionResolver.current = null;
        }
      } else {
        let errorMessage = response.data?.detail || 'Failed to update song metadata.';
        if (errorMessage.includes('ISRC already exists for this user')) {
          errorMessage = 'This song has already been uploaded! The ISRC code matches an existing song in your library.';
        }
        setUserError(errorMessage);
      }
    } catch (error) {
      alert('Error updating song metadata.');
    }
  };

  return {
    handleBatchFileSelect,
    uploadSession,
    showMetadataForm,
    selectedFile,
    isUploading,
    handleMetadataSubmitImmediate,
    setShowMetadataForm,
    cancelBatchUpload,
    cancelCurrentFile,
    userError,
    setUserError,
  };
} 