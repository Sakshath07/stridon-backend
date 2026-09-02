// src/lib/pulseCheck.js — Phase 2 of the "ideas" build.
// Every recommendation in this app is a one-time snapshot from whenever the
// student happened to take the 20-question assessment — interests genuinely
// shift over a school year, and nothing ever asked again. This is a light,
// recurring "has this changed?" check: the same 3 interest questions
// (Q17–19) the original questionnaire used, re-asked periodically, compared
// against the stored recommendation. Reuses the exact same question content
// and computeInterestArea() logic as the real questionnaire — not a
// separate, untested instrument.

import { collection, addDoc, doc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { QUESTIONNAIRE, computeInterestArea } from '../data/questionnaire'

const DUE_DAYS = 30
const INTEREST_QUESTION_IDS = [17, 18, 19]

export const PULSE_QUESTIONS = QUESTIONNAIRE.filter(q => INTEREST_QUESTION_IDS.includes(q.id))

function tsToMillis(ts) {
  if (!ts) return null
  if (typeof ts.toMillis === 'function') return ts.toMillis()
  if (typeof ts.seconds === 'number') return ts.seconds * 1000
  return null
}

/** Due once 30 days have passed since the last pulse (or since account
 * creation, if none taken yet) — and only once the real questionnaire is
 * actually done, so this never appears before a student has a baseline to
 * compare drift against. */
export function isPulseDue(userProfile) {
  if (!userProfile?.questionnaireCompleted) return false
  const cutoff = Date.now() - DUE_DAYS * 24 * 60 * 60 * 1000
  const lastPulse = tsToMillis(userProfile.lastPulseAt)
  if (lastPulse) return lastPulse < cutoff
  const created = tsToMillis(userProfile.createdAt)
  return created ? created < cutoff : false
}

// "Not now" — a same-day dismiss, same localStorage pattern as
// streakReminder.js's hasNotifiedToday/markNotifiedToday. Without this a due
// pulse check would reappear on every single Dashboard visit until taken,
// since lastPulseAt only advances by actually completing one.
const DISMISS_KEY = 'stridonPulseDismissedDate'

export function isPulseDismissedToday() {
  try { return localStorage.getItem(DISMISS_KEY) === new Date().toISOString().slice(0, 10) } catch { return false }
}

export function dismissPulseToday() {
  try { localStorage.setItem(DISMISS_KEY, new Date().toISOString().slice(0, 10)) } catch { /* no-op */ }
}

/**
 * Saves one pulse-check attempt and marks the student's profile as
 * up to date. `answers` is `{17: 'stem'|'arts'|..., 18: ..., 19: ...}` —
 * the same shape and same computeInterestArea() the original questionnaire
 * uses, so "drifted" means the exact same thing here as it did there.
 *
 * Returns { impliedInterestArea, drifted } for the caller to show inline.
 */
export async function recordPulse(uid, answers, priorRecommendedStream) {
  const impliedInterestArea = computeInterestArea(answers)
  const drifted = !!priorRecommendedStream && impliedInterestArea !== priorRecommendedStream

  await addDoc(collection(db, 'pulseChecks'), {
    uid,
    answers,
    impliedInterestArea,
    priorRecommendedStream: priorRecommendedStream || null,
    drifted,
    createdAt: serverTimestamp(),
  })
  await setDoc(doc(db, 'users', uid), { lastPulseAt: serverTimestamp() }, { merge: true })

  return { impliedInterestArea, drifted }
}
