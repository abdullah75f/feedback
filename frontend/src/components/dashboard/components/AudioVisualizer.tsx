import waveBlack  from "../../../assets/Wave_Motion_black.mp4";
import waveWhite from '../../../assets/Wave_Motion_white.mp4';

// Static audio bars icon
// const AudioBarsIcon = ({ isRecording }: { isRecording?: boolean }) => (
//   <svg width="64" height="32" viewBox="0 0 64 32" fill="none" xmlns="http://www.w3.org/2000/svg">
//     <rect x="0" y="12" width="4" height="8" rx="2" fill={isRecording ? "#8B5CF6" : "#D1D5DB"}/>
//     <rect x="8" y="4" width="4" height="24" rx="2" fill={isRecording ? "#06B6D4" : "#D1D5DB"}/>
//     <rect x="16" y="16" width="4" height="16" rx="2" fill={isRecording ? "#10B981" : "#D1D5DB"}/>
//     <rect x="24" y="8" width="4" height="16" rx="2" fill={isRecording ? "#F59E0B" : "#D1D5DB"}/>
//     <rect x="32" y="20" width="4" height="12" rx="2" fill={isRecording ? "#EF4444" : "#D1D5DB"}/>
//     <rect x="40" y="0" width="4" height="32" rx="2" fill={isRecording ? "#8B5CF6" : "#D1D5DB"}/>
//     <rect x="48" y="12" width="4" height="20" rx="2" fill={isRecording ? "#06B6D4" : "#D1D5DB"}/>
//     <rect x="56" y="16" width="4" height="16" rx="2" fill={isRecording ? "#10B981" : "#D1D5DB"}/>
//   </svg>
// );

// Live audio visualizer component (replaced with client-provided video)
export const LiveAudioVisualizer = ({ isRecording, isPaused = false }: { isRecording: boolean; isPaused?: boolean }) => {
  // Aesthetic: light card, rounded, subtle ring/shadow; prefer white wave when recording
  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="relative w-full h-44 md:h-64 rounded-2xl overflow-hidden shadow-xl ring-1 ring-gray-200 bg-white">
        {isRecording ? (
          <>
            <video
              autoPlay={!isPaused}
              muted
              loop
              playsInline
              className={`absolute inset-0 w-full h-full object-cover transition-all duration-300 ${
                isPaused ? 'brightness-75 saturate-50' : 'brightness-110 saturate-110'
              }`}
              aria-label={isPaused ? "Recording paused" : "Listening for music"}
            >
              {/* Prefer white variant; fall back to black */}
              <source src={waveWhite} type="video/mp4" />
              <source src={waveBlack} type="video/mp4" />
            </video>
            {/* Soft top gradient for depth */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-white/20 to-transparent" />
            {/* Status pill */}
            <div className={`absolute top-3 left-3 flex items-center gap-2 rounded-full backdrop-blur px-3 py-1 text-xs font-medium ring-1 transition-all duration-300 ${
              isPaused 
                ? 'bg-amber-100/80 text-amber-700 ring-amber-200' 
                : 'bg-white/80 text-gray-700 ring-gray-200'
            }`}>
              <span className={`inline-block h-2 w-2 rounded-full transition-all duration-300 ${
                isPaused 
                  ? 'bg-amber-500' 
                  : 'bg-emerald-500 animate-pulse'
              }`} />
              {isPaused ? 'Paused' : 'Listening...'}
            </div>
          </>
        ) : (
          <>
            {/* Idle background base */}
            <div className="absolute inset-0 bg-gradient-to-br from-slate-50 to-white" />
            {/* Soft aurora glows (very subtle) */}
            <div className="absolute -top-10 -left-10 h-40 w-40 bg-emerald-300/15 blur-3xl rounded-full" />
            <div className="absolute -bottom-12 -right-8 h-48 w-48 bg-cyan-300/15 blur-3xl rounded-full" />
            {/* Subtle dot pattern */}
            <div
              className="absolute inset-0 opacity-[0.05]"
              style={{
                backgroundImage: 'radial-gradient(currentColor 1px, transparent 1px)',
                backgroundSize: '14px 14px',
                color: '#000'
              }}
            />
            {/* Idle center callout */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="rounded-xl bg-white/85 backdrop-blur px-4 py-3 text-center ring-1 ring-gray-200 shadow-md">
                <div className="text-sm font-semibold text-gray-800">Ready to record</div>
                <div className="text-xs text-gray-500 mt-1">Tap the mic to start</div>
              </div>
            </div>
            {/* Gentle hint arrow toward mic (desktop) */}
            <svg
              className="hidden md:block absolute bottom-6 right-24 text-emerald-500/70"
              width="56"
              height="56"
              viewBox="0 0 56 56"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M6 42c10-10 22-12 34-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M39 34l4 6-7 1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </>
        )}
      </div>
    </div>
  );
};