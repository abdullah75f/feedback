import { useState, useEffect, useRef } from 'react';
import logo from '../../assets/Round Logo.png';

// Upload icon (cloud with arrow)
const UploadIcon = () => (
  <svg width="38" height="42" viewBox="0 0 38 42" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-gray-400">
    <path d="M9.00015 29.0001C7.03018 29.0023 5.12866 28.2775 3.65989 26.9647C2.19112 25.6519 1.25838 23.8433 1.04037 21.8854C0.822359 19.9275 1.33441 17.958 2.47842 16.3543C3.62242 14.7505 5.31795 13.6253 7.24015 13.1941C6.68399 10.6002 7.181 7.89172 8.62184 5.66435C10.0627 3.43698 12.3293 1.87321 14.9231 1.31705C17.517 0.760896 20.2255 1.25791 22.4529 2.69875C24.6802 4.13959 26.244 6.40624 26.8001 9.00005H27.0001C29.4801 8.99756 31.8724 9.91662 33.7128 11.5788C35.5532 13.241 36.7103 15.5277 36.9596 17.9951C37.2088 20.4624 36.5323 22.9344 35.0615 24.931C33.5907 26.9277 31.4305 28.3066 29.0001 28.8001M25.0001 23.0001L19.0001 17.0001M19.0001 17.0001L13.0001 23.0001M19.0001 17.0001V41.0001" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

interface GradientMicProps {
  recording: boolean;
  onToggle: () => void;
}

// Gradient microphone button
const GradientMic = ({ recording, onToggle }: GradientMicProps) => (
  <div
    className={`w-20 h-20 md:w-32 md:h-32 rounded-full flex items-center justify-center shadow-lg transition-all duration-200 cursor-pointer hover:ring-4 hover:ring-blue-400 hover:shadow-blue-200 hover:scale-105`}
    style={{ background: 'linear-gradient(45deg, #8A2BE2 0%, #8A2BE2 50%, #00BFFF 75%, #B4FF39 100%)' }}
    onClick={onToggle}
    title={recording ? 'Stop Recording' : 'Start Recording'}
    tabIndex={0}
    role="button"
    aria-pressed={recording}
  >
    <svg width="21" height="27" viewBox="0 0 21 27" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path fillRule="evenodd" clipRule="evenodd" d="M6 4.5C6 3.30653 6.47411 2.16193 7.31802 1.31802C8.16193 0.474106 9.30653 0 10.5 0C11.6935 0 12.8381 0.474106 13.682 1.31802C14.5259 2.16193 15 3.30653 15 4.5V10.5C15 11.6935 14.5259 12.8381 13.682 13.682C12.8381 14.5259 11.6935 15 10.5 15C9.30653 15 8.16193 14.5259 7.31802 13.682C6.47411 12.8381 6 11.6935 6 10.5V4.5ZM12 20.895C14.4993 20.5339 16.7848 19.2844 18.4378 17.3752C20.0907 15.4661 21.0003 13.0253 21 10.5C21 10.1022 20.842 9.72064 20.5607 9.43934C20.2794 9.15804 19.8978 9 19.5 9C19.1022 9 18.7206 9.15804 18.4393 9.43934C18.158 9.72064 18 10.1022 18 10.5C18 12.4891 17.2098 14.3968 15.8033 15.8033C14.3968 17.2098 12.4891 18 10.5 18C8.51088 18 6.60322 17.2098 5.1967 15.8033C3.79018 14.3968 3 12.4891 3 10.5C3 10.1022 2.84196 9.72064 2.56066 9.43934C2.27936 9.15804 1.89782 9 1.5 9C1.10218 9 0.720644 9.15804 0.43934 9.43934C0.158035 9.72064 9.29041e-08 10.1022 9.29041e-08 10.5C-0.000335643 13.0253 0.909301 15.4661 2.56223 17.3752C4.21516 19.2844 6.50068 20.5339 9 20.895V24H4.5C4.10218 24 3.72064 24.158 3.43934 24.4393C3.15804 24.7206 3 25.1022 3 25.5C3 25.8978 3.15804 26.2794 3.43934 26.5607C3.72064 26.842 4.10218 27 4.5 27H16.5C16.8978 27 17.2794 26.842 17.5607 26.5607C17.842 26.2794 18 25.8978 18 25.5C18 25.1022 17.842 24.7206 17.5607 24.4393C17.2794 24.158 16.8978 24 16.5 24H12V20.895Z" fill="white"/>
    </svg>
  </div>
);

// Audio bars visualization icon
const AudioBarsIcon = ({ isRecording }: { isRecording?: boolean }) => (
  <svg width="64" height="32" viewBox="0 0 64 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="12" width="4" height="8" rx="2" fill={isRecording ? "#8B5CF6" : "#D1D5DB"}/>
    <rect x="8" y="4" width="4" height="24" rx="2" fill={isRecording ? "#06B6D4" : "#D1D5DB"}/>
    <rect x="16" y="16" width="4" height="16" rx="2" fill={isRecording ? "#10B981" : "#D1D5DB"}/>
    <rect x="24" y="8" width="4" height="16" rx="2" fill={isRecording ? "#F59E0B" : "#D1D5DB"}/>
    <rect x="32" y="20" width="4" height="12" rx="2" fill={isRecording ? "#EF4444" : "#D1D5DB"}/>
    <rect x="40" y="0" width="4" height="32" rx="2" fill={isRecording ? "#8B5CF6" : "#D1D5DB"}/>
    <rect x="48" y="12" width="4" height="20" rx="2" fill={isRecording ? "#06B6D4" : "#D1D5DB"}/>
    <rect x="56" y="16" width="4" height="16" rx="2" fill={isRecording ? "#10B981" : "#D1D5DB"}/>
  </svg>
);

// Live audio visualizer component
const LiveAudioVisualizer = ({ isRecording }: { isRecording: boolean }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isRecording) return;
    
    let audioCtx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let dataArray: Uint8Array<ArrayBuffer> | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let animationId: number | null = null;
    let stream: MediaStream | null = null;

    async function setupAudio() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioCtx = new AudioContext();
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 32;
        dataArray = new Uint8Array(analyser.frequencyBinCount) as Uint8Array<ArrayBuffer>;

        source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        function draw() {
          if (!isRecording || !analyser || !dataArray || !ctx) return;
          animationId = requestAnimationFrame(draw);
          analyser.getByteFrequencyData(dataArray);

          ctx.clearRect(0, 0, 64, 32);

          const barWidth = 4;
          const spacing = 4;
          const colors = ['#8B5CF6', '#06B6D4', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4', '#10B981'];
          
          for (let i = 0; i < 8; i++) {
            const barHeight = (dataArray[i] / 255) * 32;
            const x = i * (barWidth + spacing);
            const y = 32 - barHeight;
            
            ctx.fillStyle = colors[i];
            ctx.fillRect(x, y, barWidth, barHeight);
          }
        }
        draw();
      } catch (error) {
        console.error('Error accessing microphone:', error);
      }
    }
    
    setupAudio();

    return () => {
      if (animationId) cancelAnimationFrame(animationId);
      if (audioCtx) audioCtx.close();
      if (stream) stream.getTracks().forEach(track => track.stop());
    };
  }, [isRecording]);

  if (!isRecording) {
    return <AudioBarsIcon isRecording={false} />;
  }

  return (
    <canvas
      ref={canvasRef}
      width={64}
      height={32}
      className="block"
    />
  );
};

