// API Configuration
const API_BASE_URL = ''; // Use relative URLs for proxy

// Import types
import type { DashboardSummary, PerformanceHistoryItem, PerformanceDetail } from '../components/dashboard/types';
import { AuthInterceptor } from '../utils/authInterceptor';

// API utility for authentication endpoints

export async function signupUser(data: any) {
  const response = await fetch(`${API_BASE_URL}/api/v1/users/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function loginUser(email: string, password: string) {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function loginWithAccountSelection(email: string, password: string) {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/login-with-account-selection`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function loginWithSpecificAccount(userId: string, email: string, password: string) {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/login-with-specific-account`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: userId, email, password }),
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

// Request password reset (send verification code)
export async function requestPasswordReset(email: string) {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

// Reset password with email, code, and new password
export async function resetPassword(email: string, code: string, newPassword: string) {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      email, 
      code, 
      new_password: newPassword 
    }),
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}


// Logout function
export async function logoutUser() {
  try {
    const token = localStorage.getItem('access_token');
    const response = await fetch(`${API_BASE_URL}/api/v1/auth/logout`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    
    // Clear local storage regardless of response
    localStorage.removeItem('access_token');
    
    const result = await response.json();
    return { ok: response.ok, data: result };
  } catch (error) {
    // Clear local storage even if request fails
    localStorage.removeItem('access_token');
    return { ok: false, data: { detail: 'Logout completed locally' } };
  }
}

// Get all accounts associated with current user's email
export async function getUserAccounts() {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/users/accounts`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

// Switch to a different account without password verification
export async function switchToAccount(targetUserId: string) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/switch-account`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ target_user_id: targetUserId }),
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

// Song API functions
export async function uploadSong(
  file: File,
  title: string,
  isrc?: string,
  commercialRelease: string = 'no',
  signal?: AbortSignal
) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('title', title || ''); // Use empty string if no title provided
  if (isrc) formData.append('isrc', isrc);
  formData.append('commercial_release', commercialRelease);

  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/songs/upload`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
    body: formData,
    signal
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function uploadSetListAudio(
  file: File,
  signal?: AbortSignal
) {
  const formData = new FormData();
  formData.append('file', file);

  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/songs/uploadSetListAudio`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
    body: formData,
    signal
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function getSongs(
  page: number = 1,
  perPage: number = 20,
  status?: string,
  search?: string
) {
  const token = localStorage.getItem('access_token');
  const params = new URLSearchParams({
    page: page.toString(),
    per_page: perPage.toString(),
  });
  if (status) params.append('status', status);
  if (search) params.append('search', search);

  const response = await fetch(`${API_BASE_URL}/api/v1/songs/?${params}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function getSong(songId: string) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/songs/${songId}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function updateSongMetadata(
  songId: string,
  metadata: { title?: string; isrc?: string; commercial_release?: string }
) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/songs/${songId}/metadata`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(metadata),
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}


export async function deleteSong(songId: string) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/songs/${songId}`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
  return { ok: response.ok };
}

export async function getUploadStats() {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/songs/stats/summary`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function reuploadSong(songId: string, file: File) {
  const token = localStorage.getItem('access_token');
  const formData = new FormData();
  formData.append('file', file);
  const response = await fetch(`${API_BASE_URL}/api/v1/songs/${songId}/reupload`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
    body: formData,
    credentials: 'include',
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function revertSongAfterReupload(songId: string, originalData: any) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/songs/${songId}/revert`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(originalData),
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function resetRecordedAudio(signal?: AbortSignal) {
  const token = localStorage.getItem('access_token');
  const res = await fetch(`${API_BASE_URL}/api/v1/songs/resetRecordedAudio`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}` 
    },
    body: "",
    signal,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export async function setupFeatureDatabase(signal?: AbortSignal) {
  const token = localStorage.getItem('access_token');
  const res = await fetch(`${API_BASE_URL}/api/v1/songs/setupFeatureDatabase`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}` 
    },
    body: "",
    signal,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export async function enableServerLiveRecording(signal?: AbortSignal) {
  const token = localStorage.getItem('access_token');
  const res = await fetch(`${API_BASE_URL}/api/v1/songs/enableLiveRecording`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}` 
    },
    body: "",
    signal,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export async function disableServerLiveRecording(signal?: AbortSignal) {
  const token = localStorage.getItem('access_token');
  const res = await fetch(`${API_BASE_URL}/api/v1/songs/disableLiveRecording`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}` 
    },
    body: "",
    signal,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export async function sendExternalAudioChunk(payload: any, signal?: AbortSignal) {
  const token = localStorage.getItem('access_token');
  const res = await fetch(`${API_BASE_URL}/api/v1/songs/postChunk`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}` 
    },
    body: JSON.stringify(payload),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export async function getDetectedSongs(signal?: AbortSignal) {
  const token = localStorage.getItem('access_token');
  const res = await fetch(`${API_BASE_URL}/api/v1/songs/getDetectedSongs`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}` 
    },
    body: "",
    signal,
  });
  const data = await res.json().catch(() => ({}));
  return data;
}

// Performance API functions
export async function createPerformance(performanceData: any) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/performances/`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(performanceData),
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function getPerformance(performanceId: string) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/performances/${performanceId}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function getPerformanceByRecording(recordingId: string) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/performances/recording/${recordingId}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function getUserSongs(page: number = 1, perPage: number = 100) {
  const token = localStorage.getItem('access_token');
  const res = await fetch(`${API_BASE_URL}/api/v1/songs/?page=${page}&per_page=${perPage}`, {
    method: 'GET',
    headers: { 
      'Authorization': `Bearer ${token}` 
    },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}


export async function lookupVenue(lat: number, lng: number) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/performances/venues/lookup?lat=${lat}&lng=${lng}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function getUserPerformances() {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/performances/`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

// Dashboard API
export const getDashboardSummary = async (): Promise<DashboardSummary> => {
  const response = await AuthInterceptor.fetchWithAuth(`${API_BASE_URL}/api/v1/dashboard/summary`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    }
  });
  
  if (!response.ok) {
    throw new Error('Failed to fetch dashboard summary');
  }
  
  return response.json();
};

