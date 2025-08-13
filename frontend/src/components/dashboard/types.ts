export interface Song {
  id: string;
  title: string;
  isrc: string;
  duration: string;
  status: 'Verified' | 'Pending';
  uploadDate: string;
}

export interface SetHistory {
  id: string;
  date: string;
  duration: string;
  songs: number;
  location: string;
}

export interface GradientMicProps {
  recording: boolean;
  onToggle: () => void;
}

export type TabType = 'upload' | 'track';

// New types for song detection workflow
export interface DetectedSong {
  confidence: number;
  song: string; // Format: "Artist/Title"
  t1: number; // Start time in seconds
  t2: number; // End time in seconds
}

export interface SongConfirmationState {
  isVisible: boolean;
  detectedSongs: DetectedSong[];
  confirmedSongs: DetectedSong[];
  uncertainSongs: DetectedSong[];
  isProcessing: boolean;
} 