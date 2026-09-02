// src/lib/careerExploration.js
// Tracks which careers a student has opened in the 3D constellation / list
// view across sessions, so exploration can have visible progress (dimmed
// "explored" nodes, a completion count) instead of resetting every visit.
// Local-only — this is a lightweight UX signal, not data that needs to
// survive a device change, so no Firestore round-trip for it.
const KEY = 'stridonExploredCareers'

export function getExploredCareers() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] }
}

export function getExploredCareersCount() {
  return getExploredCareers().length
}

export function isCareerExplored(name) {
  return getExploredCareers().includes(name)
}

// Returns true if this call is what newly marked it explored (false if it
// was already known) — lets callers decide whether to show a "first time"
// touch without needing a separate lookup.
export function markCareerExplored(name) {
  if (!name) return false
  const set = new Set(getExploredCareers())
  if (set.has(name)) return false
  set.add(name)
  try { localStorage.setItem(KEY, JSON.stringify([...set])) } catch { /* storage unavailable — no-op */ }
  return true
}
