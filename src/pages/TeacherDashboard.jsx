// src/pages/TeacherDashboard.jsx
// A roster-level view, not a surveillance tool: a teacher sees full profile
// data only for students who deliberately joined their class — either via a
// join code, or by accepting an invite the teacher sent after discovering
// them at the same school (see firestore.rules' isTeacherOfStudent() and
// lib/classroom.js's header comment on the discovery/invite consent model).
import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTeacherAuth } from '../context/TeacherAuthContext'
import Logo from '../components/Logo'
import { createClass, getTeacherClasses, getStudentsInClass } from '../lib/roleAuth'
import { subscribeConfidence } from '../lib/confidence'
import { subscribeStreamHistory } from '../lib/streamHistory'
import {
  getStudentsAtSchool, sendClassInvite, getInvitesSentByTeacher,
  addClassMaterial, getClassMaterials, deleteClassMaterial,
  scheduleMeeting, getClassMeetings, deleteMeeting,
  assignTask, getClassTasks, deleteTask, getTaskCompletionsForTask,
  getTestResultsForStudent, getDailyActivity,
} from '../lib/classroom'
import TeacherMessaging from '../components/TeacherMessaging'
import { SKILL_META } from '../data/skillMeta'

const STREAM_LABELS = { stem: 'Science', arts: 'Arts', commerce: 'Commerce', humanities: 'Humanities' }
const STREAM_COLORS = { stem: '#4F6EF7', arts: '#EC4899', commerce: '#F97316', humanities: '#16A34A' }
const TABS = [
  { id: 'roster', label: 'Roster', icon: '👥' },
  { id: 'discover', label: 'Discover & Invite', icon: '🔍' },
  { id: 'tasks', label: 'Tasks', icon: '📝' },
  { id: 'materials', label: 'Materials', icon: '📎' },
  { id: 'meetings', label: 'Meetings', icon: '🗓️' },
  { id: 'messages', label: 'Messages', icon: '💬' },
]

