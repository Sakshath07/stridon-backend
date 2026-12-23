// src/pages/TeacherAuth.jsx — combined login/signup for the Teacher Dashboard
import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTeacherAuth } from '../context/TeacherAuthContext'
import AuthAurora from '../components/AuthAurora'
import Logo from '../components/Logo'
import SearchableSelect from '../components/SearchableSelect'
import { STATES, DISTRICTS_BY_STATE, loadSchoolsForDistrict } from '../data/indiaLocations'

export default function TeacherAuth() {
  const { signup, login } = useTeacherAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState('login') // login | signup
  const [form, setForm] = useState({ name: '', school: '', state: '', district: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Same State → District → School cascading picker as student Profile
  // Setup, using the same UDISE-derived school list — this is what lets a
  // teacher's `school` field exactly match a student's schoolDirectory
  // entry for discovery (see lib/classroom.js).
  const [schools, setSchools] = useState([])
  const [schoolsLoading, setSchoolsLoading] = useState(false)
  const requestRef = useRef(0)

  useEffect(() => {
    if (!form.state || !form.district) { setSchools([]); setSchoolsLoading(false); return }
    const req = ++requestRef.current
    setSchoolsLoading(true)
    loadSchoolsForDistrict(form.state, form.district).then(list => {
      if (req !== requestRef.current) return
      setSchools(list); setSchoolsLoading(false)
    })
  }, [form.state, form.district])

  function onChange(e) { setForm(p => ({ ...p, [e.target.name]: e.target.value })); setError('') }

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      if (mode === 'signup') {
        if (!form.name || !form.email || !form.password) throw new Error('Please fill in your name, email, and password.')
        if (!form.school) throw new Error('Please select your school — students at that school will be discoverable for you to invite.')
        await signup(form.email, form.password, form.name, form.school)
      } else {
        if (!form.email || !form.password) throw new Error('Please fill in both fields.')
        await login(form.email, form.password)
      }
      navigate('/teacher/dashboard')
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
          <span style={{ fontFamily: 'DM Sans', fontWeight: 700, color: 'var(--ink)', fontSize: 16 }}>STRIDON for Teachers</span>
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
              <>
                <div>
                  <label className="field-label">Full name</label>
                  <input name="name" value={form.name} onChange={onChange} className="input-field" placeholder="Your name" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="field-label">State</label>
                    <SearchableSelect
                      value={form.state}
                      onChange={state => setForm(p => ({ ...p, state, district: '', school: '' }))}
                      options={STATES}
                      placeholder="Start typing…"
                    />
                  </div>
                  <div>
                    <label className="field-label">District</label>
                    <SearchableSelect
                      value={form.district}
                      onChange={district => setForm(p => ({ ...p, district, school: '' }))}
                      options={form.state ? (DISTRICTS_BY_STATE[form.state] || []) : []}
                      placeholder={form.state ? 'Start typing…' : 'Pick a state first'}
                      disabled={!form.state}
                    />
                  </div>
                </div>
                <div>
                  <label className="field-label">School <span style={{ textTransform: 'none', fontWeight: 400, color: 'var(--ink-4)' }}>
                    {schoolsLoading ? '(loading…)' : schools.length ? `(${schools.length.toLocaleString('en-IN')} in ${form.district})` : '(pick a district first)'}
                  </span></label>
                  <SearchableSelect
                    value={form.school}
                    onChange={school => setForm(p => ({ ...p, school }))}
                    onOptionSelect={opt => setForm(p => ({ ...p, school: opt.name || opt.label }))}
                    options={schools}
                    renderOption={(opt) => (
                      <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <span>{opt.name}</span>
                        {opt.village && <span style={{ color: 'var(--ink-4)', fontSize: 11, flexShrink: 0 }}>{opt.village}</span>}
                      </span>
                    )}
                    placeholder={schoolsLoading ? 'Loading…' : form.district ? 'Start typing your school’s name…' : 'Select a district first'}
                    freeTextLabel="Use as typed —"
                  />
                </div>
              </>
            )}
            <div>
              <label className="field-label">Email address</label>
              <input name="email" type="email" value={form.email} onChange={onChange} className="input-field" placeholder="you@school.edu" />
            </div>
            <div>
              <label className="field-label">Password</label>
              <input name="password" type="password" value={form.password} onChange={onChange} className="input-field" placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'} />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-sm">
              {loading ? 'Please wait…' : mode === 'signup' ? 'Create Teacher Account →' : 'Sign In →'}
            </button>
          </form>
        </div>

        <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', textAlign: 'center', marginTop: 20 }}>
          Not a teacher? <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }}>Student login</Link>
          {' · '}
          <Link to="/parent" style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }}>Parent login</Link>
        </p>
      </div>
    </div>
  )
}
