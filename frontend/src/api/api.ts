// API Configuration
const API_BASE_URL = ''; // Use relative URLs for proxy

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

export async function loginUser(username: string, password: string) {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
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

// Google OAuth functions
export async function getGoogleAuthUrl() {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/google/url`);
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function googleAuthCallback(code: string) {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/google/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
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
  formData.append('title', title);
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

// Live Sessions API functions
export interface LiveSessionData {
  title?: string;
  description?: string;
  latitude?: number;
  longitude?: number;
  country?: string;
  city?: string;
  locality?: string;
  session_date?: string;
  session_time?: string;
  timezone_offset?: number;
}

export async function createLiveSession(sessionData: LiveSessionData) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/live-sessions/`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(sessionData),
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function getLiveSessions(page: number = 1, perPage: number = 20) {
  const token = localStorage.getItem('access_token');
  const params = new URLSearchParams({
    page: page.toString(),
    per_page: perPage.toString(),
  });

  const response = await fetch(`${API_BASE_URL}/api/v1/live-sessions/?${params}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function getLiveSession(sessionId: string) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/live-sessions/${sessionId}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function endLiveSession(sessionId: string, durationSeconds: number) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/live-sessions/${sessionId}/end?duration_seconds=${durationSeconds}`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}

export async function deleteLiveSession(sessionId: string) {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/live-sessions/${sessionId}`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
  return { ok: response.ok };
}

export async function getCurrentActiveSession() {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${API_BASE_URL}/api/v1/live-sessions/active/current`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
  const result = await response.json();
  return { ok: response.ok, data: result };
}
