// src/lib/adminApi.js
// The admin dashboard reads Firestore directly now (see lib/adminData.js) —
// the users directory, per-student detail, and resource-usage counts all
// come from live onSnapshot listeners, not this file, so viewing the
// dashboard needs no backend running at all.
//
// This file is what's left: the one action that genuinely needs a backend,
// because it's a privileged WRITE no client should be trusted to make
// directly — resetting the resourceUsage counters. Authorized with the
// signed-in admin's Firebase ID token, re-verified server-side (see
// stridon-backend/admin_auth.py) rather than trusted from a client-side
// rules pass alone.

import { getAdminIdToken } from './adminAuth'

const ML_API_URL = import.meta.env.VITE_ML_API_URL || 'http://localhost:8000'

export async function resetResourceCounts() {
  const token = await getAdminIdToken()
  if (!token) throw new Error('Admin sign-in required.')

  const res = await fetch(`${ML_API_URL}/api/v1/admin/resources/reset`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15000),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail || `HTTP ${res.status}`)
  }
  return res.json()
}

// Permanently removes one student: their Firebase Auth account plus every
// Firestore document keyed to their uid — see stridon-backend/api/admin_routes.py's
// delete_user for the full list. Irreversible; the caller is responsible for
// confirming with the admin first.
export async function deleteUser(uid) {
  const token = await getAdminIdToken()
  if (!token) throw new Error('Admin sign-in required.')

  const res = await fetch(`${ML_API_URL}/api/v1/admin/users/${encodeURIComponent(uid)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20000),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail || `HTTP ${res.status}`)
  }
  return res.json()
}
