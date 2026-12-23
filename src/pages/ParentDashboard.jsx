// src/pages/ParentDashboard.jsx
// Deliberately framed to support a conversation, not deliver a verdict — no
// "you should make your child choose X" language anywhere here. A parent
// only ever sees a student who handed them a family code themselves (see
// firestore.rules' isLinkedParent()), and the student can revoke that at
// any time from their own Profile page.
import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParentAuth } from '../context/ParentAuthContext'
import Logo from '../components/Logo'
import { linkParentToStudent, getLinkedStudents, unlinkParentFromStudent } from '../lib/roleAuth'
import { subscribeConfidence } from '../lib/confidence'
import { subscribeStreamHistory } from '../lib/streamHistory'
import { getTeacherForClass, getDailyActivity } from '../lib/classroom'
import { SKILL_META } from '../data/skillMeta'
import ChatThread from '../components/ChatThread'

const STREAM_LABELS = { stem: 'Science', arts: 'Arts', commerce: 'Commerce', humanities: 'Humanities' }
const STREAM_COLORS = { stem: '#4F6EF7', arts: '#EC4899', commerce: '#F97316', humanities: '#16A34A' }

export default function ParentDashboard() {
  const { parent, profile, logout } = useParentAuth()
  const navigate = useNavigate()

  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [code, setCode] = useState('')
  const [linking, setLinking] = useState(false)
  const [error, setError] = useState('')
  const [active, setActive] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    const list = await getLinkedStudents(parent.uid)
    setStudents(list)
    if (list.length > 0) setActive(a => a || list[0].uid)
    setLoading(false)
  }, [parent?.uid])

  useEffect(() => { if (parent) load() }, [parent, load])

  async function handleLink(e) {
    e.preventDefault()
    if (!code.trim()) return
    setLinking(true); setError('')
    try {
      const uid = await linkParentToStudent(parent.uid, code.trim())
      setCode('')
      await load()
      setActive(uid)
    } catch (err) { setError(err.message) }
    finally { setLinking(false) }
  }

  async function handleUnlink(uid) {
    await unlinkParentFromStudent(parent.uid, uid)
    setStudents(s => s.filter(x => x.uid !== uid))
    if (active === uid) setActive(null)
  }

  async function handleLogout() { await logout(); navigate('/parent') }

  const activeStudent = students.find(s => s.uid === active)

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <nav style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)', padding: '12px 20px' }} className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div style={{ width: 38, height: 38, borderRadius: 10, background: 'linear-gradient(135deg,#EEF2FF,#F5F3FF)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Logo size={26} animate={false} glow={false} />
          </div>
          <span style={{ fontFamily: 'DM Sans', fontWeight: 700, color: 'var(--ink)', fontSize: 15 }}>STRIDON for Parents</span>
        </div>
        <div className="flex items-center gap-3">
          <span style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)' }}>{profile?.name}</span>
          <button onClick={handleLogout} className="btn-ghost text-xs px-3 py-1.5">Sign out</button>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="card p-5 mb-6" style={{ background: 'linear-gradient(135deg, var(--primary-bg), rgba(124,58,237,0.06))', borderColor: 'var(--primary-border)' }}>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)', marginBottom: 4 }}>💬 A tool for conversation, not a verdict</p>
          <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.6 }}>
            These are AI model fit indicators, not guarantees or instructions. Use this to start a conversation with your child about their interests and strengths — not to decide for them.
          </p>
        </div>

        {/* Link a student */}
        <form onSubmit={handleLink} className="flex gap-2 mb-6 flex-wrap">
          <input value={code} onChange={e => setCode(e.target.value)} placeholder="Enter your child's family code" className="input-field" style={{ maxWidth: 280, margin: 0, textTransform: 'uppercase' }} />
          <button type="submit" disabled={linking || !code.trim()} className="btn-primary text-sm px-5">{linking ? 'Linking…' : '+ Link Child'}</button>
        </form>
        {error && <div className="alert-error mb-4"><span>⚠</span><span>{error}</span></div>}

        {loading ? (
          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>Loading…</p>
        ) : students.length === 0 ? (
          <div className="card p-6 text-center">
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>No children linked yet. Ask your child for their family code from their Profile page.</p>
          </div>
        ) : (
          <>
            <div className="flex gap-2 mb-6 flex-wrap">
              {students.map(s => (
                <div key={s.uid} className="flex items-center gap-1">
                  <button onClick={() => setActive(s.uid)} style={{
                    fontFamily: 'Inter', fontSize: 13, fontWeight: active === s.uid ? 700 : 400,
                    color: active === s.uid ? 'var(--primary)' : 'var(--ink-2)',
                    background: active === s.uid ? 'var(--primary-bg)' : 'var(--surface-2)',
                    border: `1px solid ${active === s.uid ? 'var(--primary-border)' : 'var(--border)'}`,
                    borderRadius: 10, padding: '8px 14px', cursor: 'pointer',
                  }}>{s.name}</button>
                  <button onClick={() => handleUnlink(s.uid)} title="Unlink" style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', background: 'none', border: 'none', cursor: 'pointer', padding: '4px 6px' }}>✕</button>
                </div>
              ))}
            </div>

            {activeStudent && <ParentStudentView student={activeStudent} myUid={parent.uid} myName={profile?.name} />}
          </>
        )}
      </main>
    </div>
  )
}

