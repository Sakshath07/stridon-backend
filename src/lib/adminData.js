// src/lib/adminData.js
// Real-time data layer for the admin dashboard — reads Firestore directly
// (through the admin's own Firebase app instance, see adminFirebase.js)
// instead of polling a backend REST endpoint.
//
// This is what makes the dashboard actually live: a student finishing a
// test writes straight to Firestore's `testResults` collection (see
// Tests.jsx), and every onSnapshot listener here fires the instant that
// write lands — no refresh button, no backend round-trip, no polling
// interval to tune. firestore.rules is what makes this safe to do from the
// browser: every read below is only permitted at all because the signed-in
// user has a matching `adminAccess` document (see isAdmin() there).
//
// `testResults` is subscribed ONCE, for the whole collection, rather than
// once per student — that both powers the directory's live per-student
// summary (tests taken, avg score, integrity) and feeds the detail view for
// whichever student is currently open, without opening a second listener
// for the same data.

import { collection, deleteDoc, doc, getDocs, onSnapshot, query, where, writeBatch } from 'firebase/firestore'
import { adminDb } from './adminFirebase'
import { RESOURCE_CATALOG } from '../data/resourceCatalog'

/**
 * Live users directory. callback(users[]) fires on the initial load and on
 * every subsequent create/update/delete anywhere in the `users` collection.
 */
export function subscribeUsers(callback, onError) {
  return onSnapshot(
    collection(adminDb, 'users'),
    snap => callback(snap.docs.map(d => ({ uid: d.id, ...d.data() }))),
    err => onError?.(err)
  )
}

/**
 * Live counts/lists across the Teacher/Parent/Classroom ecosystem — one
 * listener per collection, all admin-only per firestore.rules' isAdmin()
 * checks added alongside those features. Powers Admin.jsx's Community tab.
 */
export function subscribeCommunity(callback, onError) {
  const state = { teachers: [], parents: [], classes: [], parentLinks: [], classInvites: [], classMaterials: [], meetings: [] }
  const emit = () => callback({ ...state })
  const unsubs = ['teachers', 'parents', 'classes', 'parentLinks', 'classInvites', 'classMaterials', 'meetings'].map(name =>
    onSnapshot(collection(adminDb, name),
      snap => { state[name] = snap.docs.map(d => ({ id: d.id, ...d.data() })); emit() },
      err => onError?.(err))
  )
  return () => unsubs.forEach(u => u())
}

/**
 * Every test result, for every student, live. Callback receives a flat
 * array; callers group/filter by `uid` client-side (see summarizeTests and
 * Admin.jsx's per-student filter). One listener for the whole collection
 * scales far better than one-per-student for a directory-sized view.
 */
