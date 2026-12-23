// src/lib/predictionFeedback.js — Recommendation Feedback Loop
// Lets a student tell STRIDON whether a recommendation actually felt
// accurate, closing the loop the wishlist calls out explicitly: a model
// that never learns whether its own output matched a real student's sense
// of themselves has no way to improve. This doesn't retrain anything live —
// it logs structured feedback an admin/ML engineer can later mine when
// deciding what to fix in the next training pass (see ml/trainer.py).
import { collection, addDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'

export async function submitPredictionFeedback(uid, { recommendedStream, confidence, rating, comment }) {
  if (!uid || !rating) return
  await addDoc(collection(db, 'predictionFeedback'), {
    uid, recommendedStream, confidence, rating, comment: comment || '',
    createdAt: serverTimestamp(),
  })
}

/** Has this student already given feedback for this exact recommendation?
 * Cheap local guard (not a security boundary) so the prompt doesn't repeat
 * every time they revisit the results page for the same assessment. */
export function hasRatedLocally(recommendedStream, confidence) {
  try { return localStorage.getItem('stridonFeedbackGiven') === `${recommendedStream}:${confidence}` } catch { return false }
}
export function markRatedLocally(recommendedStream, confidence) {
  try { localStorage.setItem('stridonFeedbackGiven', `${recommendedStream}:${confidence}`) } catch { /* ignore */ }
}

/** Admin-only aggregate (rules restrict the underlying query to isAdmin()). */
export async function getAllFeedback() {
  const snap = await getDocs(query(collection(db, 'predictionFeedback')))
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}
