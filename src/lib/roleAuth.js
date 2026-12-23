// src/lib/roleAuth.js — Teacher & Parent role accounts
//
// Unlike admin (lib/adminAuth.js), which uses a separate Firebase app
// instance because it's a high-privilege operator role that must never be
// self-granted, teacher and parent are low-privilege, self-service roles —
// anyone can sign up as one, and what they can actually SEE is scoped
// entirely by explicit consent: a teacher only sees students who joined
// their class with a code the teacher generated and shared, and a parent
// only sees a student who shared their personal family code. Both reuse the
// app's main Firebase Auth instance (see firebase.js) rather than a second
// app, since there's no privilege boundary here that requires session
// isolation from a student login in the same browser.
//
// One Firebase Auth UID maps to exactly one of: users/{uid} (student),
// teachers/{uid}, or parents/{uid} — never more than one, by convention
// (there's nothing stopping the same email from being used for two roles
// on two separate accounts, but a single uid's profile collection is what
// every role-check in this file and in firestore.rules keys off of).

import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
  onAuthStateChanged, updateProfile,
} from 'firebase/auth'
import {
  doc, getDoc, setDoc, deleteDoc, collection, query, where, getDocs,
  serverTimestamp,
} from 'firebase/firestore'
import { auth, db } from '../firebase'

function randomCode(len = 6) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no 0/O/1/I — avoids ambiguity when read aloud/copied
  let code = ''
  for (let i = 0; i < len; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)]
  return code
}

// ── Generic role signup/login/logout, parameterized by Firestore collection ──

export function roleSignup(collectionName) {
  return async function signup(email, password, name, extra = {}) {
    const cred = await createUserWithEmailAndPassword(auth, email, password)
    await updateProfile(cred.user, { displayName: name })
    const data = { uid: cred.user.uid, name, email, ...extra, createdAt: serverTimestamp() }
    await setDoc(doc(db, collectionName, cred.user.uid), data, { merge: true })
    return { user: cred.user, profile: data }
  }
}

export function roleLogin(collectionName) {
  return async function login(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email, password)
    const snap = await getDoc(doc(db, collectionName, cred.user.uid))
    if (!snap.exists()) {
      await signOut(auth)
      throw new Error(`This account has no ${collectionName.slice(0, -1)} profile — sign up first.`)
    }
    return { user: cred.user, profile: snap.data() }
  }
}

export function roleLogout() {
  return signOut(auth)
}

/** Subscribes to auth state, resolving whether the signed-in uid has a
 * profile in `collectionName`. Fires callback(null) if signed out or the
 * uid isn't this role; callback({ user, profile }) once resolved. */
export function watchRoleAuth(collectionName, callback) {
  return onAuthStateChanged(auth, async (user) => {
    if (!user) { callback(null); return }
    try {
      const snap = await getDoc(doc(db, collectionName, user.uid))
      callback(snap.exists() ? { user, profile: snap.data() } : null)
    } catch {
      callback(undefined) // Firestore unreachable — "still checking", not "denied"
    }
  })
}

// ── Teacher classes ──────────────────────────────────────────────────────

export async function createClass(teacherId, name) {
  let code = randomCode()
  // Extremely unlikely to collide at 6 chars from a 32-symbol alphabet, but
  // check anyway since a collision would silently steal someone's roster.
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = await getDoc(doc(db, 'classes', code))
    if (!existing.exists()) break
    code = randomCode()
  }
  await setDoc(doc(db, 'classes', code), { teacherId, name, createdAt: serverTimestamp() })
  return code
}

export async function getTeacherClasses(teacherId) {
  const q = query(collection(db, 'classes'), where('teacherId', '==', teacherId))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ code: d.id, ...d.data() }))
}

export async function joinClass(studentUid, code) {
  const ref = doc(db, 'classes', code.toUpperCase().trim())
  const snap = await getDoc(ref)
  if (!snap.exists()) throw new Error('That class code doesn\'t exist. Double-check it with your teacher.')
  await setDoc(doc(db, 'users', studentUid), { classId: code.toUpperCase().trim() }, { merge: true })
  return snap.data()
}

export async function leaveClass(studentUid) {
  await setDoc(doc(db, 'users', studentUid), { classId: null }, { merge: true })
}

export async function getClassInfo(code) {
  if (!code) return null
  const snap = await getDoc(doc(db, 'classes', code))
  return snap.exists() ? { code, ...snap.data() } : null
}

export async function getStudentsInClass(code) {
  const q = query(collection(db, 'users'), where('classId', '==', code))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ uid: d.id, ...d.data() }))
}

// ── Parent ↔ student family codes ────────────────────────────────────────

/** A student's own shareable code — created once, reused thereafter. */
export async function getOrCreateFamilyCode(studentUid) {
  // Family codes are keyed by code, not by student, so search isn't O(1) —
  // instead the student's own users/{uid} doc caches which code is theirs.
  const userSnap = await getDoc(doc(db, 'users', studentUid))
  const existing = userSnap.data()?.familyCode
  if (existing) {
    const codeSnap = await getDoc(doc(db, 'familyCodes', existing))
    if (codeSnap.exists()) return existing
  }
  let code = randomCode()
  for (let attempt = 0; attempt < 5; attempt++) {
    const clash = await getDoc(doc(db, 'familyCodes', code))
    if (!clash.exists()) break
    code = randomCode()
  }
  await setDoc(doc(db, 'familyCodes', code), { studentUid, createdAt: serverTimestamp() })
  await setDoc(doc(db, 'users', studentUid), { familyCode: code }, { merge: true })
  return code
}

export async function linkParentToStudent(parentId, code) {
  const normalized = code.toUpperCase().trim()
  const codeSnap = await getDoc(doc(db, 'familyCodes', normalized))
  if (!codeSnap.exists()) throw new Error('That family code doesn\'t exist. Ask your child for the current code from their Profile page.')
  const studentUid = codeSnap.data().studentUid
  const linkId = `${parentId}_${studentUid}`
  await setDoc(doc(db, 'parentLinks', linkId), {
    parentId,
    studentUid,
    familyCode: normalized,
    createdAt: serverTimestamp(),
  })
  return studentUid
}

export async function unlinkParentFromStudent(parentId, studentUid) {
  await deleteDoc(doc(db, 'parentLinks', `${parentId}_${studentUid}`))
}

export async function getLinkedStudents(parentId) {
  const q = query(collection(db, 'parentLinks'), where('parentId', '==', parentId))
  const snap = await getDocs(q)
  const uids = snap.docs.map(d => d.data().studentUid)
  const profiles = await Promise.all(uids.map(async uid => {
    const s = await getDoc(doc(db, 'users', uid))
    return s.exists() ? { uid, ...s.data() } : null
  }))
  return profiles.filter(Boolean)
}

/** For the student's own Profile page: who currently has access. */
export async function getLinkedParents(studentUid) {
  const q = query(collection(db, 'parentLinks'), where('studentUid', '==', studentUid))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ linkId: d.id, ...d.data() }))
}
