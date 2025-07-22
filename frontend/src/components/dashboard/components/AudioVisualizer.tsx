import { useRef, useEffect } from 'react';

// Static audio bars icon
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
export const LiveAudioVisualizer = ({ isRecording }: { isRecording: boolean }) => {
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