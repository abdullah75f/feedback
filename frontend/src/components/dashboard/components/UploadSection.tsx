import React, { useState } from 'react';
import { UploadIcon } from '../icons/UploadIcon';
import { useFileUpload } from '../hooks/useFileUpload';
import { useBatchFileUpload } from '../hooks/useBatchFileUpload';
import { SongMetadataForm } from './SongMetadataForm';
import PrivacyConsentModal from '../../common/PrivacyConsentModal';
import type { Song } from '../../../types/song';
// import { uploadSong, updateSongMetadata } from '../../../api/api';

interface UploadSectionProps {
  onSongUploaded?: (song: Song) => void;
}

// interface FileMetadata {
//   file: File;
//   title: string;
//   isrc?: string;
//   commercial_release: string;
// }

export const UploadSection: React.FC<UploadSectionProps> = ({ onSongUploaded }) => {
  // Privacy consent state
  const [showPrivacyConsent, setShowPrivacyConsent] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<FileList | null>(null);
  const [pendingIsBatch, setPendingIsBatch] = useState(false);

  // Listen for batch upload completion
  React.useEffect(() => {
    const handleBatchUploadComplete = () => {
      if (onSongUploaded) {
        // Trigger refresh by calling onSongUploaded with a dummy song
        // The actual refresh will be handled by the dashboard
        onSongUploaded({} as Song);
      }
    };

    window.addEventListener('batchUploadComplete', handleBatchUploadComplete);
    return () => {
      window.removeEventListener('batchUploadComplete', handleBatchUploadComplete);
    };
  }, [onSongUploaded]);

  // Single upload logic
  const {
    isDragOver,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleFileSelect: handleSingleFileSelect,
    // uploadFile,
    uploadSession,
    showMetadataForm,
    selectedFile,
    // clearUploadSession,
    cancelUpload,
    // setShowMetadataForm,
    handleMetadataSubmitImmediate,
    handleCancel,
    userError,
  } = useFileUpload();

  // Batch upload logic
  const batchUpload = useBatchFileUpload();

  // Unified file select handler
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 1 && !files[0].webkitRelativePath) {
      // Single file upload - show privacy consent first
      setPendingFiles(e.target.files);
      setPendingIsBatch(false);
      setShowPrivacyConsent(true);
    } else {
      // Batch/folder upload - show privacy consent first
      setPendingFiles(e.target.files);
      setPendingIsBatch(true);
      setShowPrivacyConsent(true);
    }
  };

  const [isUploading] = useState(false);

  // Privacy consent handlers
  const handlePrivacyAccept = () => {
    setShowPrivacyConsent(false);
    if (pendingFiles) {
      if (pendingIsBatch) {
        // Create a new event-like object for batch upload
        const mockEvent = {
          target: { files: pendingFiles }
        } as React.ChangeEvent<HTMLInputElement>;
        batchUpload.handleBatchFileSelect(mockEvent);
      } else {
        // Create a new event-like object for single upload
        const mockEvent = {
          target: { files: pendingFiles }
        } as React.ChangeEvent<HTMLInputElement>;
        handleSingleFileSelect(mockEvent);
      }
      setPendingFiles(null);
    }
  };

  const handlePrivacyDecline = () => {
    setShowPrivacyConsent(false);
    setPendingFiles(null);
    // Reset all file inputs to ensure they can be used again
    const fileInputs = document.querySelectorAll('input[type="file"]') as NodeListOf<HTMLInputElement>;
    fileInputs.forEach(input => {
      input.value = '';
    });
  };

  // Show metadata form for single upload
  if (showMetadataForm && selectedFile && !batchUpload.showMetadataForm) {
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
  // Show metadata form for batch upload
  if (batchUpload.showMetadataForm && batchUpload.selectedFile) {
    // Find the index and total for batch uploads
    let fileIndex = null;
    let totalFiles = null;
    if (batchUpload.uploadSession.files && batchUpload.uploadSession.files.length > 1) {
      fileIndex = batchUpload.uploadSession.files.findIndex(f => f.file === batchUpload.selectedFile) + 1;
      totalFiles = batchUpload.uploadSession.files.length;
    }
    return (
      <div className="bg-gray-50 rounded-lg p-4 md:p-6 max-w-md mx-auto">
        <div className="mb-4 text-center">
          <div className="text-sm text-gray-500">Entering metadata for:</div>
          <div className="font-semibold text-gray-900">{batchUpload.selectedFile.name}</div>
          {fileIndex && totalFiles && (
            <div className="text-xs text-gray-400 mt-1">File {fileIndex} of {totalFiles}</div>
          )}
        </div>
        <SongMetadataForm
          onSubmit={(data, clearISRC) => batchUpload.handleMetadataSubmitImmediate(data, clearISRC)}
          onCancel={batchUpload.cancelCurrentFile}
          initialTitle={batchUpload.selectedFile?.name.replace(/\.[^/.]+$/, '') || ''}
          isLoading={batchUpload.isUploading}
        />
      </div>
    );
  }
  // Show upload progress for single upload
  if (
    uploadSession.isUploading ||
    (uploadSession.files.length > 0 && uploadSession.files.some(f => f.status === 'uploading' || f.status === 'completed' || f.status === 'error'))
  ) {
    // Only show if not in batch upload
    if (!batchUpload.isUploading && batchUpload.uploadSession.files.length === 0) {
      const fileState = uploadSession.files[0];
      return (
        <div className="bg-white rounded-xl shadow-lg p-6 max-w-md mx-auto flex flex-col items-center">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Uploading Your Song</h2>
          <div className="mb-4 w-full text-center">
            <div className="text-base font-medium text-gray-800 mb-1 truncate">{fileState.file.name}</div>
          </div>
          <div className="w-full mb-2">
            <div className="flex justify-between text-xs text-gray-500 mb-1">
              <span>Progress</span>
              <span>{fileState.progress}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
              <div
                className="bg-gradient-to-r from-blue-500 to-blue-700 h-4 rounded-full transition-all duration-500 animate-pulse"
                style={{ width: `${fileState.progress}%` }}
              ></div>
            </div>
          </div>
          {fileState.status === 'error' && (
            <div className="mb-4 w-full text-center">
              <div className="bg-red-100 text-red-800 px-4 py-2 rounded mb-4 font-medium">
                {fileState.error}
              </div>
            </div>
          )}
          <button
            onClick={cancelUpload}
            className="mt-4 w-full px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 transition-colors"
          >
            {fileState.status === 'error' ? 'Try Again' : 'Cancel Upload'}
          </button>
        </div>
      );
    }
  }
  // Show batch upload progress UI
  if (batchUpload.isUploading || (batchUpload.uploadSession.files.length > 0 && batchUpload.uploadSession.files.some(f => f.status === 'uploading' || f.status === 'completed'))) {
    const completedFiles = batchUpload.uploadSession.files.filter(f => f.status === 'completed').length;
    const totalFiles = batchUpload.uploadSession.files.length;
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
          {batchUpload.uploadSession.files.map((fileState, index) => (
            <div key={index} className="bg-white rounded-lg p-3 border border-gray-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-900 truncate flex-1 mr-2">
                  {fileState.file.webkitRelativePath || fileState.file.name}
                </span>
                <span className={`text-xs px-2 py-1 rounded-full ${
                  fileState.status === 'uploading' ? 'bg-blue-100 text-blue-800' :
                  fileState.status === 'processing' ? 'bg-yellow-100 text-yellow-800' :
                  fileState.status === 'completed' ? 'bg-green-100 text-green-800' :
                  fileState.status === 'cancelled' ? 'bg-gray-200 text-gray-600' :
                  'bg-red-100 text-red-800'
                }`}>
                  {fileState.status === 'uploading' && 'Uploading...'}
                  {fileState.status === 'processing' && 'Processing...'}
                  {fileState.status === 'completed' && 'Completed'}
                  {fileState.status === 'cancelled' && 'Cancelled'}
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
          onClick={batchUpload.cancelBatchUpload}
          className="mt-4 w-full px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 transition-colors"
        >
          Cancel Upload
        </button>
      </div>
    );
  }

  if (userError && !batchUpload.isUploading && batchUpload.uploadSession.files.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-6 max-w-md mx-auto flex flex-col items-center">
        <div className="mb-4 w-full text-center">
          <div className="bg-yellow-100 text-yellow-800 px-4 py-2 rounded mb-4 font-medium">
            {userError}
          </div>
        </div>
        <div className="bg-gray-50 rounded-lg border-2 border-dashed border-gray-200 p-4 md:p-6 w-full">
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
                  accept="audio/*,.mp3,.wav,.aac,.flac"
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
      </div>
    );
  }

  if (batchUpload.userError) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-6 max-w-md mx-auto flex flex-col items-center">
        <div className="mb-4 w-full text-center">
          <div className="bg-yellow-100 text-yellow-800 px-4 py-2 rounded mb-4 font-medium">
            {batchUpload.userError}
          </div>
        </div>
        <div className="bg-gray-50 rounded-lg border-2 border-dashed border-gray-200 p-4 md:p-6 w-full">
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
                  accept="audio/*,.mp3,.wav,.aac,.flac"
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
              accept="audio/*,.mp3,.wav,.aac,.flac"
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
      
      {/* Privacy Consent Modal */}
      <PrivacyConsentModal
        isVisible={showPrivacyConsent}
        onAccept={handlePrivacyAccept}
        onDecline={handlePrivacyDecline}
      />
      
      {/* Batch Upload Section */}
      {/* <BatchUploadSection /> */}
    </div>
  );
};

