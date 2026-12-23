// src/lib/otpApi.js
// Talks to stridon-backend's /api/v1/auth/otp/* endpoints for signup email
// verification.

const ML_API_URL = import.meta.env.VITE_ML_API_URL || 'http://localhost:8000'

async function post(path, body, idToken) {
  const headers = { 'Content-Type': 'application/json' }
  if (idToken) headers.Authorization = `Bearer ${idToken}`
  const res = await fetch(`${ML_API_URL}/api/v1${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`)
  return data
}

export function sendEmailOtp(uid, email, idToken) {
  return post('/auth/otp/send', { uid, email }, idToken)
}

export function verifyEmailOtp(uid, code, idToken) {
  return post('/auth/otp/verify', { uid, code }, idToken)
}

// Checked once when VerifyAccount mounts so the UI can proactively show a
// banner if email delivery isn't configured, instead of dead-ending on a
// 503 after the student has already filled in the email form. Fails soft —
// a network hiccup here shouldn't block the page, it just means we don't
// show the banner.
export async function getOtpStatus() {
  try {
    const res = await fetch(`${ML_API_URL}/api/v1/auth/otp/status`, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}
