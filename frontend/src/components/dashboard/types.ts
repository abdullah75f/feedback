export interface Song {
  id: string;
  title: string;
  isrc: string;
  duration: string;
  status: 'Verified' | 'Pending';
  uploadDate: string;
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

// New types for Step 2 - Post-Confirmation Prompts
export interface VenueData {
  name: string;
  address: string;
  coordinates: { lat: number; lng: number };
  isManualEntry?: boolean;
  rating?: number | null;
  types?: string[];
  placeId?: string;
  country?: string; // For pre-recorded uploads without GPS
}

export interface FinancialData {
  grossTicketSales: number;
  additionalIncome: number;
  totalIncomes: number;
  showType: 'SUPPORT' | 'HEADLINE';
  currency: 'EUR' | 'GBP' | 'USD' | 'AUD';
}

export interface LPRSubmission {
  submitLPR: boolean;
  venue: VenueData;
  financial: FinancialData;
  confirmedSongs: DetectedSong[];
}

export type PostConfirmationStep = 'venue' | 'financial' | 'lpr' | 'complete';

export interface PostConfirmationState {
  currentStep: PostConfirmationStep;
  venue: VenueData | null;
  financial: FinancialData | null;
  lprSubmission: boolean | null;
  isVisible: boolean;
} 

// Dashboard Types
export interface DashboardSummary {
  total_performances_this_year: number;
  total_works_performed_this_year: number;
  total_royalties_calculated: number;
  most_performed_work: string | null;
}

export interface PerformanceHistoryItem {
  id: string;
  date: string;
  venue: string;
  country: string;
  gross_ticket_sales: number;
  currency: string;
  works_performed: number;
}

export interface SongDetail {
  title: string;
  artist: string;
  iswc_code: string | null;
  song_split_percentage: number | null;
  rightsholder_name: string | null;
}

export interface PerformanceDetail {
  id: string;
  date: string;
  venue: string;
  country: string;
  gross_ticket_sales: number;
  currency: string;
  songs: SongDetail[];
}

export interface SetHistory {
  id: string;
  date: string;
  duration: number | string;
  songs: number | string;
  location: string;
} 