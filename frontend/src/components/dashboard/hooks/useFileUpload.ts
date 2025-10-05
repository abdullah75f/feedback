import { useState, useCallback, useRef } from 'react';
import { uploadSong, updateSongMetadata, deleteSong } from '../../../api/api';
import type { FileUploadState, UploadSession, Song } from '../../../types/song';

export const useFileUpload = () => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadSession, setUploadSession] = useState<UploadSession>({
    files: [],
    totalProgress: 0,
    isUploading: false
  });
  const [showMetadataForm, setShowMetadataForm] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isFolder, setIsFolder] = useState(false);
  const [uploadedSongId, setUploadedSongId] = useState<string | null>(null);
  // Remove abortControllerRef and do not abort the upload request
  // Use a Set to track cancelled files
  const cancelledFilesRef = useRef<Set<File>>(new Set());
  const metadataCompletionResolver = useRef<(() => void) | null>(null);
  const [userError, setUserError] = useState<string | null>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    // Clear any previous errors when new files are dropped
    setUserError(null);
    // Clear upload session to reset state
    setUploadSession({
      files: [],
      totalProgress: 0,
      isUploading: false
    });
    handleFiles(files);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    // Clear any previous errors when new files are selected
    setUserError(null);
    // Clear upload session to reset state
    setUploadSession({
      files: [],
      totalProgress: 0,
      isUploading: false
    });
    handleFiles(files);
  };

  const handleFiles = (files: File[]) => {
    // Filter for audio files
    const audioFiles = files.filter(file => 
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

    if (audioFiles.length === 1) {
      // Single file upload: start upload immediately
      setSelectedFile(audioFiles[0]);
      setSelectedFiles([]);
      setIsFolder(false);
      setShowMetadataForm(false);
      uploadFileImmediate(audioFiles[0]);
    } else {
      // Multi-file or folder upload: sequential upload with per-file metadata
      setSelectedFiles(audioFiles);
      setIsFolder(audioFiles.some(file => file.webkitRelativePath));
      setSelectedFile(null);
      setShowMetadataForm(false);
      startSequentialBatchUpload(audioFiles);
    }
  };

  const removeErrorFiles = useCallback(() => {
    setUploadSession(prev => ({
      ...prev,
      files: prev.files.filter(f => f.status !== 'error'),
      isUploading: prev.files.some(f => f.status === 'uploading')
    }));
  }, []);

  const uploadFileImmediate = useCallback(async (file: File) => {
    try {
      const fileState: FileUploadState = {
        file,
        progress: 0,
        status: 'uploading'
      };
      setUploadSession(prev => ({
        ...prev,
        files: [...prev.files, fileState],
        isUploading: true
      }));
      const progressInterval = setInterval(() => {
        setUploadSession(prev => ({
          ...prev,
          files: prev.files.map(f =>
            f.file === file
              ? { ...f, progress: Math.min(f.progress + 10, 90) }
              : f
          )
        }));
      }, 200);
      // Upload with empty title - user will fill it in metadata form
      const response = await uploadSong(file, '');
      clearInterval(progressInterval);
      // If this file was cancelled, delete the song from backend if created
      if (cancelledFilesRef.current.has(file) && response.ok && response.data?.id) {
        await deleteSong(response.data.id);
        cancelledFilesRef.current.delete(file);
        removeErrorFiles();
        return;
      }
      if (response.ok) {
        setUploadSession(prev => ({
          ...prev,
          files: prev.files.map(f =>
            f.file === file
              ? { ...f, status: 'completed', song: response.data, progress: 100 }
              : f
          ),
          isUploading: false
        }));
        setUploadedSongId(response.data.id);
        setSelectedFile(file); // <-- Ensure selectedFile is set so metadata form appears
        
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
        
        // Always show metadata form
        setShowMetadataForm(true);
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
          files: prev.files.map(f =>
            f.file === file
              ? { ...f, status: 'error', error: errorMessage }
              : f
          ),
          isUploading: false
        }));
      }
    } catch (error) {
      setUploadSession(prev => ({
        ...prev,
        files: prev.files.map(f =>
          f.file === file
            ? { ...f, status: 'error', error: error instanceof Error ? error.message : 'Upload failed' }
            : f
        ),
        isUploading: false
      }));
      removeErrorFiles(); // Clean up error files after error
    }
  }, [removeErrorFiles]);

  const handleMetadataSubmitImmediate = async (metadata: { title: string; isrc?: string; commercial_release: string }, clearISRC?: () => void) => {
    if (!uploadedSongId) return;
    try {
      // Clean ISRC: remove hyphens/spaces, uppercase, or undefined
      const cleanedISRC = metadata.isrc ? metadata.isrc.replace(/[- ]/g, '').toUpperCase() : undefined;
      // Ensure commercial_release is 'yes' or 'no' (lowercase)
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
        // Only clear session and reload if not in batch mode
        if (!isFolder && selectedFiles.length === 0) {
          clearUploadSession();
          window.location.reload();
        }
        // For batch, do NOT clear session or reload; let the batch upload loop continue
      } else {
        let errorMessage = response.data?.detail || 'Failed to update song metadata.';
        if (errorMessage.includes('ISRC already exists for this user')) {
          errorMessage = 'This song has already been uploaded! The ISRC code matches an existing song in your library.';
        }
        setUserError(errorMessage);
      }
    } catch (error) {
      console.error('Error updating song metadata:', error);
      alert('Error updating song metadata.');
    }
  };

  const uploadFile = useCallback(async (
    file: File,
    title: string,
    isrc?: string,
    commercialRelease: string = 'no'
  ): Promise<Song | null> => {
    try {
      // Add file to upload session
      const fileState: FileUploadState = {
        file,
        progress: 0,
        status: 'uploading'
      };

      setUploadSession(prev => ({
        ...prev,
        files: [...prev.files, fileState],
        isUploading: true
      }));

      // Simulate progress updates for single file
      const progressInterval = setInterval(() => {
        setUploadSession(prev => ({
          ...prev,
          files: prev.files.map(f => 
            f.file === file 
              ? { ...f, progress: Math.min(f.progress + 10, 90) }
              : f
          )
        }));
      }, 200);

      // Upload file
      const response = await uploadSong(file, title, isrc, commercialRelease);
      
      clearInterval(progressInterval);
      
      if (response.ok) {
        // Update file state to completed
        setUploadSession(prev => ({
          ...prev,
          files: prev.files.map(f => 
            f.file === file 
              ? { ...f, status: 'completed', song: response.data, progress: 100 }
              : f
          ),
          isUploading: false
        }));

        return response.data;
      } else {
        // Check for specific embedding error and show user-friendly message
        let errorMessage = response.data?.detail || 'Upload failed';
        if (errorMessage.includes('Audio not long enough for any feature embedding windows')) {
          errorMessage = 'Song is too short! Please upload songs that are at least 20 seconds long for proper audio processing.';
        } else if (errorMessage.includes('ISRC already exists for this user')) {
          errorMessage = 'This song has already been uploaded! The ISRC code matches an existing song in your library.';
        }
        
        // Update file state to error
        setUploadSession(prev => ({
          ...prev,
          files: prev.files.map(f => 
            f.file === file 
              ? { ...f, status: 'error', error: errorMessage }
              : f
          ),
          isUploading: false
        }));

        throw new Error(errorMessage);
      }
    } catch (error) {
      console.error('Upload error:', error);
      
      // Update file state to error
      setUploadSession(prev => ({
        ...prev,
        files: prev.files.map(f => 
          f.file === file 
            ? { ...f, status: 'error', error: error instanceof Error ? error.message : 'Upload failed' }
            : f
        ),
        isUploading: false
      }));

      return null;
    }
  }, []);

  const startSequentialBatchUpload = async (files: File[]) => {
    // Initialize upload session
    const fileStates: FileUploadState[] = files.map(file => ({
      file,
      progress: 0,
      status: 'pending'
    }));
    setUploadSession({
      files: fileStates,
      totalProgress: 0,
      isUploading: true
    });
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setUploadSession(prev => ({
        ...prev,
        files: prev.files.map((f, idx) => idx === i ? { ...f, status: 'uploading' } : f)
      }));
      const response = await uploadSong(file, file.name.replace(/\.[^/.]+$/, ''));
      if (response.ok) {
        setUploadSession(prev => ({
          ...prev,
          files: prev.files.map((f, idx) => idx === i ? { ...f, status: 'completed', song: response.data, progress: 100 } : f),
          totalProgress: ((i + 1) / files.length) * 100
        }));
        setUploadedSongId(response.data.id);
        setSelectedFile(file);
        setShowMetadataForm(true);
        // Wait for metadata to be submitted before continuing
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
    setSelectedFiles([]);
    setIsFolder(false);
    window.location.reload();
  };

  const clearUploadSession = useCallback(() => {
    setUploadSession({
      files: [],
      totalProgress: 0,
      isUploading: false
    });
    setShowMetadataForm(false);
    setSelectedFile(null);
    setSelectedFiles([]);
    setIsFolder(false);
    setUploadedSongId(null);
  }, []);

  const cancelUpload = useCallback(() => {
    // Mark all uploading files as cancelled
    uploadSession.files.forEach(f => {
      if (f.status === 'uploading') {
        cancelledFilesRef.current.add(f.file);
      }
    });
    setUploadSession({
      files: [],
      totalProgress: 0,
      isUploading: false
    });
    setShowMetadataForm(false);
    setSelectedFile(null);
    setSelectedFiles([]);
    setIsFolder(false);
    setUploadedSongId(null);
    removeErrorFiles();
  }, [removeErrorFiles, uploadSession.files]);

  const handleCancel = useCallback(async (onSongDeleted?: () => void) => {
    console.log('Cancelling upload for song ID:', uploadedSongId);
    if (uploadedSongId) {
      try {
        const result = await deleteSong(uploadedSongId);
        if (!result.ok) {
          alert('Failed to delete the uploaded song. Please try again.');
          return;
        }
        if (onSongDeleted) onSongDeleted(); // <-- trigger refresh
        clearUploadSession();
        setSelectedFile(null);
        setShowMetadataForm(false);
      } catch (e) {
        alert('Failed to delete the uploaded song. Please try again.');
        return;
      }
      setUploadedSongId(null);
    } else {
      clearUploadSession();
      setSelectedFile(null);
      setShowMetadataForm(false);
    }
  }, [uploadedSongId, cancelUpload]);

  return {
    isDragOver,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleFileSelect,
    uploadFile,
    startSequentialBatchUpload,
    uploadSession,
    showMetadataForm,
    selectedFile,
    selectedFiles,
    isFolder,
    clearUploadSession,
    cancelUpload,
    setShowMetadataForm,
    handleMetadataSubmitImmediate,
    uploadedSongId,
    handleCancel,
    userError,
    setUserError,
  };
}; 