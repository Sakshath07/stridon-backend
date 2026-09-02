// src/lib/shareLinks.js — Phase 5 of the "ideas" build.
// Shareable Pressure-Check links: a student can hand a parent/counsellor a
// URL that shows the same comparison card the Pressure Check widget already
// shows them, without that person needing an account.
//
// Security model reuses the exact shape already proven this session for the
// `adminAccess` collection — exact-`get`-by-token only, `list` scoped to the
// owner's own uid, nobody can enumerate anyone else's links. `token` is a
// client-generated crypto.randomUUID() (122 bits) — a real capability URL,
// not a guessable id. See firestore.rules' `shareLinks` block.
//
// The doc holds a deliberately minimal, pre-computed `snapshot` — first
// name, actual/adjusted stream + confidence, whether they diverge, and the
// stated influence level. Exactly what the Pressure Check card itself
// already shows, nothing more — no uid, no full profile, no test history —
// sent to an anonymous viewer.

import { collection, doc, setDoc, getDoc, onSnapshot, query, where, serverTimestamp, Timestamp } from 'firebase/firestore'
import { db } from '../firebase'

const EXPIRY_DAYS = 30

function randomToken() {
  return crypto.randomUUID().replace(/-/g, '')
}

/** Creates a new share link and returns its token (use in `/shared/pressure/:token`). */
export async function createShareLink(uid, snapshot) {
  const token = randomToken()
  await setDoc(doc(db, 'shareLinks', token), {
    uid,
    snapshot,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(Date.now() + EXPIRY_DAYS * 24 * 60 * 60 * 1000),
    revoked: false,
  })
  return token
}

/** Live list of links the signed-in student created — for the "manage your shared links" panel. */
export function subscribeMyShareLinks(uid, callback, onError) {
  return onSnapshot(
    query(collection(db, 'shareLinks'), where('uid', '==', uid)),
    snap => callback(snap.docs.map(d => ({ token: d.id, ...d.data() }))),
    err => onError?.(err)
  )
}

export async function revokeShareLink(token) {
  await setDoc(doc(db, 'shareLinks', token), { revoked: true }, { merge: true })
}

/**
 * Anonymous read for the public /shared/pressure/:token page.
 *
 * firestore.rules denies the GET OUTRIGHT (permission-denied) once a link is
 * revoked or past its expiry, or if the token never existed — rules that
 * reference resource.data can't distinguish "doesn't exist" from "exists but
 * denied" for the caller, and functionally neither should render anything.
 * So this collapses every non-success case to one 'unavailable' status
 * rather than pretending to tell them apart.
 */
export async function getShareLink(token) {
  try {
    const snap = await getDoc(doc(db, 'shareLinks', token))
    if (!snap.exists()) return { status: 'unavailable' }
    return { status: 'ok', snapshot: snap.data().snapshot }
  } catch {
    return { status: 'unavailable' }
  }
}
