// src/components/VerifyAccount.jsx
// Shown right after account creation via the Email path in Signup.jsx.
// Blocks progress into profile setup until the student enters the correct
// 6-digit code sent to their email — real OTP validation, not a skippable
// step.
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import AuthAurora from './AuthAurora'
import Logo from './Logo'
import OtpInput from './OtpInput'

const RESEND_COOLDOWN = 30 // seconds — mirrors the backend's own cooldown

export default function VerifyAccount({ email, onVerified }) {
  const { requestEmailOtp, confirmEmailOtp, checkOtpStatus } = useAuth()
  const [status, setStatus] = useState(null) // backend OTP availability, checked once on mount

  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [codeErr, setCodeErr] = useState(false)
  const [devNote, setDevNote] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [verified, setVerified] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const cooldownRef = useRef(null)

  useEffect(() => { checkOtpStatus().then(setStatus) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearInterval(cooldownRef.current), [])

  function startCooldown() {
    setCooldown(RESEND_COOLDOWN)
    clearInterval(cooldownRef.current)
    cooldownRef.current = setInterval(() => {
      setCooldown(c => {
        if (c <= 1) { clearInterval(cooldownRef.current); return 0 }
        return c - 1
      })
    }, 1000)
  }

  async function sendCode() {
    setLoading(true); setError(''); setDevNote(''); setCodeErr(false)
    try {
      const res = await requestEmailOtp()
      setSent(true); setCode('')
      startCooldown()
      if (res.devNote) setDevNote(res.devNote) // SMTP not configured — shown for local/dev testing only
    } catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }

  async function verifyCode(codeValue) {
    setLoading(true); setError(''); setCodeErr(false)
    try {
      await confirmEmailOtp(codeValue)
      setVerified(true)
      setTimeout(onVerified, 900) // let the success animation land before routing away
    } catch (err) {
      setError(err.message); setCodeErr(true)
      setTimeout(() => setCodeErr(false), 450)
    }
    finally { setLoading(false) }
  }

  if (verified) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 relative" style={{ background: 'var(--bg)' }}>
        <AuthAurora />
        <div className="text-center relative animate-scale-in" style={{ zIndex: 1 }}>
          <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-5 animate-check-pop"
               style={{ background: 'var(--success-bg)', border: '2px solid var(--success-border)' }}>
            <span style={{ fontSize: 40 }}>✓</span>
          </div>
          <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 22, color: 'var(--ink)' }}>You're verified!</h2>
          <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)', marginTop: 6 }}>Taking you to profile setup…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 relative" style={{ background: 'var(--bg)' }}>
      <AuthAurora />
      <div className="w-full max-w-md animate-slide-up relative" style={{ zIndex: 1 }}>
        <div className="flex items-center gap-3 mb-8">
          <Logo size={46} />
          <span style={{ fontFamily: 'DM Sans', fontWeight: 700, color: 'var(--ink)', fontSize: 16 }}>STRIDON</span>
        </div>

        <h1 className="gradient-text" style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 24, marginBottom: 6 }}>
          Verify your email
        </h1>
        <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)', marginBottom: 20 }}>
          One quick step — enter the 6-digit code to confirm you own this address.
        </p>

        {status && !status.emailUsable && (
          <div className="alert-info mb-4 animate-fade-in">
            <span className="flex-shrink-0">ℹ</span>
            <span>Email delivery isn't fully configured on the server yet — the code will be shown on screen here instead of arriving by email.</span>
          </div>
        )}

        <div className="card p-6 animate-card-bounce">
          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', marginBottom: 12 }}>
            We'll send a 6-digit code to <strong>{email}</strong>.
          </p>

          {error && <div className="alert-error mb-4 animate-shake"><span className="flex-shrink-0">⚠</span> {error}</div>}

          {!sent ? (
            <button onClick={sendCode} disabled={loading} className="btn-primary btn-shine w-full py-3 text-sm">
              {loading ? 'Sending…' : 'Send code'}
            </button>
          ) : (
            <div className="space-y-4 animate-fade-in">
              {devNote && (
                <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: '#B45309', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 8, padding: '8px 10px' }}>
                  {devNote}
                </p>
              )}
              <OtpInput value={code} onChange={setCode} onComplete={verifyCode} error={codeErr} disabled={loading} />
              <button type="button" onClick={() => verifyCode(code)} disabled={loading || code.length < 6}
                      className="btn-primary btn-shine w-full py-3 text-sm disabled:opacity-40">
                {loading ? 'Verifying…' : 'Verify & Continue →'}
              </button>
              <ResendButton loading={loading} cooldown={cooldown} onClick={sendCode} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function ResendButton({ loading, cooldown, onClick }) {
  return (
    <button type="button" onClick={onClick} disabled={loading || cooldown > 0}
            className="flex items-center justify-center gap-1.5 mx-auto"
            style={{ fontFamily: 'Inter', fontSize: 12.5, color: cooldown > 0 ? 'var(--ink-4)' : 'var(--primary)', background: 'none', border: 'none', cursor: cooldown > 0 ? 'default' : 'pointer' }}>
      {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
    </button>
  )
}