export const getPerformanceHistory = async (limit: number = 50, offset: number = 0): Promise<PerformanceHistoryItem[]> => {
  const response = await AuthInterceptor.fetchWithAuth(`${API_BASE_URL}/api/v1/dashboard/history?limit=${limit}&offset=${offset}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    }
  });
  
  if (!response.ok) {
    throw new Error('Failed to fetch performance history');
  }
  
  return response.json();
};

export const getPerformanceDetail = async (performanceId: string): Promise<PerformanceDetail> => {
  const response = await AuthInterceptor.fetchWithAuth(`${API_BASE_URL}/api/v1/dashboard/performance/${performanceId}/detail`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    }
  });
  
  if (!response.ok) {
    throw new Error('Failed to fetch performance detail');
  }
  
  return response.json();
};

// Manual Upload API functions
export async function createManualUploadSongs(manualUploadData: any) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/manual-upload/`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(manualUploadData),
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function getManualUploadSongs(performanceId: string) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/manual-upload/performance/${performanceId}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

// Dashboard Stats API
export async function getDashboardStats(
  startDate?: string,
  endDate?: string,
  territory?: string
) {
  const token = localStorage.getItem('access_token');
  const params = new URLSearchParams();
  if (startDate) params.append('start_date', startDate);
  if (endDate) params.append('end_date', endDate);
  if (territory && territory !== 'All Territories') params.append('territory', territory);
  
  const url = `${API_BASE_URL}/api/v1/dashboard/stats${params.toString() ? '?' + params.toString() : ''}`;
  const response = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function getAvailableTerritories() {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/dashboard/territories`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

