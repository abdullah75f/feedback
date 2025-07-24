import { useState, useCallback } from 'react';
import { uploadSong } from '../../../api/api';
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
    handleFiles(files);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    handleFiles(files);
  };

  const handleFiles = (files: File[]) => {
    // Filter for audio files
    const audioFiles = files.filter(file => 
      file.type.startsWith('audio/') || 
      ['.mp3', '.wav', '.aac', '.flac'].some(ext => file.name.toLowerCase().endsWith(ext))
    );
    
    if (audioFiles.length === 0) {
      alert('No audio files found. Please select MP3, WAV, AAC, or FLAC files.');
      return;
    }

    // Check individual file sizes (100MB limit)
    const oversizedFiles = audioFiles.filter(file => file.size > 100 * 1024 * 1024);
    if (oversizedFiles.length > 0) {
      alert(`The following files exceed 100MB limit: ${oversizedFiles.map(f => f.name).join(', ')}`);
      return;
    }

    // Check total session size (1GB limit)
    const totalSize = audioFiles.reduce((sum, file) => sum + file.size, 0);
    if (totalSize > 1024 * 1024 * 1024) {
      alert('Total upload size exceeds 1GB limit. Please reduce the number of files.');
      return;
    }

    // Check if this is a folder upload (files have webkitRelativePath)
    const isFolderUpload = audioFiles.some(file => file.webkitRelativePath);
    
    if (isFolderUpload) {
      // Folder upload
      setSelectedFiles(audioFiles);
      setIsFolder(true);
      setSelectedFile(null);
      setShowMetadataForm(true);
    } else if (audioFiles.length === 1) {
      // Single file upload
      setSelectedFile(audioFiles[0]);
      setSelectedFiles([]);
      setIsFolder(false);
      setShowMetadataForm(true);
    } else {
      // Multiple individual files
      setSelectedFiles(audioFiles);
      setIsFolder(false);
      setSelectedFile(null);
      setShowMetadataForm(true);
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
        // Update file state to error
        setUploadSession(prev => ({
          ...prev,
          files: prev.files.map(f => 
            f.file === file 
              ? { ...f, status: 'error', error: response.data?.detail || 'Upload failed' }
              : f
          ),
          isUploading: false
        }));

        throw new Error(response.data?.detail || 'Upload failed');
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

  const startBatchUpload = useCallback(async (files: File[], metadataArray: {
    file: File;
    title: string;
    isrc?: string;
    commercial_release: string;
  }[]) => {
    // Initialize upload session with all files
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

    // Upload files sequentially
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const title = file.name.replace(/\.[^/.]+$/, ''); // Remove file extension
      
      try {
        // Update status to uploading
        setUploadSession(prev => ({
          ...prev,
          files: prev.files.map((f, index) => 
            index === i ? { ...f, status: 'uploading' } : f
          )
        }));

        // Find metadata for this file
        const fileMetadata = metadataArray.find(m => m.file === file);
        if (!fileMetadata) {
          console.error(`No metadata found for file: ${file.name}`);
          continue;
        }
        
        // Upload file
        const response = await uploadSong(file, fileMetadata.title, fileMetadata.isrc, fileMetadata.commercial_release);
        
        if (response.ok) {
          // Update status to completed
          setUploadSession(prev => ({
            ...prev,
            files: prev.files.map((f, index) => 
              index === i ? { ...f, status: 'completed', song: response.data } : f
            ),
            totalProgress: ((i + 1) / files.length) * 100
          }));
        } else {
          // Update status to error
          setUploadSession(prev => ({
            ...prev,
            files: prev.files.map((f, index) => 
              index === i ? { ...f, status: 'error', error: response.data?.detail || 'Upload failed' } : f
            )
          }));
        }
      } catch (error) {
        console.error(`Failed to upload ${file.name}:`, error);
        setUploadSession(prev => ({
          ...prev,
          files: prev.files.map((f, index) => 
            index === i ? { ...f, status: 'error', error: error instanceof Error ? error.message : 'Upload failed' } : f
          )
        }));
      }
    }

    // Mark upload session as complete
    setUploadSession(prev => ({
      ...prev,
      isUploading: false
    }));
  }, []);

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
  }, []);

  const cancelUpload = useCallback(() => {
    setUploadSession(prev => ({
      ...prev,
      isUploading: false
    }));
    setShowMetadataForm(false);
    setSelectedFile(null);
    setSelectedFiles([]);
    setIsFolder(false);
  }, []);

  return {
    isDragOver,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleFileSelect,
    uploadFile,
    startBatchUpload,
    uploadSession,
    showMetadataForm,
    selectedFile,
    selectedFiles,
    isFolder,
    clearUploadSession,
    cancelUpload,
    setShowMetadataForm
  };
}; 