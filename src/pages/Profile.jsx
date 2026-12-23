// src/pages/Profile.jsx — Dedicated profile page
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Navbar from '../components/Navbar'
import TiltCard from '../components/TiltCard'
import FamilyClassroomCard from '../components/FamilyClassroomCard'

const CLASSES   = ['Class 9','Class 10']
const BOARDS    = ['CBSE','ICSE','State Board','IB','Cambridge (IGCSE)','Other']
const SUBJECTS  = ['Mathematics','Physics','Chemistry','Biology','Computer Science','English','History','Geography','Economics','Political Science','Accountancy','Business Studies','Fine Arts','Physical Education']
const INTERESTS = ['Technology & Coding','Science & Research','Arts & Design','Music & Performing Arts','Writing & Literature','Sports & Fitness','Business & Finance','Teaching & Social Work','Medicine & Healthcare','Engineering & Making','Environment & Nature','Media & Communication']

const LEARNING_MAP = { visual: 'Visual Learner 👁️', auditory: 'Auditory Learner 🎧', reading: 'Reading/Writing 📖', kinesthetic: 'Kinesthetic Learner 🛠️' }
const PERSONALITY_MAP = { analytical: 'Analytical Thinker 🔬', creative: 'Creative Mind 🎨', methodical: 'Methodical Worker 📋', logical: 'Logical Reasoner 🧩', leader: 'Natural Leader 🎯', empathetic: 'Empathetic Helper 💙' }
const STREAM_MAP = { stem: '⚗️ Science (PCM/PCB)', arts: '🎨 Arts & Humanities', commerce: '📈 Commerce', humanities: '📚 Humanities' }

