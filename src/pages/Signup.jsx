// src/pages/Signup.jsx
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import VerifyAccount from '../components/VerifyAccount'
import AuthAurora from '../components/AuthAurora'
import Logo from '../components/Logo'

const STEPS = ['Account', 'Profile', 'Assessment', 'Dashboard']

// Basic client-side sanity check before we even try Firebase — real
// deliverability is only proven once the OTP round-trip below succeeds.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Signup() {
  const { signup, loginWithGoogle } = useAuth()
  const { isDark, toggleTheme } = useTheme()
  const navigate = useNavigate()

  // 'choose' -> pick Email -> the email form -> the OTP verify screen.
  const [stage, setStage] = useState('choose')

  const [emailForm, setEmailForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [emailError, setEmailError] = useState('')
  const [emailLoading, setEmailLoading] = useState(false)

  const [gLoading, setGLoading] = useState(false)
  const [googleError, setGoogleError] = useState('')

  function onEmailChange(e) { setEmailForm(p => ({ ...p, [e.target.name]: e.target.value })); setEmailError('') }

  const strength = (() => {
    const p = emailForm.password
    if (!p) return null
    if (p.length < 6)  return { label: 'Too short', color: 'var(--error)',   w: '20%' }
    if (p.length < 8)  return { label: 'Weak',      color: 'var(--warning)', w: '45%' }
    if (!/[A-Z]/.test(p) || !/[0-9]/.test(p)) return { label: 'Fair', color: 'var(--warning)', w: '65%' }
    return { label: 'Strong', color: 'var(--success)', w: '100%' }
  })()

  async function handleEmailSubmit(e) {
    e.preventDefault(); setEmailError('')
    if (!emailForm.name.trim())              { setEmailError('Please enter your full name.'); return }
    if (!emailForm.email)                    { setEmailError('Please enter your email.'); return }
    if (!EMAIL_RE.test(emailForm.email))     { setEmailError("That doesn't look like a valid email address."); return }
    if (emailForm.password.length < 6)       { setEmailError('Password must be at least 6 characters.'); return }
    if (emailForm.password !== emailForm.confirm) { setEmailError('Passwords do not match.'); return }
    setEmailLoading(true)
    try {
      await signup(emailForm.email, emailForm.password, emailForm.name.trim())
      setStage('verify-email') // account exists now — must verify before continuing
    }
    catch (err) { console.error(err.code, err.message); setEmailError(friendly(err.code)) }
    finally { setEmailLoading(false) }
  }

  async function handleGoogle() {
    setGLoading(true); setGoogleError('')
    try {
      await loginWithGoogle()
      // Google already verifies the mailbox during OAuth — see AuthContext.
      navigate('/profile-setup')
    }
    catch (err) { console.error(err.code, err.message); setGoogleError(friendly(err.code)) }
    finally { setGLoading(false) }
  }

  if (stage === 'verify-email') {
    return <VerifyAccount email={emailForm.email} onVerified={() => navigate('/profile-setup')} />
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 relative" style={{ background: 'var(--bg)' }}>
      <AuthAurora />
      <button onClick={toggleTheme} className="theme-toggle fixed top-5 right-5" style={{ zIndex: 10 }}
              title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}>
        {isDark ? '☀️' : '🌙'}
      </button>

      <div className="w-full max-w-md animate-slide-up relative" style={{ zIndex: 1 }}>

        {/* Brand */}
        <div className="flex items-center gap-3 mb-8">
          <Logo size={46} />
          <span style={{ fontFamily: 'DM Sans', fontWeight: 700, color: 'var(--ink)', fontSize: 16 }}>STRIDON</span>
        </div>

        {/* Step tracker */}
        <div className="flex items-center gap-2 mb-8">
          {STEPS.map((s, i) => (
            <div key={i} className="flex items-center gap-2 flex-1">
              <div className="flex flex-col items-center gap-1 w-full">
                <div className="w-full h-1 rounded-full transition-all duration-500" style={{ background: i === 0 ? 'var(--primary)' : 'var(--border)' }} />
                <span style={{ fontFamily: 'Inter', fontSize: 10, color: i === 0 ? 'var(--primary)' : 'var(--ink-4)', fontWeight: i === 0 ? 600 : 400 }}>
                  {s}
                </span>
              </div>
            </div>
          ))}
        </div>

        <h1 className="gradient-text" style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 26, marginBottom: 6 }}>
          Create your account
        </h1>
        <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)', marginBottom: 24 }}>
          Free forever. No credit card needed.
        </p>

        {/* ── STAGE: choose ── */}
        {stage === 'choose' && (
          <div className="card p-6 animate-card-bounce">
            <button onClick={handleGoogle} disabled={gLoading}
                    className="btn-shine w-full flex items-center justify-center gap-3 py-3 rounded-xl mb-4 transition-all duration-200 text-sm font-medium hover-lift"
                    style={{ border: '1.5px solid var(--border)', background: 'var(--surface-2)', color: 'var(--ink-2)', fontFamily: 'DM Sans' }}>
              {gLoading ? 'Connecting…' : (<>
                <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
                Continue with Google
              </>)}
            </button>
            {googleError && <div className="alert-error mb-4 animate-shake"><span className="flex-shrink-0">⚠</span> {googleError}</div>}

            <div className="flex items-center gap-3 mb-4">
              <div className="divider flex-1" />
              <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>or sign up with</span>
              <div className="divider flex-1" />
            </div>

            <button onClick={() => setStage('email-form')}
                    className="hover-lift rounded-xl p-4 text-center transition-all duration-150 w-full"
                    style={{ border: '1.5px solid var(--border)', background: 'var(--surface-2)' }}>
              <div style={{ fontSize: 26, marginBottom: 6 }}>📧</div>
              <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>Email</p>
              <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginTop: 2 }}>Verify by code</p>
            </button>
          </div>
        )}

        {/* ── STAGE: email-form ── */}
        {stage === 'email-form' && (
          <div className="card p-6 animate-card-bounce">
            <button onClick={() => setStage('choose')}
                    style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-4)', background: 'none', border: 'none', cursor: 'pointer', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 4 }}>
              ← Choose a different method
            </button>

            {emailError && (
              <div className="alert-error mb-4 animate-shake">
                <span className="flex-shrink-0">⚠</span> {emailError}
              </div>
            )}

            <form onSubmit={handleEmailSubmit} className="space-y-4">
              <div>
                <label className="field-label">Full Name</label>
                <input name="name" type="text" autoComplete="name"
                       placeholder="e.g. Rithesh Kumar" value={emailForm.name}
                       onChange={onEmailChange} className="input-field" />
              </div>
              <div>
                <label className="field-label">Email address</label>
                <input name="email" type="email" autoComplete="email"
                       placeholder="you@example.com" value={emailForm.email}
                       onChange={onEmailChange} className="input-field" />
              </div>
              <div>
                <label className="field-label">Password</label>
                <input name="password" type="password" autoComplete="new-password"
                       placeholder="Min. 6 characters" value={emailForm.password}
                       onChange={onEmailChange} className="input-field" />
                {strength && (
                  <div className="mt-1.5">
                    <div className="h-1 rounded-full w-full" style={{ background: 'var(--surface-2)' }}>
                      <div className="h-1 rounded-full transition-all duration-300"
                           style={{ width: strength.w, background: strength.color }} />
                    </div>
                    <span style={{ fontFamily: 'Inter', fontSize: 11, color: strength.color, marginTop: 2, display: 'block' }}>
                      {strength.label}
                    </span>
                  </div>
                )}
              </div>
              <div>
                <label className="field-label">Confirm Password</label>
                <input name="confirm" type="password" autoComplete="new-password"
                       placeholder="Repeat password" value={emailForm.confirm}
                       onChange={onEmailChange} className="input-field" />
                {emailForm.confirm && emailForm.password !== emailForm.confirm && (
                  <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--error)', marginTop: 2, display: 'block' }}>Passwords don't match</span>
                )}
                {emailForm.confirm && emailForm.password === emailForm.confirm && emailForm.confirm.length > 0 && (
                  <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--success)', marginTop: 2, display: 'block' }}>✓ Looks good</span>
                )}
              </div>

              <button type="submit" disabled={emailLoading} className="btn-primary btn-shine w-full py-3 text-sm">
                {emailLoading ? 'Creating account…' : 'Create Account →'}
              </button>
            </form>
          </div>
        )}

        {stage === 'choose' && (
          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', textAlign: 'center', marginTop: 16 }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }}>Sign in</Link>
          </p>
        )}
      </div>
    </div>
  )
}

function friendly(code) {
  const m = {
    'auth/email-already-in-use':    'An account with this email already exists. Try signing in.',
    'auth/invalid-email':           "That doesn't look like a valid email address.",
    'auth/weak-password':           'Password is too weak. Use at least 6 characters.',
    'auth/network-request-failed':  'Network error. Please check your internet connection.',
    'auth/operation-not-allowed':   'Email/Password sign-up not enabled. Enable it in Firebase Console → Authentication → Sign-in methods.',
    'auth/popup-closed-by-user':    'Google sign-in was cancelled.',
    'auth/popup-blocked':           'Popup blocked. Please allow popups for this site.',
  }
  return m[code] || `Sign-up failed [${code}]. Check Firebase Console and your .env file.`
}
