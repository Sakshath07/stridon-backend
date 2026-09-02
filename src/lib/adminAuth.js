// src/lib/adminAuth.js
// Admin sign-in, now backed directly by Firebase Auth + Firestore instead of
// a separate Python backend.
//
// WHY THE CHANGE: the previous version exchanged a username/password for a
// token minted by stridon-backend. That worked, but meant the ENTIRE admin
// dashboard — including just signing in — went down whenever that backend
// process wasn't reachable. On a real run, a Windows networking glitch
// permanently stuck a socket on the backend's port, and no amount of
// restarting the Python process could free it. A separate always-on server
// is a single point of failure this dashboard doesn't need: Firebase Auth
// and Firestore are already the app's primary infrastructure, already
// running, and already what every other page depends on.
//
// "Is this account an admin" is now decided by Firestore security rules
// (see firestore.rules' isAdmin()), which check for a document in the
// adminAccess collection. That document can only be created with
// firebase-admin's service-account credentials — see
// stridon-backend/scripts/grant_admin.py — so a client can never grant
// itself admin access no matter what it sends from the browser. The
// backend is only needed ONCE, to run that script; it does not need to be
// running for anyone to sign in or use the dashboard afterward.
//
// Uses its own Firebase app instance (adminFirebase.js) so this never
// shares sign-in state with a student session in the same browser tab.

import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { adminAuth, adminDb } from './adminFirebase'

export class AdminAuthError extends Error {}

/** True once Firebase confirms admin-collection membership for this uid. */
async function checkAdminAccess(uid) {
  const snap = await getDoc(doc(adminDb, 'adminAccess', uid))
  return snap.exists()
}

export async function adminLogin(email, password) {
  let cred
  try {
    cred = await signInWithEmailAndPassword(adminAuth, email, password)
  } catch (err) {
    const code = err.code || ''
    if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
      throw new AdminAuthError('Incorrect email or password.')
    }
    if (code.includes('too-many-requests')) {
      throw new AdminAuthError('Too many attempts — wait a moment and try again.')
    }
    throw new AdminAuthError(err.message || 'Sign-in failed.')
  }

  const isAdmin = await checkAdminAccess(cred.user.uid)
  if (!isAdmin) {
    await signOut(adminAuth)
    throw new AdminAuthError(
      'This account is signed in, but has no admin access granted. Run stridon-backend/scripts/grant_admin.py for this email.'
    )
  }

  return { uid: cred.user.uid, email: cred.user.email }
}

export function adminLogout() {
  return signOut(adminAuth)
}

export function getAdminUser() {
  return adminAuth.currentUser
}

/** Firebase ID token for the signed-in admin, for the few backend actions
 * that still need one (e.g. resetting usage counters — see adminApi.js). */
export function getAdminIdToken() {
  const user = adminAuth.currentUser
  return user ? user.getIdToken() : Promise.resolve(null)
}

/**
 * Subscribes to admin auth state. Fires callback(null) when signed out, or
 * callback({ uid, email }) once BOTH Firebase auth and the adminAccess
 * check have resolved for a signed-in user. Returns the unsubscribe fn.
 *
 * A user who signs in but isn't in adminAccess is treated as signed out
 * here (and actually signed out of adminAuth) — firestore.rules would deny
 * every subsequent read anyway, so there's nothing a "signed in, not admin"
 * state usefully means to the rest of the app.
 */
export function watchAdminAuth(callback) {
  return onAuthStateChanged(adminAuth, async (user) => {
    if (!user) { callback(null); return }
    try {
      const isAdmin = await checkAdminAccess(user.uid)
      if (!isAdmin) {
        await signOut(adminAuth)
        callback(null)
        return
      }
      callback({ uid: user.uid, email: user.email })
    } catch {
      // Firestore unreachable — don't assume either way; let the caller
      // decide (AdminRoute treats this as "still checking", not "denied").
      callback(undefined)
    }
  })
}