export default function Profile() {
  const { userProfile, updateUserProfile } = useAuth()
  const navigate = useNavigate()
  const [editing, setEditing]   = useState(false)
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState('')
  const [success, setSuccess]   = useState('')

  const [form, setForm] = useState({
    name:               userProfile?.name              || '',
    class:              userProfile?.class             || '',
    board:              userProfile?.board             || '',
    school:             userProfile?.school            || '',
    // Profiles created before the switch to districts stored a city; keep
    // whatever the student already entered rather than blanking the field.
    district:           userProfile?.district          || userProfile?.city || '',
    favouriteSubjects:  userProfile?.favouriteSubjects || [],
    weakSubjects:       userProfile?.weakSubjects      || [],
    interests:          userProfile?.interests         || [],
    studyHoursPerDay:   userProfile?.studyHoursPerDay  || 2,
    goal:               userProfile?.goal              || '',
  })

  function toggleSub(type, s) {
    setForm(prev => {
      const list = prev[type]
      return { ...prev, [type]: list.includes(s) ? list.filter(x => x !== s) : list.length < 5 ? [...list, s] : list }
    })
  }
  function toggleInt(item) {
    setForm(prev => ({
      ...prev,
      interests: prev.interests.includes(item) ? prev.interests.filter(x => x !== item) : prev.interests.length < 6 ? [...prev.interests, item] : prev.interests
    }))
  }

  async function handleSave() {
    if (!form.class || !form.board) { setError('Class and Board are required.'); return }
    setSaving(true); setError(''); setSuccess('')
    try {
      await updateUserProfile({ ...form, profileCompleted: true })
      setSuccess('Profile updated successfully!')
      setEditing(false)
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      console.error(err)
      setError('Failed to save. Please try again.')
    } finally { setSaving(false) }
  }

  const S = (style) => ({ style })

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-8 animate-slide-up">
          <div>
            <button onClick={() => navigate('/dashboard')}
                    style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)', background: 'none', border: 'none', cursor: 'pointer', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
              ← Back to Dashboard
            </button>
            <h1 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 26, color: 'var(--ink)' }}>My Profile</h1>
            <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)', marginTop: 4 }}>
              Manage your academic details and preferences
            </p>
          </div>
          {!editing ? (
            <button onClick={() => setEditing(true)} className="btn-primary px-4 py-2.5 text-sm">
              ✎ Edit Profile
            </button>
          ) : (
            <div className="flex gap-2">
              <button onClick={() => { setEditing(false); setError('') }} className="btn-ghost px-4 py-2.5 text-sm">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary px-4 py-2.5 text-sm">
                {saving ? 'Saving…' : '✓ Save Changes'}
              </button>
            </div>
          )}
        </div>

        {error   && <div className="alert-error mb-4"><span>⚠</span> {error}</div>}
        {success && <div className="alert-success mb-4"><span>✓</span> {success}</div>}

        {/* AI Insights card (read-only always) */}
        {userProfile?.questionnaireCompleted && (
          <div className="card depth-card p-6 mb-6 animate-slide-up stagger-1">
            <p style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 600, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 14 }}>
              🧠 AI-Generated Insights
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { label: 'Learning Style',       value: LEARNING_MAP[userProfile?.learningStyle] || '—',    color: '#0EA5E9' },
                { label: 'Personality',          value: PERSONALITY_MAP[userProfile?.personality] || '—',   color: '#A855F7' },
                { label: 'Recommended Stream',   value: STREAM_MAP[userProfile?.interestArea] || '—',       color: 'var(--primary)' },
              ].map(item => (
                <TiltCard key={item.label} className="rounded-xl p-4" max={6}
                     style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>{item.label}</p>
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 14, color: item.color }}>{item.value}</p>
                </TiltCard>
              ))}
            </div>
            {userProfile?.avgResponseTime && (
              <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', marginTop: 12 }}>
                Avg. response time during assessment: <strong style={{ color: 'var(--ink-3)' }}>{userProfile.avgResponseTime}s</strong> per question
              </p>
            )}
          </div>
        )}

        {/* Avatar + basic info */}
        <div className="card depth-card p-6 mb-6 animate-slide-up stagger-2">
          <div className="flex items-center gap-5 mb-6">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold flex-shrink-0"
                 style={{ background: 'var(--primary-bg)', color: 'var(--primary)', fontFamily: 'DM Sans', border: '2px solid var(--primary-border)' }}>
              {userProfile?.name?.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase() || '?'}
            </div>
            <div>
              {editing ? (
                <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                       className="input-field text-lg font-bold" style={{ fontFamily: 'DM Sans', maxWidth: 280 }}
                       placeholder="Your full name" />
              ) : (
                <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 20, color: 'var(--ink)' }}>{userProfile?.name}</h2>
              )}
              <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)', marginTop: 2 }}>{userProfile?.email}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {/* Class */}
            <div>
              <label className="field-label">Class</label>
              {editing ? (
                <select value={form.class} onChange={e => setForm(p => ({ ...p, class: e.target.value }))} className="input-field text-sm">
                  <option value="">Select</option>
                  {CLASSES.map(c => <option key={c}>{c}</option>)}
                </select>
              ) : (
                <p style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 15, color: 'var(--ink)' }}>{userProfile?.class || '—'}</p>
              )}
            </div>
            {/* Board */}
            <div>
              <label className="field-label">Board</label>
              {editing ? (
                <select value={form.board} onChange={e => setForm(p => ({ ...p, board: e.target.value }))} className="input-field text-sm">
                  <option value="">Select</option>
                  {BOARDS.map(b => <option key={b}>{b}</option>)}
                </select>
              ) : (
                <p style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 15, color: 'var(--ink)' }}>{userProfile?.board || '—'}</p>
              )}
            </div>
            {/* District */}
            <div>
              <label className="field-label">District</label>
              {editing ? (
                <input value={form.district} onChange={e => setForm(p => ({ ...p, district: e.target.value }))}
                       className="input-field text-sm" placeholder="e.g. Bengaluru U South" />
              ) : (
                <p style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 15, color: 'var(--ink)' }}>{userProfile?.district || userProfile?.city || '—'}</p>
              )}
            </div>
            {/* Study hours */}
            <div>
              <label className="field-label">Study / Day</label>
              {editing ? (
                <input type="number" min="1" max="10" step="0.5" value={form.studyHoursPerDay}
                       onChange={e => setForm(p => ({ ...p, studyHoursPerDay: Number(e.target.value) }))}
                       className="input-field text-sm" />
              ) : (
                <p style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 15, color: 'var(--ink)' }}>{userProfile?.studyHoursPerDay ? `${userProfile.studyHoursPerDay} hrs` : '—'}</p>
              )}
            </div>
          </div>

          {/* School */}
          <div className="mt-4">
            <label className="field-label">School</label>
            {editing ? (
              <input value={form.school} onChange={e => setForm(p => ({ ...p, school: e.target.value }))}
                     className="input-field text-sm" placeholder="e.g. RNS High School" />
            ) : (
              <p style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 15, color: 'var(--ink)' }}>{userProfile?.school || '—'}</p>
            )}
          </div>
        </div>

        {/* Subjects */}
        <div className="card depth-card p-6 mb-6 animate-slide-up stagger-3">
          <p style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 600, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 14 }}>
            Subjects
          </p>

          <div className="mb-5">
            <p style={{ fontFamily: 'Inter', fontSize: 13, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 8 }}>
              Favourite Subjects {editing && <span style={{ fontWeight: 400, color: 'var(--ink-4)' }}>(up to 5)</span>}
            </p>
            {editing ? (
              <div className="flex flex-wrap gap-2">
                {SUBJECTS.map(s => (
                  <button key={s} type="button" onClick={() => toggleSub('favouriteSubjects', s)}
                          className={`chip ${form.favouriteSubjects.includes(s) ? 'active' : ''}`}>
                    {form.favouriteSubjects.includes(s) && '✓ '}{s}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {(userProfile?.favouriteSubjects || []).length > 0
                  ? userProfile.favouriteSubjects.map(s => (
                      <span key={s} style={{ background: 'var(--primary-bg)', border: '1px solid var(--primary-border)', color: 'var(--primary)', borderRadius: 8, padding: '4px 10px', fontFamily: 'Inter', fontSize: 12, fontWeight: 500 }}>{s}</span>
                    ))
                  : <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>None selected</p>
                }
              </div>
            )}
          </div>

          <div>
            <p style={{ fontFamily: 'Inter', fontSize: 13, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 8 }}>
              Needs Improvement {editing && <span style={{ fontWeight: 400, color: 'var(--ink-4)' }}>(up to 5)</span>}
            </p>
            {editing ? (
              <div className="flex flex-wrap gap-2">
                {SUBJECTS.map(s => (
                  <button key={s} type="button" onClick={() => toggleSub('weakSubjects', s)}
                          className={`chip ${form.weakSubjects.includes(s) ? 'active-orange' : ''}`}>
                    {form.weakSubjects.includes(s) && '✓ '}{s}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {(userProfile?.weakSubjects || []).length > 0
                  ? userProfile.weakSubjects.map(s => (
                      <span key={s} style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', color: '#B45309', borderRadius: 8, padding: '4px 10px', fontFamily: 'Inter', fontSize: 12, fontWeight: 500 }}>{s}</span>
                    ))
                  : <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>None selected</p>
                }
              </div>
            )}
          </div>
        </div>

        {/* Interests + Goal */}
        <div className="card depth-card p-6 mb-6 animate-slide-up stagger-4">
          <p style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 600, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 14 }}>
            Interests & Goal
          </p>

          <div className="mb-5">
            <p style={{ fontFamily: 'Inter', fontSize: 13, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 8 }}>
              Interests {editing && <span style={{ fontWeight: 400, color: 'var(--ink-4)' }}>(2–6)</span>}
            </p>
            {editing ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {INTERESTS.map(item => (
                  <button key={item} type="button" onClick={() => toggleInt(item)}
                          className={`chip text-left py-2.5 ${form.interests.includes(item) ? 'active' : ''}`}>
                    {form.interests.includes(item) && '✓ '}{item}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {(userProfile?.interests || []).length > 0
                  ? userProfile.interests.map(s => (
                      <span key={s} style={{ background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.2)', color: '#7C3AED', borderRadius: 8, padding: '4px 10px', fontFamily: 'Inter', fontSize: 12, fontWeight: 500 }}>{s}</span>
                    ))
                  : <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>None selected</p>
                }
              </div>
            )}
          </div>

          <div>
            <p style={{ fontFamily: 'Inter', fontSize: 13, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 8 }}>Dream Goal</p>
            {editing ? (
              <input value={form.goal} onChange={e => setForm(p => ({ ...p, goal: e.target.value }))}
                     className="input-field" placeholder="e.g. I want to become a software engineer at Google" />
            ) : (
              <div style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10, padding: '12px 16px' }}>
                <p style={{ fontFamily: 'DM Sans', fontSize: 14, color: 'var(--ink-2)', fontStyle: 'italic' }}>
                  {userProfile?.goal ? `"${userProfile.goal}"` : 'No goal set yet.'}
                </p>
              </div>
            )}
          </div>
        </div>

        <FamilyClassroomCard userProfile={userProfile} onProfileChange={updateUserProfile} />

        {/* Bottom save button (editing mode) */}
        {editing && (
          <div className="flex gap-3 mt-2">
            <button onClick={() => { setEditing(false); setError('') }} className="btn-ghost flex-1 py-3">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="btn-primary flex-1 py-3">
              {saving ? 'Saving…' : '✓ Save All Changes'}
            </button>
          </div>
        )}
      </main>
    </div>
  )
}
