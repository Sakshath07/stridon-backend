// src/pages/Login.jsx
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import AuthAurora from '../components/AuthAurora'
import Logo from '../components/Logo'

export default function Login() {
  const { login, loginWithGoogle } = useAuth()
  const { isDark, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [form, setForm]     = useState({ email: '', password: '' })
  const [error, setError]   = useState('')
  const [loading, setLoading]       = useState(false)
  const [gLoading, setGLoading]     = useState(false)

  function onChange(e) { setForm(p => ({ ...p, [e.target.name]: e.target.value })); setError('') }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.email || !form.password) { setError('Please fill in both fields.'); return }
    setLoading(true); setError('')
    try { await login(form.email, form.password); navigate('/dashboard') }
    catch (err) { console.error(err.code, err.message); setError(friendly(err.code)) }
    finally { setLoading(false) }
  }

  async function handleGoogle() {
    setGLoading(true); setError('')
    try { await loginWithGoogle(); navigate('/dashboard') }
    catch (err) { console.error(err.code, err.message); setError(friendly(err.code)) }
    finally { setGLoading(false) }
  }

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--bg)' }}>
      {/* Left panel */}
      <div className="hidden lg:flex flex-col justify-between w-[420px] flex-shrink-0 p-10 relative overflow-hidden animate-panel-left"
           style={{ background: 'linear-gradient(160deg, #4F6EF7 0%, #7C3AED 100%)' }}>
        <div className="absolute inset-0" style={{ zIndex: 0 }}>
          <div className="aurora-blob" style={{ width: 340, height: 340, top: '-8%', left: '-15%', background: 'radial-gradient(circle, rgba(255,255,255,0.18) 0%, transparent 70%)', animation: 'auroraDrift1 20s ease-in-out infinite' }} />
          <div className="aurora-blob" style={{ width: 300, height: 300, bottom: '-10%', right: '-10%', background: 'radial-gradient(circle, rgba(34,211,238,0.20) 0%, transparent 70%)', animation: 'auroraDrift2 24s ease-in-out infinite' }} />
        </div>

        <div className="flex items-center gap-3 relative" style={{ zIndex: 1 }}>
          <Logo size={46} glow={false} />
          <span style={{ fontFamily: 'DM Sans', fontWeight: 700, color: 'white', fontSize: 16 }}>STRIDON</span>
        </div>
        <div className="relative" style={{ zIndex: 1 }}>
          <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 32, color: 'white', lineHeight: 1.25, marginBottom: 16 }}>
            Discover your path.<br />Unlock your potential.
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: 15, lineHeight: 1.6, fontFamily: 'Inter' }}>
            AI-powered career guidance and stream recommendations personalised to how you learn.
          </p>
          <div className="mt-10 flex flex-col gap-3">
            {['Behavioural analysis of your learning style','ML-based stream & career recommendations','AI study plans tailored to your schedule'].map((t,i) => (
              <div key={i} className="flex items-center gap-3 animate-slide-right" style={{ animationDelay: `${0.1 + i * 0.08}s` }}>
                <div className="w-5 h-5 rounded-full bg-white/25 flex items-center justify-center flex-shrink-0">
                  <span style={{ color: 'white', fontSize: 11 }}>✓</span>
                </div>
                <span style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, fontFamily: 'Inter' }}>{t}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="relative" style={{ zIndex: 1, color: 'rgba(255,255,255,0.4)', fontSize: 12, fontFamily: 'JetBrains Mono' }}>RNSIT · Batch #33 · 2026</p>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 relative">
        <AuthAurora />
        <button onClick={toggleTheme} className="theme-toggle fixed top-5 right-5" style={{ zIndex: 10 }}
                title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}>
          {isDark ? '☀️' : '🌙'}
        </button>

        <div className="w-full max-w-md animate-panel-right relative" style={{ zIndex: 1 }}>

          {/* Mobile brand */}
          <div className="flex items-center gap-3 mb-8 lg:hidden">
            <Logo size={46} />
            <span style={{ fontFamily: 'DM Sans', fontWeight: 700, color: 'var(--ink)', fontSize: 16 }}>STRIDON</span>
          </div>

          <h1 className="gradient-text" style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 28, marginBottom: 6 }}>
            Welcome back
          </h1>
          <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)', marginBottom: 28 }}>
            Sign in to continue your journey
          </p>

          <div className="card p-6 animate-card-bounce">
            {/* Google */}
            <button onClick={handleGoogle} disabled={gLoading}
                    className="btn-shine w-full flex items-center justify-center gap-3 py-3 rounded-xl mb-4 transition-all duration-200 text-sm font-medium hover-lift"
                    style={{ border: '1.5px solid var(--border)', background: 'var(--surface)', color: 'var(--ink-2)', fontFamily: 'DM Sans' }}>
              {gLoading ? 'Connecting…' : (<>
                <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
                Continue with Google
              </>)}
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="divider flex-1" />
              <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>or sign in with email</span>
              <div className="divider flex-1" />
            </div>

            {error && (
              <div className="alert-error mb-4 animate-shake">
                <span className="flex-shrink-0 mt-0.5">⚠</span>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="field-label">Email address</label>
                <input name="email" type="email" autoComplete="email"
                       placeholder="you@example.com" value={form.email}
                       onChange={onChange} className="input-field" />
              </div>
              <div>
                <label className="field-label">Password</label>
                <input name="password" type="password" autoComplete="current-password"
                       placeholder="Enter your password" value={form.password}
                       onChange={onChange} className="input-field" />
              </div>
              <button type="submit" disabled={loading} className="btn-primary btn-shine w-full py-3 text-sm">
                {loading ? 'Signing in…' : 'Sign In →'}
              </button>
            </form>
          </div>

          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', textAlign: 'center', marginTop: 20 }}>
            Don't have an account?{' '}
            <Link to="/signup" style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }}>
              Create one free
            </Link>
          </p>
          <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-4)', textAlign: 'center', marginTop: 10 }}>
            <Link to="/teacher" style={{ color: 'var(--ink-3)', textDecoration: 'none' }}>Teacher portal</Link>
            {' · '}
            <Link to="/parent" style={{ color: 'var(--ink-3)', textDecoration: 'none' }}>Parent portal</Link>
          </p>
        </div>
      </div>
    </div>
  )
}

function friendly(code) {
  const m = {
    'auth/user-not-found':          'No account found with this email. Please sign up first.',
    'auth/wrong-password':          'Incorrect password. Please try again.',
    'auth/invalid-email':           "That doesn't look like a valid email address.",
    'auth/invalid-credential':      'Incorrect email or password. Please check and try again.',
    'auth/too-many-requests':       'Too many failed attempts. Please wait a few minutes.',
    'auth/network-request-failed':  'Network error. Please check your internet connection.',
    'auth/operation-not-allowed':   'Email/Password login not enabled. Go to Firebase Console → Authentication → Sign-in methods → Enable Email/Password.',
    'auth/configuration-not-found': 'Firebase not configured correctly. Check your .env file.',
    'auth/popup-closed-by-user':    'Google sign-in was cancelled.',
    'auth/popup-blocked':           'Popup blocked. Please allow popups for this site.',
    'auth/user-disabled':           'This account has been disabled.',
  }
  return m[code] || `Sign-in failed [${code}]. Check Firebase Console and your .env file.`
}
