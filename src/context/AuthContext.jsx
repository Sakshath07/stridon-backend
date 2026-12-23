// src/context/AuthContext.jsx
import { createContext, useContext, useEffect, useState } from 'react'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db, googleProvider } from '../firebase'
import { sendEmailOtp, verifyEmailOtp, getOtpStatus } from '../lib/otpApi'

const AuthContext = createContext(null)

import { trackUsage, RESOURCES } from '../lib/usageTracker'

const ENV_KEYS = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID']
const missingEnv = ENV_KEYS.filter(k => {
  const val = import.meta.env[k]
  return !val || val.includes('your_') || val.trim() === ''
})

// ── Safe write: setDoc with merge always works whether doc exists or not ──
async function safeWrite(uid, data) {
  const ref = doc(db, 'users', uid)
  try {
    await setDoc(ref, { ...data, updatedAt: serverTimestamp() }, { merge: true })
    trackUsage(RESOURCES.FIRESTORE, true)
  } catch (err) {
    trackUsage(RESOURCES.FIRESTORE, false)
    throw err
  }
}

export function AuthProvider({ children }) {
  const [user, setUser]               = useState(null)
  const [userProfile, setUserProfile] = useState(null)
  const [loading, setLoading]         = useState(true)
  const [configError, setConfigError] = useState(
    missingEnv.length > 0
      ? `Firebase .env not configured. Missing: ${missingEnv.join(', ')}`
      : null
  )

  useEffect(() => {
    if (missingEnv.length > 0) { setLoading(false); return }

    const timeout = setTimeout(() => {
      setConfigError('Firebase is not responding. Check your .env credentials.')
      setLoading(false)
    }, 8000)

    const unsubscribe = onAuthStateChanged(auth,
      async (firebaseUser) => {
        clearTimeout(timeout)
        setUser(firebaseUser)
        if (firebaseUser) {
          await fetchUserProfile(firebaseUser.uid)
        } else {
          setUserProfile(null)
        }
        setLoading(false)
      },
      (err) => {
        clearTimeout(timeout)
        setConfigError(`Firebase Auth error [${err.code}]: ${err.message}`)
        setLoading(false)
      }
    )
    return () => { clearTimeout(timeout); unsubscribe() }
  }, [])

  async function fetchUserProfile(uid) {
    try {
      const snap = await getDoc(doc(db, 'users', uid))
      if (snap.exists()) { setUserProfile(snap.data()); return snap.data() }
      return null
    } catch (err) {
      console.error('fetchUserProfile:', err)
      return null
    }
  }

  async function signup(email, password, name) {
    const cred = await createUserWithEmailAndPassword(auth, email, password)
      .catch(err => { trackUsage(RESOURCES.FIREBASE_AUTH, false); throw err })
    trackUsage(RESOURCES.FIREBASE_AUTH, true)
    await updateProfile(cred.user, { displayName: name })
    const data = {
      uid: cred.user.uid, name, email,
      profileCompleted: false, questionnaireCompleted: false,
      emailVerified: false,
      createdAt: serverTimestamp(),
    }
    await safeWrite(cred.user.uid, data)
    setUserProfile(data)
    return cred.user
  }

  async function login(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email, password)
      .catch(err => { trackUsage(RESOURCES.FIREBASE_AUTH, false); throw err })
    trackUsage(RESOURCES.FIREBASE_AUTH, true)
    const profile = await fetchUserProfile(cred.user.uid)
    // Self-heal: an account can exist in Firebase Auth with no matching
    // Firestore doc if the write after signup ever failed (e.g. Firestore
    // rules not deployed yet) — this account was created, but the profile
    // write that should have followed it never landed. Recreate it here,
    // under the user's own authenticated session, instead of leaving them
    // permanently stuck with a null profile every time they log in.
    if (!profile) {
      const data = {
        uid: cred.user.uid, name: cred.user.displayName || 'Student', email: cred.user.email,
        profileCompleted: false, questionnaireCompleted: false,
        emailVerified: !!cred.user.emailVerified,
        createdAt: serverTimestamp(),
      }
      await safeWrite(cred.user.uid, data)
      setUserProfile(data)
    }
    return cred.user
  }

  async function loginWithGoogle() {
    const cred = await signInWithPopup(auth, googleProvider)
    const snap = await getDoc(doc(db, 'users', cred.user.uid))
    if (!snap.exists()) {
      const data = {
        uid: cred.user.uid, name: cred.user.displayName, email: cred.user.email,
        profileCompleted: false, questionnaireCompleted: false,
        // Google already verifies the mailbox during OAuth, so trust its flag
        // instead of making the student do a redundant OTP.
        emailVerified: !!cred.user.emailVerified,
        createdAt: serverTimestamp(),
      }
      await safeWrite(cred.user.uid, data)
      setUserProfile(data)
    } else {
      setUserProfile(snap.data())
    }
    return cred.user
  }

  async function logout() {
    await signOut(auth)
    setUserProfile(null)
  }

  // ── KEY FIX: use safeWrite (setDoc + merge) instead of updateDoc ──────
  async function updateUserProfile(data) {
    if (!user) return
    await safeWrite(user.uid, data)
    setUserProfile(prev => ({ ...prev, ...data }))
  }

  async function saveQuestionnaireResults(results) {
    if (!user) return
    const data = { ...results, questionnaireCompleted: true }
    await safeWrite(user.uid, data)
    setUserProfile(prev => ({ ...prev, ...data }))
  }

  // ── Signup verification: Email OTP ─────────────────────────────────────
  // Real 6-digit codes, generated + checked server-side (stridon-backend),
  // emailed via SMTP. See src/lib/otpApi.js.
  async function requestEmailOtp() {
    if (!user) throw new Error('Not signed in.')
    const idToken = await user.getIdToken()
    return sendEmailOtp(user.uid, user.email, idToken)
  }

  async function confirmEmailOtp(code) {
    if (!user) throw new Error('Not signed in.')
    const idToken = await user.getIdToken()
    await verifyEmailOtp(user.uid, code, idToken)
    setUserProfile(prev => ({ ...prev, emailVerified: true }))
  }

  // Lets Verify.jsx check, before the student even taps "Send code", whether
  // email OTP delivery is actually wired up server-side right now (Firebase
  // Admin creds + SMTP).
  async function checkOtpStatus() {
    return getOtpStatus()
  }

  const value = {
    user, userProfile, loading, configError,
    signup, login, loginWithGoogle, logout,
    updateUserProfile, saveQuestionnaireResults, fetchUserProfile,
    requestEmailOtp, confirmEmailOtp, checkOtpStatus,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
