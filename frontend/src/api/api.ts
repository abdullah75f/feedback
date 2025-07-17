// API Configuration
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ;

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
