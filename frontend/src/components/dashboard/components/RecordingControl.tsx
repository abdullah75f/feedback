import { GradientMic } from './GradientMic';
import { LiveAudioVisualizer } from './AudioVisualizer';
import { useRecording } from '../hooks/useRecording';

export const RecordingControl = () => {
  const { isRecording, recordingTime, handleToggleRecording } = useRecording();

  return (
    <div className="bg-gray-50 rounded-lg border border-gray-200 p-6 md:p-4">
      <div className="text-center">
        {/* Gradient Mic Button */}
        <div className="flex justify-center mb-6 md:mb-3">
          <GradientMic 
            recording={isRecording} 
            onToggle={handleToggleRecording}
          />
        </div>

        {/* Audio Bars Icon */}
        <div className="flex justify-center mb-6 md:mb-3">
          <LiveAudioVisualizer isRecording={isRecording} />
        </div>

        {/* Title */}
        <h2 className="text-xl md:text-xl font-semibold text-gray-900 mb-3 md:mb-2">
          Track Your Set
        </h2>

        {/* Status */}
        <p className="text-sm md:text-sm text-gray-500 mb-6 md:mb-3">
          {isRecording ? 'Recording in progress...' : 'Ready to track'}
        </p>

        {/* Timer */}
        <div className="text-4xl md:text-3xl font-bold text-gray-900 mb-4 md:mb-2">
          {recordingTime}
        </div>

        {/* Location */}
        <p className="text-sm text-gray-500 mb-8 md:mb-4">
          Location: Unknown
        </p>

        {/* Start Recording Button */}
        <button
          onClick={handleToggleRecording}
          className={`px-8 py-3 md:px-6 md:py-2 rounded-lg font-medium transition-colors text-white ${
            isRecording 
              ? 'bg-gray-600 hover:bg-gray-700' 
              : 'bg-red-500 hover:bg-red-600'
          }`}
        >
          {isRecording ? 'Stop Recording' : 'Start Recording'}
        </button>
      </div>
    </div>
  );
}; 