function ParentStudentView({ student, myUid, myName }) {
  const [skills, setSkills] = useState(null)
  const [history, setHistory] = useState(null)
  // 'no-class' | 'loading' | 'error' | 'not-found' | a teacher object.
  // Previously this silently hung on "Loading…" forever whenever the
  // Firestore reads below failed (e.g. security rules not yet deployed) —
  // no .catch() meant setTeacher() just never fired again. Now every path
  // resolves to something the parent can actually see and understand.
  const [teacher, setTeacher] = useState(student.classId ? 'loading' : 'no-class')
  const [activity, setActivity] = useState(null) // null = loading, 'error', or the digest object

  useEffect(() => {
    const unsub1 = subscribeConfidence(student.uid, d => setSkills(d.skills || {}), () => setSkills({}))
    const unsub2 = subscribeStreamHistory(student.uid, setHistory, () => setHistory([]))
    return () => { unsub1?.(); unsub2?.() }
  }, [student.uid])

  useEffect(() => {
    setActivity(null)
    getDailyActivity(student.uid).then(setActivity).catch(err => { console.warn('[ParentDashboard] daily activity failed:', err.message); setActivity('error') })
  }, [student.uid])

  useEffect(() => {
    if (!student.classId) { setTeacher('no-class'); return }
    setTeacher('loading')
    getTeacherForClass(student.classId)
      .then(t => setTeacher(t || 'not-found'))
      .catch(err => { console.warn('[ParentDashboard] could not load teacher:', err.message); setTeacher('error') })
  }, [student.classId])

  const streamColor = STREAM_COLORS[student.recommendedStream] || '#4F6EF7'
  const firstName = student.name.split(' ')[0]

  return (
    <div className="space-y-4">
      {/* Daily digest — shown every time the parent opens the dashboard,
          including an explicit "no activity" state, since a silent absence
          of a card reads as "nothing to see" rather than "nothing happened
          today," which is exactly the gap the parent asked to close. */}
      <div className="card p-5" style={{ background: activity && activity !== 'error' && !activity.activeToday ? '#FFFBEB' : 'linear-gradient(135deg, var(--primary-bg), rgba(124,58,237,0.06))', borderColor: activity && activity !== 'error' && !activity.activeToday ? '#FDE68A' : 'var(--primary-border)' }}>
        <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13.5, color: 'var(--ink)', marginBottom: 6 }}>📅 Today</p>
        {activity === null && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-4)' }}>Loading…</p>}
        {activity === 'error' && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: '#DC2626' }}>Couldn't load today's activity.</p>}
        {activity && activity !== 'error' && (
          activity.activeToday ? (
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.6 }}>
              ✅ {firstName} has been active today
              {activity.testsToday > 0 && ` — ${activity.testsToday} test${activity.testsToday !== 1 ? 's' : ''} taken`}
              {activity.tasksTotalToday > 0 && `, ${activity.tasksDoneToday}/${activity.tasksTotalToday} daily tasks done`}
              {activity.streak > 0 && `. Current streak: 🔥 ${activity.streak} day${activity.streak !== 1 ? 's' : ''}`}.
            </p>
          ) : (
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: '#92400E', lineHeight: 1.6 }}>
              ⚠️ No activity from {firstName} yet today — no tests taken, no daily tasks completed.
            </p>
          )
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5" style={{ borderTop: `3px solid ${streamColor}` }}>
          <p style={{ fontFamily: 'Inter', fontSize: 10, fontWeight: 700, color: streamColor, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6 }}>Recommended Stream</p>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 18, color: 'var(--ink)' }}>{STREAM_LABELS[student.recommendedStream] || 'Not assessed yet'}</p>
          {student.recommendedStreamConfidence != null && <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>{student.recommendedStreamConfidence}% model confidence</p>}
        </div>
        <div className="card p-5">
          <p style={{ fontFamily: 'Inter', fontSize: 10, fontWeight: 700, color: '#7C3AED', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6 }}>Interests</p>
          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>{(student.interests || []).join(', ') || 'Not specified'}</p>
        </div>
        <div className="card p-5">
          <p style={{ fontFamily: 'Inter', fontSize: 10, fontWeight: 700, color: '#16A34A', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6 }}>Dream Goal</p>
          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5, fontStyle: 'italic' }}>{student.goal ? `"${student.goal}"` : 'Not set yet'}</p>
        </div>
      </div>

      <div className="card p-5">
        <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13.5, color: 'var(--ink)', marginBottom: 10 }}>Strengths & Areas to Improve</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <p style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 600, color: '#16A34A', marginBottom: 6 }}>STRONG SUBJECTS</p>
            <div className="flex flex-wrap gap-1.5">
              {(student.favouriteSubjects || []).length > 0 ? student.favouriteSubjects.map(s => (
                <span key={s} style={{ fontFamily: 'Inter', fontSize: 11.5, color: '#166534', background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 999, padding: '3px 10px' }}>{s}</span>
              )) : <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>None specified</span>}
            </div>
          </div>
          <div>
            <p style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 600, color: '#D97706', marginBottom: 6 }}>AREAS TO IMPROVE</p>
            <div className="flex flex-wrap gap-1.5">
              {(student.weakSubjects || []).length > 0 ? student.weakSubjects.map(s => (
                <span key={s} style={{ fontFamily: 'Inter', fontSize: 11.5, color: '#92400E', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 999, padding: '3px 10px' }}>{s}</span>
              )) : <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>None specified</span>}
            </div>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13.5, color: 'var(--ink)', marginBottom: 10 }}>{student.name.split(' ')[0]}'s Teacher</p>
        {teacher === 'loading' && <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>Loading…</p>}
        {teacher === 'no-class' && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-4)' }}>{student.name.split(' ')[0]} hasn't joined a class yet — once they do, their teacher will appear here to message.</p>}
        {teacher === 'not-found' && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-4)' }}>Couldn't find a teacher record for this class.</p>}
        {teacher === 'error' && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: '#DC2626' }}>Couldn't load teacher info — this usually means Firestore security rules haven't been deployed yet (<code style={{ fontFamily: 'JetBrains Mono', fontSize: 11 }}>firebase deploy --only firestore</code>).</p>}
        {teacher && typeof teacher === 'object' && (
          <>
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)' }}>{teacher.name} · {teacher.className}{teacher.school ? ` · ${teacher.school}` : ''}</p>
            <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)', marginTop: 4, marginBottom: 10 }}>Reach out to discuss {student.name.split(' ')[0]}'s progress.</p>
            <ChatThread myUid={myUid} myName={myName} otherUid={teacher.uid} otherName={teacher.name} />
          </>
        )}
      </div>

      <div className="card p-5">
        <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13.5, color: 'var(--ink)', marginBottom: 10 }}>Skill Snapshot</p>
        {skills === null ? <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>Loading…</p> : (
          <div className="space-y-2.5">
            {Object.entries(SKILL_META).map(([key, meta]) => {
              const score = skills[key] ?? 50
              return (
                <div key={key}>
                  <div className="flex justify-between mb-1">
                    <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-2)' }}>{meta.icon} {meta.label}</span>
                    <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-2)', fontWeight: 600 }}>{score}%</span>
                  </div>
                  <div style={{ height: 6, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${score}%`, background: meta.color, borderRadius: 99 }} />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {history && history.length > 0 && (
        <div className="card p-5">
          <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13.5, color: 'var(--ink)', marginBottom: 6 }}>Progress Over Time</p>
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>
            {history.length} assessment{history.length !== 1 ? 's' : ''} on record. Latest recommendation: <span style={{ color: streamColor, fontWeight: 600 }}>{STREAM_LABELS[history[history.length - 1].recommended]}</span> at {history[history.length - 1].confidence}% confidence.
            {history.length > 1 && history[history.length - 1].recommended !== history[history.length - 2].recommended && ' This is a change from the previous assessment — worth a conversation about what shifted.'}
          </p>
        </div>
      )}
    </div>
  )
}
