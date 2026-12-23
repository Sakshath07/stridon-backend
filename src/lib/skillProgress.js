// src/lib/skillProgress.js — tracks which STRIDON Code lessons a student has
// completed, per skill (currently just 'sql'). Same shape/trust as
// lib/confidence.js — one doc per student, self-owned.
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp, arrayUnion } from 'firebase/firestore'
import { db } from '../firebase'

export async function getSkillProgress(uid, skillId) {
  try {
    const snap = await getDoc(doc(db, 'skillProgress', uid))
    return snap.exists() ? (snap.data()[skillId] || { completedLessons: [] }) : { completedLessons: [] }
  } catch {
    return { completedLessons: [] }
  }
}

export function subscribeSkillProgress(uid, skillId, callback, onError) {
  return onSnapshot(doc(db, 'skillProgress', uid),
    snap => callback(snap.exists() ? (snap.data()[skillId] || { completedLessons: [] }) : { completedLessons: [] }),
    err => onError?.(err))
}

export async function markLessonComplete(uid, skillId, lessonId) {
  // Dotted field path (not a nested object literal) is the reliable way to
  // combine arrayUnion with setDoc(...,{merge:true}) at a nested path.
  await setDoc(doc(db, 'skillProgress', uid), {
    [`${skillId}.completedLessons`]: arrayUnion(lessonId),
    updatedAt: serverTimestamp(),
  }, { merge: true })
}
