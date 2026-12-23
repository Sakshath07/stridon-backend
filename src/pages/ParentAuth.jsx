// src/pages/ParentAuth.jsx — combined login/signup for the Parent Dashboard
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useParentAuth } from '../context/ParentAuthContext'
import AuthAurora from '../components/AuthAurora'
import Logo from '../components/Logo'

export default function ParentAuth() {
  const { signup, login } = useParentAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function onChange(e) { setForm(p => ({ ...p, [e.target.name]: e.target.value })); setError('') }

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      if (mode === 'signup') {
        if (!form.name || !form.email || !form.password) throw new Error('Please fill in your name, email, and password.')
        await signup(form.email, form.password, form.name)
      } else {
        if (!form.email || !form.password) throw new Error('Please fill in both fields.')
        await login(form.email, form.password)
      }
      navigate('/parent/dashboard')
    } catch (err) {
      setError(err.message?.replace('Firebase: ', '').replace(/\(auth\/[a-z-]+\)\.?/, '') || 'Something went wrong.')
    } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12 relative" style={{ background: 'var(--bg)' }}>
      <AuthAurora />
      <div className="w-full max-w-md relative" style={{ zIndex: 1 }}>
        <div className="flex items-center gap-3 mb-8 justify-center">
          <div style={{ width: 52, height: 52, borderRadius: 14, background: 'linear-gradient(135deg,#EEF2FF,#F5F3FF)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 4px 16px rgba(79,110,247,0.15)' }}>
            <Logo size={36} glow={false} />
          </div>
          <span style={{ fontFamily: 'DM Sans', fontWeight: 700, color: 'var(--ink)', fontSize: 16 }}>STRIDON for Parents</span>
        </div>

        <div className="card p-6">
          <div className="flex gap-1 mb-5 p-1 rounded-xl" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            {['login', 'signup'].map(m => (
              <button key={m} onClick={() => { setMode(m); setError('') }} style={{
                flex: 1, fontFamily: 'Inter', fontSize: 13, fontWeight: mode === m ? 600 : 400,
                color: mode === m ? 'var(--primary)' : 'var(--ink-3)',
                background: mode === m ? 'var(--surface)' : 'transparent',
                border: 'none', borderRadius: 10, padding: '8px 0', cursor: 'pointer',
              }}>{m === 'login' ? 'Sign In' : 'Create Account'}</button>
            ))}
          </div>

          {error && <div className="alert-error mb-4"><span className="flex-shrink-0 mt-0.5">⚠</span><span>{error}</span></div>}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="field-label">Full name</label>
                <input name="name" value={form.name} onChange={onChange} className="input-field" placeholder="Your name" />
              </div>
            )}
            <div>
              <label className="field-label">Email address</label>
              <input name="email" type="email" value={form.email} onChange={onChange} className="input-field" placeholder="you@example.com" />
            </div>
            <div>
              <label className="field-label">Password</label>
              <input name="password" type="password" value={form.password} onChange={onChange} className="input-field" placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'} />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-sm">
              {loading ? 'Please wait…' : mode === 'signup' ? 'Create Parent Account →' : 'Sign In →'}
            </button>
          </form>
        </div>

        <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', textAlign: 'center', marginTop: 20 }}>
          After signing in, ask your child for their <strong>family code</strong> from their Profile page to link your account.
        </p>
        <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', textAlign: 'center', marginTop: 8 }}>
          Not a parent? <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }}>Student login</Link>
          {' · '}
          <Link to="/teacher" style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }}>Teacher login</Link>
        </p>
      </div>
    </div>
  )
}
