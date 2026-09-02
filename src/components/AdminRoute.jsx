// src/components/AdminRoute.jsx
// Guard for /admin. Unlike ProtectedRoute it knows nothing about student
// auth — an admin doesn't need (and isn't helped by) a student Firebase
// session, and a student session grants nothing here. Uses its own Firebase
// app instance (adminFirebase.js) with admin status decided by
// firestore.rules' isAdmin(), so this works whether or not
// stridon-backend is running at all — see lib/adminAuth.js.

import { useState, useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { watchAdminAuth } from '../lib/adminAuth'

export default function AdminRoute({ children }) {
  // undefined = still resolving Firebase's auth state, null = signed out /
  // not an admin, object = signed in and confirmed admin.
  const [adminUser, setAdminUser] = useState(undefined)

  useEffect(() => watchAdminAuth(setAdminUser), [])

  if (adminUser === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)' }}>Checking admin session…</p>
      </div>
    )
  }

  if (adminUser === null) return <Navigate to="/admin/login" replace />

  return children
}