// --- BatchUploadSection: New Feature ---

// interface BatchFileUploadState {
//   file: File;
//   progress: number;
//   status: 'pending' | 'uploading' | 'completed' | 'error';
//   error?: string;
//   songId?: string;
// }

// const BatchUploadSection: React.FC = () => {
//   const [files, setFiles] = useState<BatchFileUploadState[]>([]);
//   const [currentIndex, setCurrentIndex] = useState(0);
//   const [showMetadataForm, setShowMetadataForm] = useState(false);
//   const [isUploading, setIsUploading] = useState(false);

//   // Handle file selection
//   const handleBatchFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
//     if (!e.target.files) return;
//     const fileStates = Array.from(e.target.files).map(file => ({
//       file,
//       progress: 0,
//       status: 'pending' as const,
//     }));
//     setFiles(fileStates);
//     setCurrentIndex(0);
//     setShowMetadataForm(false);
//   };

//   // Upload a single file and show metadata form after upload
//   const uploadNextFile = async (index: number) => {
//     if (index >= files.length) return;
//     setIsUploading(true);
//     const fileState = files[index];
//     try {
//       // Upload file
//       const result = await uploadSong(fileState.file, fileState.file.name, undefined, 'no');
//       if (result.ok) {
//         setFiles(prev =>
//           prev.map((f, i) =>
//             i === index ? { ...f, progress: 100, status: 'completed', songId: result.data.id } : f
//           )
//         );
//         setShowMetadataForm(true);
//       } else {
//         setFiles(prev =>
//           prev.map((f, i) =>
//             i === index ? { ...f, status: 'error', error: 'Upload failed' } : f
//           )
//         );
//         setIsUploading(false);
//       }
//     } catch (error) {
//       setFiles(prev =>
//         prev.map((f, i) =>
//           i === index ? { ...f, status: 'error', error: 'Upload failed' } : f
//         )
//       );
//       setIsUploading(false);
//     }
//   };

