// src/lib/questionHistory.js — Phase A of the "syllabus + adaptive tests" build.
// Per-student "which questions have I already seen" tracking, so a repeat
// test attempt on the same subject doesn't serve the same question twice.
//
// WHY THIS EXISTS: the backend's dynamic-question cache (questionCache/*,
// see stridon-backend/ml/question_generator.py) is shared across every
// student of the same board/class/subject/chapter — nothing about it was
// ever student-specific. This is the missing per-student half: a hash of
// each question's own text (not its regenerable `id`), stored here, sent
// back to the backend as `excludeHashes` on the next request so it can
// filter its shared pool down to "not already shown to THIS student."
//
// The local static bank (src/data/testQuestions.js) already has its own
// id-based no-repeat preference (small, fixed bank — an id per question is
// stable enough there). This file's hashing only applies to the backend's
// dynamic questions, which already carry a `hash` field straight from the
// API response (see stridon-backend/ml/question_generator.py's
// _question_hash()) — nothing here re-derives it.

import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'

const MAX_HASHES_PER_SUBJECT = 200

export async function getSeenHashes(uid, subjectId) {
  try {
    const snap = await getDoc(doc(db, 'questionHistory', uid))
    if (!snap.exists()) return []
    return snap.data()?.[subjectId]?.seenHashes || []
  } catch {
    return [] // fail open — worst case a question repeats, never block the test
  }
}

/** Appends newly-served hashes for one subject, trimmed to the most recent cap. */
export async function recordSeenHashes(uid, subjectId, newHashes) {
  if (!newHashes?.length) return
  try {
    const existing = await getSeenHashes(uid, subjectId)
    const merged = [...new Set([...existing, ...newHashes])].slice(-MAX_HASHES_PER_SUBJECT)
    await setDoc(doc(db, 'questionHistory', uid), {
      [subjectId]: { seenHashes: merged },
      updatedAt: serverTimestamp(),
    }, { merge: true })
  } catch (err) {
    console.warn('[questionHistory] could not record seen hashes:', err.message)
  }
}
