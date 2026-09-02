// src/lib/usageTracker.js
// Reports browser-side resource usage to the backend so the admin dashboard
// can count it. Groq, Gemini (browser key), Firebase Auth and Firestore are
// called straight from the client and never reach our server, so without
// this they'd show as permanently idle on the dashboard no matter how much
// the app leaned on them.
//
// Rules this file follows, because a telemetry ping must never be able to
// break the feature it's measuring:
//   - fire-and-forget: nothing awaits it, nothing throws out of it
//   - keepalive + short timeout, so a page navigation mid-flight is fine
//   - silent on failure (backend offline is the normal local-dev state)
//
// The resource keys must match RESOURCE_CATALOG in stridon-backend/usage.py;
// the backend rejects anything else.

const ML_API_URL = import.meta.env.VITE_ML_API_URL || 'http://localhost:8000'

export const RESOURCES = {
  FIREBASE_AUTH:      'firebase_auth',
  FIRESTORE:          'firestore',
  GROQ:               'groq_chat',
  GEMINI:             'gemini_chat',
  LIVE_CAREER_DATA:   'live_career_data',
}

export function trackUsage(resource, ok = true) {
  if (!resource) return
  try {
    fetch(`${ML_API_URL}/api/v1/usage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resource, ok }),
      keepalive: true,
      signal: AbortSignal.timeout(4000),
    }).catch(() => { /* backend offline — counters are best-effort */ })
  } catch { /* AbortSignal.timeout unsupported, or fetch unavailable */ }
}

/**
 * Wraps a promise so it reports success/failure for `resource` and still
 * resolves or rejects exactly as it would have. Use at the call site of the
 * resource itself, not around a whole feature, so the count means "this
 * service was contacted" rather than "this button was pressed".
 */
export async function tracked(resource, promise) {
  try {
    const value = await promise
    trackUsage(resource, true)
    return value
  } catch (err) {
    trackUsage(resource, false)
    throw err
  }
}
