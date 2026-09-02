// src/lib/streakReminder.js
// Tiny localStorage-backed state for the opt-in streak-risk browser
// notification: whether the student has turned it on, and whether one
// already fired today (so it's at most once per day, not once per check).
// Honest limitation: this only fires while a STRIDON tab/PWA is actually
// open somewhere (foreground or background) — a real "notify even when
// fully closed" reminder needs server-sent push (FCM + a backend), which
// this project doesn't have. What's here is the real Notification API with
// a real permission prompt, just scoped to "app is running."
const PREF_KEY = 'stridonNotifyStreak'
const LAST_NOTIFIED_KEY = 'stridonStreakNotifiedDate'

export function getReminderPref() {
  return localStorage.getItem(PREF_KEY) === 'true'
}

export function setReminderPref(on) {
  try { localStorage.setItem(PREF_KEY, String(on)) } catch { /* no-op */ }
}

export function hasNotifiedToday() {
  try { return localStorage.getItem(LAST_NOTIFIED_KEY) === new Date().toISOString().slice(0, 10) } catch { return false }
}

export function markNotifiedToday() {
  try { localStorage.setItem(LAST_NOTIFIED_KEY, new Date().toISOString().slice(0, 10)) } catch { /* no-op */ }
}