export function subscribeAllTestResults(callback, onError) {
  return onSnapshot(
    collection(adminDb, 'testResults'),
    snap => callback(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
    err => onError?.(err)
  )
}

function toMillis(ts) {
  return ts?.toMillis ? ts.toMillis() : 0
}

/** One student's tests, newest first. */
export function testsForUser(allTestResults, uid) {
  return allTestResults
    .filter(t => t.uid === uid)
    .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
}

/**
 * Directory-row summary for one student's tests: count, average score, an
 * integrity read (total proctoring violations across their tests — see
 * Tests.jsx's proctoringReport), and when they were last active.
 */
export function summarizeTests(tests) {
  if (!tests.length) return { count: 0, avgScore: null, violations: 0, lastAt: null }
  const avgScore = Math.round(tests.reduce((s, t) => s + (t.percentage || 0), 0) / tests.length)
  const violations = tests.reduce((s, t) => s + (t.proctoringReport?.totalViolations || 0), 0)
  const lastAt = tests.reduce((max, t) => Math.max(max, toMillis(t.createdAt)), 0)
  return { count: tests.length, avgScore, violations, lastAt: lastAt || null }
}

/**
 * Live streak / daily-tasks / adaptive-difficulty / pulse-check history /
 * confidence for one student — only subscribed while their detail view is
 * open. Returns an unsubscribe function that tears down all five listeners.
 *
 * Note: the adaptive-difficulty engine persists to `rl_state` (see
 * RLContext.jsx), not `improvement` — the older admin backend read
 * `improvement`, a collection nothing in this app ever actually writes to,
 * so that panel was always empty.
 */
export function subscribeUserExtras(uid, callback, onError) {
  const extras = { streak: null, dailyTasks: null, rlState: null, pulses: [], confidence: null }
  function emit() { callback({ ...extras }) }

  const unsubs = [
    onSnapshot(doc(adminDb, 'streaks', uid),
      snap => { extras.streak = snap.exists() ? snap.data() : null; emit() },
      err => onError?.(err)),
    onSnapshot(doc(adminDb, 'dailyTasks', uid),
      snap => { extras.dailyTasks = snap.exists() ? snap.data() : null; emit() },
      err => onError?.(err)),
    onSnapshot(doc(adminDb, 'rl_state', uid),
      snap => { extras.rlState = snap.exists() ? snap.data() : null; emit() },
      err => onError?.(err)),
    // Phase 2's drift re-checks (pulseChecks) — no orderBy, same reasoning
    // as testResults above; sorted client-side by whoever renders this.
    onSnapshot(query(collection(adminDb, 'pulseChecks'), where('uid', '==', uid)),
      snap => { extras.pulses = snap.docs.map(d => ({ id: d.id, ...d.data() })); emit() },
      err => onError?.(err)),
    // Phase D's two-axis confidence score — see lib/confidence.js.
    onSnapshot(doc(adminDb, 'confidence', uid),
      snap => { extras.confidence = snap.exists() ? snap.data() : null; emit() },
      err => onError?.(err)),
  ]
  return () => unsubs.forEach(u => u())
}

// Docs keyed directly by uid (doc id == uid).
const UID_KEYED_COLLECTIONS = [
  'users', 'streaks', 'dailyTasks', 'rl_state', 'achievements', 'confidence', 'questionHistory',
]
// Collections where uid is a field on each doc, not the doc id — every
// matching doc gets deleted too.
const UID_FIELD_COLLECTIONS = ['testResults', 'pulseChecks']

/**
 * Permanently deletes one student's Firestore data — their profile doc plus
 * every collection listed above — directly through the admin's own
 * Firestore connection (adminDb). Works entirely client-side: no backend
 * process needs to be running, since firestore.rules' isAdmin() already
 * grants the signed-in admin write/delete on all of these (see
 * firestore.rules). Does NOT remove the person's Firebase Auth login
 * account — only the backend's Admin SDK can do that (see
 * stridon-backend/api/admin_routes.py's delete_user / lib/adminApi.js's
 * deleteUser), so a deleted student could sign back in and get a fresh
 * blank profile doc recreated. Irreversible — the caller confirms with the
 * admin first (see Admin.jsx's handleDeleteUser).
 */
export async function deleteUserData(uid) {
  const batch = writeBatch(adminDb)
  let count = 0

  for (const coll of UID_KEYED_COLLECTIONS) {
    batch.delete(doc(adminDb, coll, uid))
    count++
  }

  for (const coll of UID_FIELD_COLLECTIONS) {
    const snap = await getDocs(query(collection(adminDb, coll), where('uid', '==', uid)))
    snap.forEach(d => { batch.delete(d.ref); count++ })
  }

  await batch.commit()
  return { uid, deletedDocs: count }
}

/**
 * Live resource-usage catalog: static metadata (RESOURCE_CATALOG) merged
 * with live call counts from Firestore's `resourceUsage` collection, which
 * the backend increments on every call to a resource it mediates (see
 * stridon-backend/usage.py). Browser-called resources (Groq, Gemini,
 * Firebase Auth, ...) are reported into the same collection client-side —
 * see lib/usageTracker.js — but that write goes through the backend's
 * /api/v1/usage endpoint, not straight from here, since this collection is
 * read-only to the client per firestore.rules.
 */
export function subscribeResourceUsage(callback, onError) {
  return onSnapshot(
    collection(adminDb, 'resourceUsage'),
    snap => {
      const counts = new Map(snap.docs.map(d => [d.id, d.data()]))
      const resources = RESOURCE_CATALOG.map(entry => {
        const row = counts.get(entry.key) || {}
        const count = Number(row.count || 0)
        const fail = Number(row.fail || 0)
        return {
          ...entry,
          count,
          ok: Number(row.ok || 0),
          fail,
          lastUsedAt: row.lastUsedAt || null,
          status: count && fail && fail / count > 0.25 ? 'failing' : count ? 'active' : 'idle',
        }
      }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))

      callback({
        resources,
        totalCalls: resources.reduce((s, r) => s + r.count, 0),
        totalFailures: resources.reduce((s, r) => s + r.fail, 0),
        activeCount: resources.filter(r => r.count > 0).length,
        resourceCount: resources.length,
      })
    },
    err => onError?.(err)
  )
}