// Small upload icon for navigation
const UploadIconSmall = () => (
  <svg width="20" height="22" viewBox="0 0 20 22" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4.99959 14.9995C4.0146 15.0006 3.06384 14.6383 2.32945 13.9819C1.59507 13.3254 1.1287 12.4211 1.0197 11.4422C0.910691 10.4633 1.16672 9.47853 1.73872 8.67665C2.31072 7.87477 3.15848 7.31214 4.11959 7.09654C3.84151 5.79963 4.09001 4.44537 4.81043 3.33169C5.53085 2.218 6.66418 1.43612 7.96109 1.15804C9.25799 0.87996 10.6123 1.12846 11.7259 1.84889C12.8396 2.56931 13.6215 3.70263 13.8996 4.99954H13.9996C15.2395 4.99829 16.4357 5.45782 17.3559 6.28891C18.2761 7.12001 18.8547 8.26337 18.9793 9.49704C19.1039 10.7307 18.7657 11.9667 18.0303 12.965C17.2949 13.9633 16.2147 14.6528 14.9996 14.8995M12.9996 11.9995L9.99959 8.99954M9.99959 8.99954L6.99959 11.9995M9.99959 8.99954V20.9995" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

// Reports icon
const ReportIcon = () => (
  <svg width="16" height="20" viewBox="0 0 16 20" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M5 10H11M5 14H11M13 19H3C2.46957 19 1.96086 18.7893 1.58579 18.4142C1.21071 18.0391 1 17.5304 1 17V3C1 2.46957 1.21071 1.96086 1.58579 1.58579C1.96086 1.21071 2.46957 1 3 1H8.586C8.8512 1.00006 9.10551 1.10545 9.293 1.293L14.707 6.707C14.8946 6.89449 14.9999 7.1488 15 7.414V17C15 17.5304 14.7893 18.0391 14.4142 18.4142C14.0391 18.7893 13.5304 19 13 19Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

// Home icon
const HomeIcon = ({ active }: { active?: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M10.8487 0.751734C10.6237 0.526769 10.3185 0.400391 10.0003 0.400391C9.6821 0.400391 9.37693 0.526769 9.15189 0.751734L0.751893 9.15173C0.533303 9.37806 0.41235 9.68118 0.415084 9.99581C0.417819 10.3105 0.544021 10.6114 0.766511 10.8339C0.989001 11.0564 1.28998 11.1826 1.60461 11.1853C1.91925 11.1881 2.22237 11.0671 2.44869 10.8485L2.80029 10.4969V18.4001C2.80029 18.7184 2.92672 19.0236 3.15177 19.2487C3.37681 19.4737 3.68203 19.6001 4.00029 19.6001H6.40029C6.71855 19.6001 7.02378 19.4737 7.24882 19.2487C7.47386 19.0236 7.60029 18.7184 7.60029 18.4001V16.0001C7.60029 15.6819 7.72672 15.3766 7.95177 15.1516C8.17681 14.9266 8.48203 14.8001 8.80029 14.8001H11.2003C11.5186 14.8001 11.8238 14.9266 12.0488 15.1516C12.2739 15.3766 12.4003 15.6819 12.4003 16.0001V18.4001C12.4003 18.7184 12.5267 19.0236 12.7518 19.2487C12.9768 19.4737 13.282 19.6001 13.6003 19.6001H16.0003C16.3186 19.6001 16.6238 19.4737 16.8488 19.2487C17.0739 19.0236 17.2003 18.7184 17.2003 18.4001V10.4969L17.5519 10.8485C17.7782 11.0671 18.0813 11.1881 18.396 11.1853C18.7106 11.1826 19.0116 11.0564 19.2341 10.8339C19.4566 10.6114 19.5828 10.3105 19.5855 9.99581C19.5882 9.68118 19.4673 9.37806 19.2487 9.15173L10.8487 0.751734Z" fill={active ? 'black' : '#A3A3A3'}/>
  </svg>
);

// User icon
const UserIcon = () => (
  <svg width="16" height="20" viewBox="0 0 16 20" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 5C12 6.06087 11.5786 7.07828 10.8284 7.82843C10.0783 8.57857 9.06087 9 8 9C6.93913 9 5.92172 8.57857 5.17157 7.82843C4.42143 7.07828 4 6.06087 4 5C4 3.93913 4.42143 2.92172 5.17157 2.17157C5.92172 1.42143 6.93913 1 8 1C9.06087 1 10.0783 1.42143 10.8284 2.17157C11.5786 2.92172 12 3.93913 12 5ZM8 12C6.14348 12 4.36301 12.7375 3.05025 14.0503C1.7375 15.363 1 17.1435 1 19H15C15 17.1435 14.2625 15.363 12.9497 14.0503C11.637 12.7375 9.85652 12 8 12Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

interface Song {
  id: string;
  title: string;
  isrc: string;
  duration: string;
  status: 'Verified' | 'Pending';
  uploadDate: string;
}

interface SetHistory {
  id: string;
  date: string;
  duration: string;
  songs: number;
  location: string;
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<'upload' | 'track'>('upload');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState('00:00');
  const [seconds, setSeconds] = useState(0);
  const timerRef = useRef<number | null>(null);

  // Sample data
  const songs: Song[] = [
    {
      id: '1',
      title: 'Summer Vibes',
      isrc: 'USRC17607839',
      duration: '3:24',
      status: 'Verified',
      uploadDate: '2024-01-15'
    },
    {
      id: '2',
      title: 'Night Drive',
      isrc: 'USRC17607840',
      duration: '4:12',
      status: 'Pending',
      uploadDate: '2024-01-14'
    }
  ];

  const setHistory: SetHistory[] = [
    {
      id: '1',
      date: '2024-01-10',
      duration: '2:15:30',
      songs: 12,
      location: 'Los Angeles, CA'
    },
    {
      id: '2',
      date: '2024-01-08',
      duration: '1:45:20',
      songs: 8,
      location: 'San Francisco, CA'
    }
  ];

  const filteredSongs = songs.filter(song => 
    song.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    song.isrc.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
    // Handle file drop logic here
    const files = Array.from(e.dataTransfer.files);
    console.log('Dropped files:', files);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    console.log('Selected files:', files);
  };

  const handleStartRecording = () => {
    setIsRecording(!isRecording);
  };

  // Timer effect
  useEffect(() => {
    if (isRecording) {
      timerRef.current = window.setInterval(() => {
        setSeconds(prev => {
          const newSeconds = prev + 1;
          const minutes = Math.floor(newSeconds / 60);
          const remainingSeconds = newSeconds % 60;
          setRecordingTime(`${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`);
          return newSeconds;
        });
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setSeconds(0);
      setRecordingTime('00:00');
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isRecording]);

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <img src={logo} alt="Feedback Logo" className="w-10 h-10" />
          <h1 className="text-xl font-semibold text-gray-900">Artist Dashboard</h1>
        </div>
        <button className="rounded-full bg-gray-100 p-2 hover:bg-gray-200 transition-colors">
          <UserIcon />
        </button>
      </header>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="flex px-4">
          <button
            onClick={() => setActiveTab('upload')}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'upload'
                ? 'border-black text-black'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Upload Songs
          </button>
            <button
            onClick={() => setActiveTab('track')}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'track'
                ? 'border-black text-black'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
            >
            Track Your Set
            </button>
        </nav>
      </div>

            {/* Main Content */}
      <main className="flex-1 p-3 pb-20 md:p-4">
        {activeTab === 'upload' && (
          <div className="space-y-4 md:space-y-6">
            {/* Upload Section */}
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

            {/* Uploaded Songs Section */}
            <div className="bg-white rounded-lg border border-gray-200">
              <div className="p-4 border-b border-gray-200">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <h3 className="text-base font-medium text-gray-900">Uploaded Songs</h3>
                  <div className="flex flex-col gap-2 md:flex-row md:gap-3">
                    <input
                      type="text"
                      placeholder="Search songs..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <button className="bg-black text-white px-3 py-2 rounded text-sm font-medium hover:bg-gray-800 transition-colors">
                      Export CSV
                    </button>
                  </div>
                </div>
              </div>

              {/* Unified Table for Mobile and Desktop */}
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Title</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">ISRC</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Duration</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Status</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {filteredSongs.map((song) => (
                      <tr key={song.id} className="border-b border-gray-100 last:border-b-0">
                        <td className="px-4 py-4">
                          <div className="font-medium text-gray-900 text-sm">{song.title}</div>
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-500">{song.isrc}</td>
                        <td className="px-4 py-4 text-sm text-gray-500">{song.duration}</td>
                        <td className="px-4 py-4">
                          <span
                            className={`px-2 py-1 rounded text-xs font-medium ${
                              song.status === 'Verified'
                                ? 'bg-green-500 text-white'
                                : 'bg-orange-500 text-white'
                            }`}
                          >
                            {song.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filteredSongs.length === 0 && (
                <div className="p-6 text-center text-gray-500">
                  <p className="text-sm">No songs found matching your search.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'track' && (
          <div className="space-y-4 md:space-y-4">
            {/* Track Your Set Main Card */}
            <div className="bg-gray-50 rounded-lg border border-gray-200 p-6 md:p-4">
              <div className="text-center">
                {/* Gradient Mic Button */}
                <div className="flex justify-center mb-6 md:mb-3">
                  <GradientMic 
                    recording={isRecording} 
                    onToggle={handleStartRecording}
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
                  onClick={handleStartRecording}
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

                        {/* Set History Section */}
            <div className="bg-gray-50 rounded-lg border border-gray-200">
              <div className="p-4 md:p-3 border-b border-gray-200">
                <h3 className="text-lg md:text-base font-semibold text-gray-900">Set History</h3>
              </div>

              {/* Mobile Table */}
              <div className="block md:hidden overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-white">
                    <tr className="border-b border-gray-200">
                      <th className="px-3 py-3 text-left text-sm font-medium text-gray-900">Date</th>
                      <th className="px-3 py-3 text-left text-sm font-medium text-gray-900">Duration</th>
                      <th className="px-3 py-3 text-left text-sm font-medium text-gray-900">Songs</th>
                      <th className="px-3 py-3 text-left text-sm font-medium text-gray-900">Location</th>
                      <th className="px-3 py-3 text-left text-sm font-medium text-gray-900">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {setHistory.map((set) => (
                      <tr key={set.id} className="border-b border-gray-200 last:border-b-0">
                        <td className="px-3 py-3 text-sm text-gray-900">{set.date}</td>
                        <td className="px-3 py-3 text-sm text-gray-500">{set.duration}</td>
                        <td className="px-3 py-3 text-sm text-gray-500">{set.songs}</td>
                        <td className="px-3 py-3 text-sm text-gray-500">{set.location}</td>
                        <td className="px-3 py-3">
                          <button className="text-blue-600 hover:text-blue-800 text-sm">
                            View Report
          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block">
                <table className="w-full">
                  <thead className="bg-white">
                    <tr className="border-b border-gray-200">
                      <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Date</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Duration</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Songs</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Location</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {setHistory.map((set) => (
                      <tr key={set.id} className="border-b border-gray-200 last:border-b-0">
                        <td className="px-4 py-3 text-sm text-gray-900">{set.date}</td>
                        <td className="px-4 py-3 text-sm text-gray-500">{set.duration}</td>
                        <td className="px-4 py-3 text-sm text-gray-500">{set.songs}</td>
                        <td className="px-4 py-3 text-sm text-gray-500">{set.location}</td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            <button className="text-blue-600 hover:text-blue-800 text-sm">View Report</button>
                            <button className="text-blue-600 hover:text-blue-800 text-sm">Export PDF</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {setHistory.length === 0 && (
                <div className="p-6 md:p-4 text-center text-gray-500">
                  <p className="text-sm md:text-sm">No set history available.</p>
                </div>
              )}
            </div>
        </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-2 py-1.5 md:px-4 md:py-2">
        <div className="flex justify-around items-center max-w-md mx-auto">
          <button className="flex flex-col items-center text-black p-1">
          <HomeIcon active />
            <span className="text-xs font-semibold mt-0.5">Home</span>
          </button>
          <button className="flex flex-col items-center text-gray-400 p-1">
            <UploadIconSmall />
            <span className="text-xs mt-0.5">Upload</span>
          </button>
          <button className="flex flex-col items-center text-gray-400 p-1">
          <ReportIcon />
            <span className="text-xs mt-0.5">Reports</span>
          </button>
          <button className="flex flex-col items-center text-gray-400 p-1">
          <UserIcon />
            <span className="text-xs mt-0.5">Profile</span>
          </button>
        </div>
      </nav>
    </div>
  );
} 