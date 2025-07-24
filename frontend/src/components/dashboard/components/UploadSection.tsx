import React, { useState } from 'react';
import { UploadIcon } from '../icons/UploadIcon';
import { useFileUpload } from '../hooks/useFileUpload';
import { SongMetadataForm } from './SongMetadataForm';
import type { Song } from '../../../types/song';

interface UploadSectionProps {
  onSongUploaded?: (song: Song) => void;
}

interface FileMetadata {
  file: File;
  title: string;
  isrc?: string;
  commercial_release: string;
}

export const UploadSection: React.FC<UploadSectionProps> = ({ onSongUploaded }) => {
  const {
    isDragOver,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleFileSelect,
    uploadFile,
    uploadSession,
    showMetadataForm,
    selectedFile,
    selectedFiles,
    isFolder,
    clearUploadSession,
    cancelUpload,
    setShowMetadataForm,
    startBatchUpload,
    handleMetadataSubmitImmediate,
    handleCancel,
  } = useFileUpload();

  const [isUploading, setIsUploading] = useState(false);
  const [fileMetadata, setFileMetadata] = useState<FileMetadata[]>([]);
  const [currentFileIndex, setCurrentFileIndex] = useState(0);

  const handleMetadataSubmit = async (metadata: {
    title: string;
    isrc?: string;
    commercial_release: string;
  }, clearISRC?: () => void) => {
    setIsUploading(true);
    try {
      if (isFolder && selectedFiles.length > 0) {
        // For folder uploads, collect metadata for each file
        if (currentFileIndex < selectedFiles.length - 1) {
          setFileMetadata(prev => [...prev, {
            file: selectedFiles[currentFileIndex],
            ...metadata
          }]);
          setCurrentFileIndex(prev => prev + 1);
          setIsUploading(false);
          if (clearISRC) clearISRC();
          return;
        } else {
          // Last file, add metadata and start batch upload
          const finalMetadata = [...fileMetadata, {
            file: selectedFiles[currentFileIndex],
            ...metadata
          }];
          await startBatchUpload(selectedFiles, finalMetadata);
          // Only call onSongUploaded once after all uploads
          setTimeout(() => {
            clearUploadSession();
            if (onSongUploaded) onSongUploaded({} as any); // Just to trigger refresh
          }, 500);
          if (clearISRC) clearISRC();
        }
      } else if (selectedFile) {
        // Single file upload - show progress
        const song = await uploadFile(
          selectedFile,
          metadata.title,
          metadata.isrc,
          metadata.commercial_release
        );
        if (song) onSongUploaded?.(song);
        setTimeout(() => {
          clearUploadSession();
        }, 2000);
        if (clearISRC) clearISRC();
      }
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setIsUploading(false);
    }
  };

  // Show metadata form for individual files
  if (showMetadataForm && selectedFile && !isFolder) {
    // Show metadata form only after upload completes
    return (
      <div className="bg-gray-50 rounded-lg p-4 md:p-6 max-w-md mx-auto">
        <SongMetadataForm
          onSubmit={(data, clearISRC) => handleMetadataSubmitImmediate(data, clearISRC)}
          onCancel={() => handleCancel(() => onSongUploaded?.({} as any))}
          initialTitle={selectedFile?.name.replace(/\.[^/.]+$/, '') || ''}
          isLoading={isUploading}
        />
      </div>
    );
  }

  // Show upload progress
  if (uploadSession.isUploading || (uploadSession.files.length > 0 && uploadSession.files.some(f => f.status === 'uploading' || f.status === 'completed'))) {
    const completedFiles = uploadSession.files.filter(f => f.status === 'completed').length;
    const totalFiles = uploadSession.files.length;
    const progressPercentage = totalFiles > 0 ? (completedFiles / totalFiles) * 100 : 0;
    
    return (
      <div className="bg-gray-50 rounded-lg p-4 md:p-6 max-w-md mx-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Uploading...</h2>
          <span className="text-sm text-gray-500">
            {completedFiles} of {totalFiles} files
          </span>
        </div>
        
        {/* Overall progress */}
        <div className="mb-4">
          <div className="flex justify-between text-sm text-gray-600 mb-1">
            <span>Overall Progress</span>
            <span>{Math.round(progressPercentage)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div 
              className="bg-blue-600 h-3 rounded-full transition-all duration-300"
              style={{ width: `${progressPercentage}%` }}
            ></div>
          </div>
        </div>
        
        {/* Individual file progress */}
        <div className="space-y-3 max-h-64 overflow-y-auto">
          {uploadSession.files.map((fileState, index) => (
            <div key={index} className="bg-white rounded-lg p-3 border border-gray-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-900 truncate flex-1 mr-2">
                  {fileState.file.webkitRelativePath || fileState.file.name}
                </span>
                <span className={`text-xs px-2 py-1 rounded-full ${
                  fileState.status === 'uploading' ? 'bg-blue-100 text-blue-800' :
                  fileState.status === 'processing' ? 'bg-yellow-100 text-yellow-800' :
                  fileState.status === 'completed' ? 'bg-green-100 text-green-800' :
                  'bg-red-100 text-red-800'
                }`}>
                  {fileState.status === 'uploading' && 'Uploading...'}
                  {fileState.status === 'processing' && 'Processing...'}
                  {fileState.status === 'completed' && 'Completed'}
                  {fileState.status === 'error' && 'Error'}
                </span>
              </div>
              
              {fileState.status === 'uploading' && (
                <div className="w-full bg-gray-200 rounded-full h-1.5 relative">
                  <div 
                    className="bg-green-600 h-1.5 rounded-full transition-all duration-300"
                    style={{ width: `${fileState.progress}%` }}
                  >
                    {/* Show percentage inside the bar if wide enough */}
                    {fileState.progress > 15 && (
                      <span className="absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 text-xs text-white font-semibold select-none">
                        {fileState.progress}%
                      </span>
                    )}
                  </div>
                  {/* Show percentage to the right if bar is too small */}
                  {fileState.progress <= 15 && (
                    <span className="absolute right-2 top-1/2 transform -translate-y-1/2 text-xs text-green-700 font-semibold select-none">
                      {fileState.progress}%
                    </span>
                  )}
                </div>
              )}
              
              {fileState.status === 'error' && (
                <p className="text-xs text-red-600 mt-1">{fileState.error}</p>
              )}
            </div>
          ))}
        </div>
        
        <button
          onClick={cancelUpload}
          className="mt-4 w-full px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 transition-colors"
        >
          Cancel Upload
        </button>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 rounded-lg border-2 border-dashed border-gray-200 p-4 md:p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-3 md:mb-4 text-center">Upload Your Music</h2>
      
      <div
        className={`border-2 border-dashed rounded-lg p-4 md:p-6 text-center transition-colors ${
          isDragOver
            ? 'border-blue-400 bg-blue-50'
            : 'border-gray-300 bg-white hover:border-gray-400'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="flex justify-center mb-4">
          <UploadIcon />
        </div>
        <h3 className="text-base md:text-lg font-medium text-gray-900 mb-2">
          Drag and drop your audio files or folders
        </h3>
        <p className="text-sm text-gray-500 mb-4">or click to browse</p>
        
        <div className="text-xs text-gray-400 mb-4">
          <p>Supports MP3, WAV, AAC, FLAC • Max 100MB per file • 1GB per session</p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <label className="inline-block">
            <input
              type="file"
              multiple
              accept=".mp3,.wav,.aac,.flac"
              onChange={handleFileSelect}
              className="hidden"
            />
            <span className="bg-black text-white px-6 py-3 rounded-lg text-sm font-medium cursor-pointer hover:bg-gray-800 transition-colors block text-center">
              Choose Files
            </span>
          </label>
          <label className="inline-block">
            <input
              type="file"
              multiple
              {...{ webkitdirectory: "", directory: "" }}
              onChange={handleFileSelect}
              className="hidden"
            />
            <span className="bg-gray-600 text-white px-6 py-3 rounded-lg text-sm font-medium cursor-pointer hover:bg-gray-700 transition-colors block text-center">
              Choose Folder
            </span>
          </label>
        </div>
      </div>
    </div>
  );
};