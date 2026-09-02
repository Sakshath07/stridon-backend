// src/lib/stridon.js — STRIDON ML Backend connector

// Fallback to localhost if env var isn't set
const API_URL = import.meta.env.VITE_ML_API_URL || 'http://localhost:8000'

console.log('[STRIDON] ML Backend URL:', API_URL)

export async function checkBackendHealth() {
  try {
    const res = await fetch(`${API_URL}/api/v1/health`, {
      signal: AbortSignal.timeout(3000),
    })
    if (!res.ok) return false
    const data = await res.json()
    return data.model_loaded === true
  } catch {
    return false
  }
}

export async function getStreamRecommendation(studentData) {
  const res = await fetch(`${API_URL}/api/v1/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(studentData),
    signal: AbortSignal.timeout(10000), // 10s timeout
  })

  if (!res.ok) {
    let detail = 'Prediction failed'
    try { detail = (await res.json()).detail || detail } catch (_) {}
    throw new Error(detail)
  }

  return res.json()
}
