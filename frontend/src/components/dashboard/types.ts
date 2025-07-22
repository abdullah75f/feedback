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