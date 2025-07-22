import { UploadIcon } from '../icons/UploadIcon';
import { useFileUpload } from '../hooks/useFileUpload';

export const UploadSection = () => {
  const {
    isDragOver,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleFileSelect
  } = useFileUpload();

  return (
    <div className="bg-gray-50 rounded-lg border-2 border-dashed border-gray-200 p-4 md:p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-3 md:mb-4">Upload Your Music</h2>
      
      <div
        className={`border-2 border-dashed rounded-lg p-6 md:p-8 text-center transition-colors ${
          isDragOver
            ? 'border-blue-400 bg-blue-50'
            : 'border-gray-300 bg-white hover:border-gray-400'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="flex justify-center">
          <UploadIcon />
        </div>
        <h3 className="mt-3 md:mt-4 text-base md:text-lg font-medium text-gray-900">
          Drag and drop your audio files
        </h3>
        <p className="mt-1 md:mt-2 text-sm text-gray-500">or click to browse</p>
        
        <div className="mt-3 md:mt-4 text-xs text-gray-400">
          <p>Supports MP3, WAV, AAC, FLAC • Max 100MB per file • 1GB per session</p>
        </div>

        <label className="mt-4 md:mt-6 inline-block">
          <input
            type="file"
            multiple
            accept=".mp3,.wav,.aac,.flac"
            onChange={handleFileSelect}
            className="hidden"
          />
          <span className="bg-black text-white px-6 py-2 rounded-lg text-sm font-medium cursor-pointer hover:bg-gray-800 transition-colors">
            Choose Files
          </span>
        </label>
      </div>
    </div>
  );
}; 