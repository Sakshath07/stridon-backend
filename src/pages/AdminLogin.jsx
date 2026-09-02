// src/pages/AdminLogin.jsx
// Standalone admin sign-in — deliberately separate from the student /login.
// Uses Firebase Auth directly (its own app instance — see
// lib/adminFirebase.js), the same infrastructure every student page already
// depends on, so this page works whether or not stridon-backend is running.
// "Is this account actually an admin" is decided by firestore.rules
// reading the Firestore adminAccess collection — see lib/adminAuth.js and
// stridon-backend/scripts/grant_admin.py, the only thing that can grant it.

import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { adminLogin, watchAdminAuth } from '../lib/adminAuth'
import Logo from '../components/Logo'

export default function AdminLogin() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => watchAdminAuth(user => {
    if (user) navigate('/admin', { replace: true })
  }), [navigate])

  async function handleSubmit(e) {
    e.preventDefault()
    if (busy) return
    setError(null)
    setBusy(true)
    try {
      await adminLogin(email, password)
      navigate('/admin', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg)' }}>
      <div className="card p-7" style={{ maxWidth: 400, width: '100%' }}>
        <div className="flex items-center gap-2" style={{ marginBottom: 6 }}>
          <Logo size={26} />
          <span style={{
            fontFamily: 'Inter', fontSize: 9.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em',
            color: '#7C3AED', background: '#7C3AED14', border: '1px solid #7C3AED35', borderRadius: 6, padding: '2px 7px',
          }}>Admin</span>
        </div>

        <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 20, color: 'var(--ink)' }}>Operator sign-in</p>
        <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', marginTop: 6, marginBottom: 20, lineHeight: 1.6 }}>
          A separate Firebase sign-in from any student account — a student login can't reach this dashboard, and this
          uses its own session even in the same browser tab.
        </p>

        <form onSubmit={handleSubmit}>
          <label style={{ fontFamily: 'Inter', fontSize: 11.5, fontWeight: 600, color: 'var(--ink-2)', display: 'block', marginBottom: 6 }}>
            Admin email
          </label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            autoComplete="username"
            autoFocus
            className="input-field"
            style={{ width: '100%', marginBottom: 14 }}
          />

          <label style={{ fontFamily: 'Inter', fontSize: 11.5, fontWeight: 600, color: 'var(--ink-2)', display: 'block', marginBottom: 6 }}>
            Password
          </label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            autoComplete="current-password"
            className="input-field"
            style={{ width: '100%', marginBottom: 18 }}
          />

          {error && (
            <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#EF4444', marginBottom: 14, lineHeight: 1.6 }}>{error}</p>
          )}

          <button
            type="submit"
            disabled={busy || !email || !password}
            className="btn-primary"
            style={{ width: '100%', opacity: busy || !email || !password ? 0.6 : 1, cursor: busy ? 'wait' : 'pointer' }}
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginTop: 16, lineHeight: 1.6 }}>
          No admin account yet? On the backend, run:<br />
          <code style={{ fontSize: 10.5 }}>python scripts/grant_admin.py you@email.com "password"</code>
        </p>

        <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)', marginTop: 18, textAlign: 'center' }}>
          <Link to="/login" style={{ color: 'var(--ink-3)' }}>← Student sign-in</Link>
        </p>
      </div>
    </div>
  )
}