export default function TeacherDashboard() {
  const { teacher, profile, logout } = useTeacherAuth()
  const navigate = useNavigate()

  const [tab, setTab] = useState('roster')
  const [classes, setClasses] = useState([])
  const [activeClass, setActiveClass] = useState(null)
  const [roster, setRoster] = useState([])
  const [loadingRoster, setLoadingRoster] = useState(false)
  const [newClassName, setNewClassName] = useState('')
  const [creating, setCreating] = useState(false)
  const [copiedCode, setCopiedCode] = useState('')
  const [selectedStudent, setSelectedStudent] = useState(null)

  const loadClasses = useCallback(async () => {
    const list = await getTeacherClasses(teacher.uid)
    setClasses(list)
    if (list.length > 0 && !activeClass) setActiveClass(list[0].code)
  }, [teacher?.uid]) // eslint-disable-line

  useEffect(() => { if (teacher) loadClasses() }, [teacher, loadClasses])

  useEffect(() => {
    if (!activeClass) { setRoster([]); return }
    setLoadingRoster(true)
    getStudentsInClass(activeClass).then(list => { setRoster(list); setLoadingRoster(false) })
  }, [activeClass, tab])

  async function handleCreateClass(e) {
    e.preventDefault()
    if (!newClassName.trim()) return
    setCreating(true)
    try {
      const code = await createClass(teacher.uid, newClassName.trim())
      setNewClassName('')
      await loadClasses()
      setActiveClass(code)
    } finally { setCreating(false) }
  }

  function copyCode(code) {
    navigator.clipboard?.writeText(code)
    setCopiedCode(code)
    setTimeout(() => setCopiedCode(''), 1500)
  }

  async function handleLogout() { await logout(); navigate('/teacher') }

  function flagsFor(s) {
    const flags = []
    if (!s.questionnaireCompleted) flags.push({ label: 'Assessment not taken', color: '#DC2626' })
    else if ((s.recommendedStreamConfidence || 100) < 60) flags.push({ label: 'Low confidence result', color: '#D97706' })
    return flags
  }

  const activeClassObj = classes.find(c => c.code === activeClass)

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <nav style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)', padding: '12px 20px' }} className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div style={{ width: 38, height: 38, borderRadius: 10, background: 'linear-gradient(135deg,#EEF2FF,#F5F3FF)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Logo size={26} animate={false} glow={false} />
          </div>
          <span style={{ fontFamily: 'DM Sans', fontWeight: 700, color: 'var(--ink)', fontSize: 15 }}>STRIDON for Teachers</span>
        </div>
        <div className="flex items-center gap-3">
          <span style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)' }}>{profile?.name}{profile?.school ? ` · ${profile.school}` : ''}</span>
          <button onClick={handleLogout} className="btn-ghost text-xs px-3 py-1.5">Sign out</button>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-4 py-8">
        <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 24, color: 'var(--ink)', marginBottom: 4 }}>Your Classes</h1>
        <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', marginBottom: 20 }}>Share a class code, or discover and invite students from your own school.</p>

        <form onSubmit={handleCreateClass} className="flex gap-2 mb-6 flex-wrap">
          <input value={newClassName} onChange={e => setNewClassName(e.target.value)} placeholder="e.g. Class 10-B" className="input-field" style={{ maxWidth: 260, margin: 0 }} />
          <button type="submit" disabled={creating || !newClassName.trim()} className="btn-primary text-sm px-5">
            {creating ? 'Creating…' : '+ New Class'}
          </button>
        </form>

        {classes.length > 0 && (
          <div className="flex gap-2 mb-4 flex-wrap">
            {classes.map(c => (
              <div key={c.code} className="flex items-center gap-1">
                <button onClick={() => { setActiveClass(c.code); setSelectedStudent(null) }} style={{
                  fontFamily: 'Inter', fontSize: 13, fontWeight: activeClass === c.code ? 700 : 400,
                  color: activeClass === c.code ? 'var(--primary)' : 'var(--ink-2)',
                  background: activeClass === c.code ? 'var(--primary-bg)' : 'var(--surface-2)',
                  border: `1px solid ${activeClass === c.code ? 'var(--primary-border)' : 'var(--border)'}`,
                  borderRadius: 10, padding: '8px 14px', cursor: 'pointer',
                }}>{c.name}</button>
                <button onClick={() => copyCode(c.code)} title="Copy join code" style={{
                  fontFamily: 'JetBrains Mono', fontSize: 11, color: 'var(--ink-3)', background: 'var(--surface-2)',
                  border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', cursor: 'pointer',
                }}>{copiedCode === c.code ? '✓ Copied' : c.code}</button>
              </div>
            ))}
          </div>
        )}

        {classes.length === 0 ? (
          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>Create your first class above to get a join code, then use the tabs below.</p>
        ) : (
          <>
            <div className="flex gap-1 mb-5 p-1 rounded-xl w-fit" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', flexWrap: 'wrap' }}>
              {TABS.map(t => (
                <button key={t.id} onClick={() => setTab(t.id)} style={{
                  fontFamily: 'Inter', fontSize: 12.5, fontWeight: tab === t.id ? 600 : 400,
                  color: tab === t.id ? 'var(--primary)' : 'var(--ink-3)',
                  background: tab === t.id ? 'var(--surface)' : 'transparent',
                  border: 'none', borderRadius: 10, padding: '7px 13px', cursor: 'pointer',
                }}>{t.icon} {t.label}</button>
              ))}
            </div>

            {tab === 'roster' && (
              loadingRoster ? (
                <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>Loading roster…</p>
              ) : roster.length === 0 ? (
                <div className="card p-6 text-center">
                  <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>No students have joined this class yet. Share the code <strong>{activeClass}</strong>, or invite students from the Discover tab.</p>
                </div>
              ) : (
                <div className="card p-0" style={{ overflow: 'hidden' }}>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                          {['Student', 'Class', 'Recommended Stream', 'Confidence', 'Flags', ''].map(h => (
                            <th key={h} style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 700, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left', padding: '10px 16px' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {roster.map(s => {
                          const flags = flagsFor(s)
                          const streamColor = STREAM_COLORS[s.recommendedStream] || 'var(--ink-4)'
                          return (
                            <tr key={s.uid} style={{ borderBottom: '1px solid var(--border)' }}>
                              <td style={{ padding: '10px 16px', fontFamily: 'DM Sans', fontWeight: 600, fontSize: 13, color: 'var(--ink)' }}>{s.name}</td>
                              <td style={{ padding: '10px 16px', fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)' }}>{s.class || '—'} {s.board || ''}</td>
                              <td style={{ padding: '10px 16px', fontFamily: 'Inter', fontSize: 12.5, color: streamColor, fontWeight: 600 }}>{STREAM_LABELS[s.recommendedStream] || '—'}</td>
                              <td style={{ padding: '10px 16px', fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)' }}>{s.recommendedStreamConfidence != null ? `${s.recommendedStreamConfidence}%` : '—'}</td>
                              <td style={{ padding: '10px 16px' }}>
                                {flags.map(f => (
                                  <span key={f.label} style={{ fontFamily: 'Inter', fontSize: 10.5, fontWeight: 600, color: f.color, background: `${f.color}14`, border: `1px solid ${f.color}35`, borderRadius: 999, padding: '2px 9px', marginRight: 4, display: 'inline-block', marginBottom: 2 }}>{f.label}</span>
                                ))}
                              </td>
                              <td style={{ padding: '10px 16px' }}>
                                <button onClick={() => setSelectedStudent(s)} className="btn-ghost text-xs px-3 py-1.5">Inspect →</button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            )}

            {tab === 'discover' && (
              <DiscoverAndInvite teacher={teacher} profile={profile} classes={classes} activeClass={activeClass} onInvited={() => {}} />
            )}

            {tab === 'tasks' && activeClassObj && (
              <TasksPanel teacherId={teacher.uid} classId={activeClass} />
            )}

            {tab === 'materials' && activeClassObj && (
              <MaterialsPanel teacherId={teacher.uid} classId={activeClass} />
            )}

            {tab === 'meetings' && activeClassObj && (
              <MeetingsPanel teacherId={teacher.uid} classId={activeClass} />
            )}

            {tab === 'messages' && (
              <TeacherMessaging myUid={teacher.uid} myName={profile?.name} mySchool={profile?.school} />
            )}
          </>
        )}

        {selectedStudent && (
          <StudentInspectPanel student={selectedStudent} onClose={() => setSelectedStudent(null)} />
        )}
      </main>
    </div>
  )
}

// ── Discover & Invite ──────────────────────────────────────────────────
function DiscoverAndInvite({ teacher, profile, classes, activeClass }) {
  const [students, setStudents] = useState(null)
  const [invitedUids, setInvitedUids] = useState(new Set())
  const [inviting, setInviting] = useState('')

  useEffect(() => {
    if (!profile?.school) { setStudents([]); return }
    getStudentsAtSchool(profile.school).then(setStudents)
  }, [profile?.school])

  useEffect(() => {
    if (!activeClass) return
    getInvitesSentByTeacher(teacher.uid, activeClass).then(invites => {
      setInvitedUids(new Set(invites.map(i => i.studentUid)))
    })
  }, [teacher.uid, activeClass])

  async function invite(student) {
    const cls = classes.find(c => c.code === activeClass)
    if (!cls) return
    setInviting(student.uid)
    try {
      await sendClassInvite(teacher.uid, activeClass, cls.name, student)
      setInvitedUids(s => new Set([...s, student.uid]))
    } finally { setInviting('') }
  }

  if (!profile?.school) {
    return <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>No school set on your account.</p>
  }
  if (students === null) return <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>Looking up students at {profile.school}…</p>
  if (students.length === 0) return <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>No students at {profile.school} have completed their profile yet.</p>

  const activeClassName = classes.find(c => c.code === activeClass)?.name

  return (
    <div className="card p-0" style={{ overflow: 'hidden' }}>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
        <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>Students at <strong>{profile.school}</strong> — invite into <strong>{activeClassName || 'your active class'}</strong>. They'll see the invite on their Profile page and choose to accept.</p>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            {students.map(s => (
              <tr key={s.uid} style={{ borderBottom: '1px solid var(--border)' }}>
                <td style={{ padding: '10px 16px', fontFamily: 'DM Sans', fontWeight: 600, fontSize: 13, color: 'var(--ink)' }}>{s.name}</td>
                <td style={{ padding: '10px 16px', fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)' }}>{s.class} · {s.board}</td>
                <td style={{ padding: '10px 16px', textAlign: 'right' }}>
                  {invitedUids.has(s.uid) ? (
                    <span style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)' }}>Invited ✓</span>
                  ) : (
                    <button onClick={() => invite(s)} disabled={inviting === s.uid} className="btn-ghost text-xs px-3 py-1.5">{inviting === s.uid ? 'Sending…' : 'Invite →'}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Materials ────────────────────────────────────────────────────────────
function MaterialsPanel({ teacherId, classId }) {
  const [items, setItems] = useState(null)
  const [form, setForm] = useState({ title: '', type: 'link', content: '' })
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => { getClassMaterials(classId).then(setItems) }, [classId])
  useEffect(() => { load() }, [load])

  async function add(e) {
    e.preventDefault()
    if (!form.title.trim() || !form.content.trim()) return
    setSaving(true)
    try {
      await addClassMaterial(teacherId, classId, form)
      setForm({ title: '', type: 'link', content: '' })
      await load()
    } finally { setSaving(false) }
  }
  async function remove(id) { await deleteClassMaterial(id); load() }

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="card p-4 space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="Title" className="input-field" style={{ margin: 0 }} />
          <select value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))} className="input-field" style={{ margin: 0 }}>
            <option value="link">Link</option>
            <option value="note">Text note</option>
          </select>
          <button type="submit" disabled={saving} className="btn-primary text-sm">{saving ? 'Adding…' : '+ Share'}</button>
        </div>
        {form.type === 'link' ? (
          <input value={form.content} onChange={e => setForm(p => ({ ...p, content: e.target.value }))} placeholder="https://…" className="input-field" style={{ margin: 0 }} />
        ) : (
          <textarea value={form.content} onChange={e => setForm(p => ({ ...p, content: e.target.value }))} placeholder="Write a note for your class…" className="input-field" style={{ margin: 0, minHeight: 70 }} />
        )}
      </form>

      {items === null ? (
        <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>Loading…</p>
      ) : items.length === 0 ? (
        <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>Nothing shared yet.</p>
      ) : (
        <div className="space-y-2">
          {items.map(m => (
            <div key={m.id} className="card p-4 flex items-start justify-between gap-3">
              <div>
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)' }}>{m.type === 'link' ? '🔗' : '📝'} {m.title}</p>
                {m.type === 'link' ? (
                  <a href={m.content} target="_blank" rel="noreferrer" style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--primary)', wordBreak: 'break-all' }}>{m.content}</a>
                ) : (
                  <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-2)', whiteSpace: 'pre-wrap', marginTop: 4 }}>{m.content}</p>
                )}
              </div>
              <button onClick={() => remove(m.id)} style={{ fontFamily: 'Inter', fontSize: 11, color: '#DC2626', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}>Remove</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Tasks ────────────────────────────────────────────────────────────────
function TasksPanel({ teacherId, classId }) {
  const [items, setItems] = useState(null)
  const [form, setForm] = useState({ title: '', description: '', dueDate: '' })
  const [saving, setSaving] = useState(false)
  const [completions, setCompletions] = useState({}) // taskId -> count

  const load = useCallback(async () => {
    const tasks = await getClassTasks(classId)
    setItems(tasks)
    const counts = {}
    await Promise.all(tasks.map(async t => { counts[t.id] = (await getTaskCompletionsForTask(t.id)).length }))
    setCompletions(counts)
  }, [classId])
  useEffect(() => { load() }, [load])

  async function add(e) {
    e.preventDefault()
    if (!form.title.trim()) return
    setSaving(true)
    try {
      await assignTask(teacherId, classId, form)
      setForm({ title: '', description: '', dueDate: '' })
      await load()
    } finally { setSaving(false) }
  }
  async function remove(id) { await deleteTask(id); load() }

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="card p-4 space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="Task title" className="input-field" style={{ margin: 0 }} />
          <input type="date" value={form.dueDate} onChange={e => setForm(p => ({ ...p, dueDate: e.target.value }))} className="input-field" style={{ margin: 0 }} />
          <button type="submit" disabled={saving} className="btn-primary text-sm">{saving ? 'Assigning…' : '+ Assign'}</button>
        </div>
        <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Instructions (optional)" className="input-field" style={{ margin: 0, minHeight: 60 }} />
      </form>

      {items === null ? (
        <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>Loading…</p>
      ) : items.length === 0 ? (
        <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>No tasks assigned yet.</p>
      ) : (
        <div className="space-y-2">
          {items.map(t => (
            <div key={t.id} className="card p-4 flex items-start justify-between gap-3">
              <div>
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)' }}>📝 {t.title}</p>
                {t.description && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-2)', marginTop: 4, whiteSpace: 'pre-wrap' }}>{t.description}</p>}
                <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginTop: 4 }}>
                  {t.dueDate ? `Due ${new Date(t.dueDate).toLocaleDateString()} · ` : ''}{completions[t.id] || 0} completed
                </p>
              </div>
              <button onClick={() => remove(t.id)} style={{ fontFamily: 'Inter', fontSize: 11, color: '#DC2626', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}>Remove</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Meetings ─────────────────────────────────────────────────────────────
function MeetingsPanel({ teacherId, classId }) {
  const [items, setItems] = useState(null)
  const [form, setForm] = useState({ title: '', scheduledAt: '', link: '' })
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => { getClassMeetings(classId).then(setItems) }, [classId])
  useEffect(() => { load() }, [load])

  async function add(e) {
    e.preventDefault()
    if (!form.title.trim() || !form.scheduledAt || !form.link.trim()) return
    setSaving(true)
    try {
      await scheduleMeeting(teacherId, classId, form)
      setForm({ title: '', scheduledAt: '', link: '' })
      await load()
    } finally { setSaving(false) }
  }
  async function remove(id) { await deleteMeeting(id); load() }

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="card p-4 space-y-2">
        <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)' }}>Paste a Google Meet / Zoom / Jitsi link — STRIDON schedules the session, the call itself happens on that link.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. Doubt-clearing session" className="input-field" style={{ margin: 0 }} />
          <input type="datetime-local" value={form.scheduledAt} onChange={e => setForm(p => ({ ...p, scheduledAt: e.target.value }))} className="input-field" style={{ margin: 0 }} />
          <button type="submit" disabled={saving} className="btn-primary text-sm">{saving ? 'Scheduling…' : '+ Schedule'}</button>
        </div>
        <input value={form.link} onChange={e => setForm(p => ({ ...p, link: e.target.value }))} placeholder="Meeting link (https://…)" className="input-field" style={{ margin: 0 }} />
      </form>

      {items === null ? (
        <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>Loading…</p>
      ) : items.length === 0 ? (
        <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>No meetings scheduled.</p>
      ) : (
        <div className="space-y-2">
          {items.map(m => (
            <div key={m.id} className="card p-4 flex items-start justify-between gap-3">
              <div>
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)' }}>🗓️ {m.title}</p>
                <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginTop: 2 }}>{new Date(m.scheduledAt).toLocaleString()}</p>
                <a href={m.link} target="_blank" rel="noreferrer" style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--primary)' }}>Join link →</a>
              </div>
              <button onClick={() => remove(m.id)} style={{ fontFamily: 'Inter', fontSize: 11, color: '#DC2626', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}>Cancel</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function StudentInspectPanel({ student, onClose }) {
  const [skills, setSkills] = useState(null)
  const [history, setHistory] = useState(null)
  const [tests, setTests] = useState(null)
  const [activity, setActivity] = useState(null)

  useEffect(() => {
    const unsub1 = subscribeConfidence(student.uid, d => setSkills(d.skills || {}), () => setSkills({}))
    const unsub2 = subscribeStreamHistory(student.uid, setHistory, () => setHistory([]))
    getTestResultsForStudent(student.uid).then(setTests).catch(() => setTests([]))
    getDailyActivity(student.uid).then(setActivity).catch(() => setActivity('error'))
    return () => { unsub1?.(); unsub2?.() }
  }, [student.uid])

  const streamColor = STREAM_COLORS[student.recommendedStream] || '#4F6EF7'
  const avgScore = tests?.length ? Math.round(tests.reduce((a, t) => a + t.percentage, 0) / tests.length) : null

  return (
    <div className="card p-6 mt-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 18, color: 'var(--ink)' }}>{student.name}</p>
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>{student.class} · {student.board} · Goal: {student.goal || 'not set'}</p>
        </div>
        <button onClick={onClose} className="btn-ghost text-xs px-3 py-1.5">✕ Close</button>
      </div>

      {activity && activity !== 'error' && (
        <div className="p-3 rounded-lg mb-4" style={{ background: activity.activeToday ? '#F0FDF4' : '#FFFBEB', border: `1px solid ${activity.activeToday ? '#BBF7D0' : '#FDE68A'}` }}>
          <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: activity.activeToday ? '#166534' : '#92400E' }}>
            {activity.activeToday ? `✅ Active today — ${activity.testsToday} test(s), ${activity.tasksDoneToday}/${activity.tasksTotalToday} tasks done, 🔥 ${activity.streak} day streak` : '⚠️ No activity from this student today'}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: 'var(--ink)', marginBottom: 8 }}>Profile</p>
          <div className="space-y-1.5">
            {[
              ['Personality', student.personality],
              ['Learning Style', student.learningStyle],
              ['Interest Area', student.interestArea],
              ['Strong Subjects', (student.favouriteSubjects || []).join(', ') || '—'],
              ['Weak Subjects', (student.weakSubjects || []).join(', ') || '—'],
            ].map(([label, val]) => (
              <div key={label} className="flex justify-between">
                <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>{label}</span>
                <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-2)', fontWeight: 500, textTransform: 'capitalize' }}>{val || '—'}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: 'var(--ink)', marginBottom: 8 }}>Skill Snapshot</p>
          {skills === null ? <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>Loading…</p> : (
            <div className="space-y-2">
              {Object.entries(SKILL_META).map(([key, meta]) => {
                const score = skills[key] ?? 50
                return (
                  <div key={key}>
                    <div className="flex justify-between mb-0.5">
                      <span style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-3)' }}>{meta.icon} {meta.label}</span>
                      <span style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-2)', fontWeight: 600 }}>{score}%</span>
                    </div>
                    <div style={{ height: 5, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${score}%`, background: meta.color, borderRadius: 99 }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <div className="mt-5">
        <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: 'var(--ink)', marginBottom: 8 }}>Test Activity</p>
        {tests === null ? (
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>Loading…</p>
        ) : tests.length === 0 ? (
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>No tests taken yet.</p>
        ) : (
          <>
            <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginBottom: 8 }}>{tests.length} test{tests.length !== 1 ? 's' : ''} · {avgScore}% average</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {tests.slice(0, 8).map(t => (
                <div key={t.id} className="p-2.5 rounded-lg text-center" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)' }}>{t.subjectLabel}</p>
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: t.percentage >= 70 ? '#16A34A' : t.percentage >= 50 ? '#D97706' : '#DC2626' }}>{t.percentage}%</p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {history && history.length > 0 && (
        <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)', marginTop: 14 }}>
          {history.length} assessment{history.length !== 1 ? 's' : ''} on record — latest: <span style={{ color: streamColor, fontWeight: 600 }}>{STREAM_LABELS[history[history.length - 1].recommended]}</span> ({history[history.length - 1].confidence}%)
        </p>
      )}
    </div>
  )
}
