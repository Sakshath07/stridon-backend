// src/lib/streamHistory.js — Periodic Reassessment / Stream History
//
// Every questionnaire submit used to silently overwrite the previous result
// (in the user's profile doc and in localStorage) with no record that an
// earlier assessment ever existed. A student's interests genuinely shift
// over a year of school — without a history, STRIDON can only ever say
// "here's your result," never "here's how your result has changed." This
// module keeps a capped, append-only log per student so that comparison is
// possible (see pages/CareerTwin.jsx).

import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'

const MAX_ENTRIES = 20

export async function appendStreamHistory(uid, entry) {
  if (!uid) return
  const ref = doc(db, 'streamHistory', uid)
  try {
    const snap = await getDoc(ref)
    const existing = snap.exists() ? (snap.data().entries || []) : []
    const next = [
      ...existing,
      { ...entry, takenAt: new Date().toISOString() },
    ].slice(-MAX_ENTRIES)
    await setDoc(ref, { entries: next, updatedAt: serverTimestamp() }, { merge: true })
  } catch (err) {
    console.warn('[streamHistory] could not append:', err.message)
  }
}

export async function getStreamHistory(uid) {
  if (!uid) return []
  try {
    const snap = await getDoc(doc(db, 'streamHistory', uid))
    return snap.exists() ? (snap.data().entries || []) : []
  } catch {
    return []
  }
}

export function subscribeStreamHistory(uid, callback, onError) {
  return onSnapshot(doc(db, 'streamHistory', uid),
    snap => callback(snap.exists() ? (snap.data().entries || []) : []),
    err => onError?.(err))
}
