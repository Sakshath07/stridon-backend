// src/lib/adminFirebase.js
// A SECOND Firebase app instance, pointed at the same project, used only by
// the admin dashboard. Firebase's JS SDK keeps one signed-in user per app
// instance — if the admin login used the same `auth` object the rest of the
// app uses (src/firebase.js), signing in as admin in a tab would silently
// sign a student out of that same tab, and vice versa. A second named app
// gives admin its own independent auth state, so "signing in here doesn't
// sign you in to STRIDON" (see AdminLogin.jsx) is literally true even in
// one browser tab, not just true because you'd normally use a separate one.
//
// It's the same Firebase PROJECT (same config, same Firestore data) — just a
// second client-side handle to it. Data access is governed by
// firestore.rules' isAdmin() check either way.

import { initializeApp, getApps, getApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
}

const APP_NAME = 'stridon-admin'

const adminApp = getApps().some(a => a.name === APP_NAME)
  ? getApp(APP_NAME)
  : initializeApp(firebaseConfig, APP_NAME)

export const adminAuth = getAuth(adminApp)
export const adminDb   = getFirestore(adminApp)