//   // Handle metadata submit for the current file
//   const handleMetadataSubmit = async (metadata: { title: string; isrc?: string; commercial_release: string }) => {
//     const fileState = files[currentIndex];
//     if (!fileState.songId) return;
//     await updateSongMetadata(fileState.songId, metadata);
//     setShowMetadataForm(false);
//     setCurrentIndex(prev => prev + 1);
//     setIsUploading(false);
//     // Start next upload if any
//     if (currentIndex + 1 < files.length) {
//       uploadNextFile(currentIndex + 1);
//     }
//   };

//   // Start batch upload
//   const startBatchUpload = () => {
//     if (files.length > 0) {
//       uploadNextFile(0);
//     }
//   };

//   // Overall progress
//   const completed = files.filter(f => f.status === 'completed').length;
//   const overallProgress = files.length > 0 ? (completed / files.length) * 100 : 0;

//   return (
//     <div className="bg-gray-50 rounded-lg border-2 border-dashed border-gray-200 p-4 md:p-6 mt-8">
//       <h2 className="text-lg font-semibold text-gray-900 mb-3 md:mb-4 text-center">Batch Upload Your Music</h2>
//       <input type="file" multiple accept=".mp3,.wav,.aac,.flac" onChange={handleBatchFileSelect} />
//       <button
//         className="mt-4 px-4 py-2 bg-blue-600 text-white rounded"
//         onClick={startBatchUpload}
//         disabled={isUploading || files.length === 0}
//       >
//         Start Batch Upload
//       </button>
//       <div className="mt-4">
//         <div>Overall Progress: {Math.round(overallProgress)}%</div>
//         <div className="w-full bg-gray-200 rounded-full h-3">
//           <div
//             className="bg-blue-600 h-3 rounded-full transition-all duration-300"
//             style={{ width: `${overallProgress}%` }}
//           ></div>
//         </div>
//       </div>
//       <div className="mt-4 space-y-2">
//         {files.map((f, i) => (
//           <div key={i} className="bg-white p-2 rounded shadow">
//             <div>{f.file.name}</div>
//             <div>Status: {f.status}</div>
//             <div>Progress: {f.progress}%</div>
//             {f.status === 'error' && <div className="text-red-600">{f.error}</div>}
//           </div>
//         ))}
//       </div>
//       {/* Show metadata form for the current file after upload */}
//       {showMetadataForm && files[currentIndex] && files[currentIndex].status === 'completed' && (
//         <SongMetadataForm
//           onSubmit={handleMetadataSubmit}
//           onCancel={() => {}}
//           initialTitle={files[currentIndex].file.name.replace(/\.[^/.]+$/, '')}
//           isLoading={isUploading}
//         />
//       )}
//     </div>
//   );
// };

// // --- Add the new batch upload section below the existing UI ---