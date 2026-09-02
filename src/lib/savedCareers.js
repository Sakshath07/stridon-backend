// src/lib/savedCareers.js
// Extracted from CareerOrientationModal.jsx (where the ⭐ save toggle was
// previously a one-way dead end — nothing ever read the saved list back)
// so the new "My Saved Careers" tab can read the same source of truth.
const SAVED_KEY = 'stridonSavedCareers'

export function readSaved() {
  try { return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]') } catch { return [] }
}

export function writeSaved(list) {
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(list)) } catch { /* noop */ }
}

export function toggleSaved(name) {
  const list = readSaved()
  const next = list.includes(name) ? list.filter(n => n !== name) : [...list, name]
  writeSaved(next)
  return next
}
