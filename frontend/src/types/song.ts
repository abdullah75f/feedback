export const SongStatus = {
  PENDING: "pending",
  VERIFIED: "verified",
  FLAGGED: "flagged"
} as const;

export const CommercialReleaseStatus = {
  YES: "yes",
  NO: "no"
} as const;

export type SongStatus = typeof SongStatus[keyof typeof SongStatus];
export type CommercialReleaseStatus = typeof CommercialReleaseStatus[keyof typeof CommercialReleaseStatus];

export interface Song {
  id: string;
  title: string;
  file_name: string;
  file_size: number;
  file_path: string; // Cloud storage URL for the audio file
  encrypted_key: string; // AES-GCM key for decryption
  duration?: number;
  isrc?: string;
  commercial_release: CommercialReleaseStatus;
  status: SongStatus;
  audd_artist_name?: string;
  audd_title?: string;
  audd_duration?: number;
  audd_isrc?: string;
  verification_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface SongListResponse {
  songs: Song[];
  total: number;
  page: number;
  per_page: number;
}

export interface SongUploadRequest {
  title: string;
  isrc?: string;
  commercial_release: CommercialReleaseStatus;
}

export interface SongMetadataUpdate {
  title?: string;
  isrc?: string;
  commercial_release?: CommercialReleaseStatus;
}

export interface UploadProgressResponse {
  song_id: string;
  progress: number;
  status: string;
  message?: string;
}

export interface AudDMetadataResponse {
  artist_name?: string;
  title?: string;
  duration?: number;
  isrc?: string;
  confidence?: number;
  verified: boolean;
  needs_review: boolean;
}

export interface UploadStats {
  total_songs: number;
  status_counts: Record<string, number>;
  total_size_bytes: number;
  total_size_mb: number;
}

export interface FileUploadState {
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'processing' | 'completed' | 'error' | 'cancelled';
  error?: string;
  song?: Song;
}

export interface UploadSession {
  files: FileUploadState[];
  totalProgress: number;
  isUploading: boolean;
  auddResults?: {
    title?: string;
    artist?: string;
    isrc?: string;
    isCommercialRelease?: boolean;
  };
} 