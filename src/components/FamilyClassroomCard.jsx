// src/components/FamilyClassroomCard.jsx — student-side controls for the
// Teacher/Parent Dashboards: generate/share a family code, see who has
// access and revoke it, and join a class with a teacher's code.
import { useState, useEffect, useCallback } from 'react'
import {
  getOrCreateFamilyCode, getLinkedParents, unlinkParentFromStudent,
  joinClass, leaveClass, getClassInfo,
} from '../lib/roleAuth'
import { getPendingInvitesForStudent, respondToInvite, getClassTasks, markTaskComplete, isTaskCompletedByMe } from '../lib/classroom'

export default function FamilyClassroomCard({ userProfile, onProfileChange }) {
  const [familyCode, setFamilyCode] = useState(userProfile?.familyCode || null)
  const [copied, setCopied] = useState(false)
  const [linkedParents, setLinkedParents] = useState([])
  const [classInfo, setClassInfo] = useState(null)
  const [joinCode, setJoinCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState('')
  const [invites, setInvites] = useState([])
  const [responding, setResponding] = useState('')

  const loadInvites = useCallback(() => {
    if (userProfile?.uid) getPendingInvitesForStudent(userProfile.uid).then(setInvites)
  }, [userProfile?.uid])

  useEffect(() => {
    if (userProfile?.uid) getLinkedParents(userProfile.uid).then(setLinkedParents)
    loadInvites()
  }, [userProfile?.uid]) // eslint-disable-line

  useEffect(() => {
    if (userProfile?.classId) getClassInfo(userProfile.classId).then(setClassInfo)
    else setClassInfo(null)
  }, [userProfile?.classId])

  async function respond(invite, accept) {
    setResponding(invite.id)
    try {
      await respondToInvite(invite.id, accept, userProfile.uid)
      setInvites(list => list.filter(i => i.id !== invite.id))
      if (accept) {
        onProfileChange?.({ classId: invite.classId })
        const info = await getClassInfo(invite.classId)
        setClassInfo(info)
      }
    } finally { setResponding('') }
  }

  async function ensureCode() {
    if (familyCode) return
    const code = await getOrCreateFamilyCode(userProfile.uid)
    setFamilyCode(code)
  }

  function copyCode() {
    if (!familyCode) return
    navigator.clipboard?.writeText(familyCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  async function handleRevoke(parentId) {
    await unlinkParentFromStudent(parentId, userProfile.uid)
    setLinkedParents(p => p.filter(l => l.parentId !== parentId))
  }

  async function handleJoinClass(e) {
    e.preventDefault()
    if (!joinCode.trim()) return
    setJoining(true); setJoinError('')
    try {
      await joinClass(userProfile.uid, joinCode.trim())
      const info = await getClassInfo(joinCode.trim().toUpperCase())
      setClassInfo(info)
      setJoinCode('')
      onProfileChange?.({ classId: joinCode.trim().toUpperCase() })
    } catch (err) { setJoinError(err.message) }
    finally { setJoining(false) }
  }

  async function handleLeaveClass() {
    await leaveClass(userProfile.uid)
    setClassInfo(null)
    onProfileChange?.({ classId: null })
  }

  return (
    <div className="card depth-card p-6 mb-6">
      <p style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 600, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 14 }}>
        Family & Classroom
      </p>

      {/* Family code */}
      <div className="mb-5">
        <p style={{ fontFamily: 'Inter', fontSize: 13, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>Share with a Parent</p>
        <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', marginBottom: 10, lineHeight: 1.5 }}>
          Give this code to a parent so they can see your progress on the Parent Dashboard. You can revoke access anytime.
        </p>
        {!familyCode ? (
          <button onClick={ensureCode} className="btn-primary text-sm px-4 py-2">Generate Family Code</button>
        ) : (
          <button onClick={copyCode} style={{
            fontFamily: 'JetBrains Mono', fontSize: 16, fontWeight: 700, color: 'var(--primary)',
            background: 'var(--primary-bg)', border: '1px solid var(--primary-border)', borderRadius: 10,
            padding: '8px 16px', cursor: 'pointer', letterSpacing: '0.1em',
          }}>{copied ? '✓ Copied' : familyCode}</button>
        )}

        {linkedParents.length > 0 && (
          <div className="mt-3 space-y-1.5">
            {linkedParents.map(l => (
              <div key={l.linkId} className="flex items-center justify-between p-2 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>A parent has access</span>
                <button onClick={() => handleRevoke(l.parentId)} style={{ fontFamily: 'Inter', fontSize: 11.5, color: '#DC2626', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>Revoke</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Classroom */}
      <div>
        <p style={{ fontFamily: 'Inter', fontSize: 13, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>Classroom</p>

        {invites.length > 0 && (
          <div className="space-y-2 mb-3">
            {invites.map(inv => (
              <div key={inv.id} className="flex items-center justify-between p-3 rounded-lg flex-wrap gap-2" style={{ background: '#EEF2FF', border: '1px solid #C7D2FE' }}>
                <span style={{ fontFamily: 'Inter', fontSize: 12.5, color: '#3730A3' }}>A teacher invited you to join <strong>{inv.className}</strong></span>
                <div className="flex gap-2">
                  <button onClick={() => respond(inv, true)} disabled={responding === inv.id} className="btn-primary text-xs px-3 py-1.5">Accept</button>
                  <button onClick={() => respond(inv, false)} disabled={responding === inv.id} className="btn-ghost text-xs px-3 py-1.5">Decline</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {classInfo ? (
          <>
            <div className="flex items-center justify-between p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <span style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)' }}>Joined <strong>{classInfo.name}</strong></span>
              <button onClick={handleLeaveClass} style={{ fontFamily: 'Inter', fontSize: 11.5, color: '#DC2626', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>Leave</button>
            </div>
            <ClassTasks classId={userProfile.classId} uid={userProfile.uid} />
          </>
        ) : (
          <form onSubmit={handleJoinClass} className="flex gap-2 flex-wrap">
            <input value={joinCode} onChange={e => setJoinCode(e.target.value)} placeholder="Enter your teacher's class code" className="input-field" style={{ margin: 0, maxWidth: 260 }} />
            <button type="submit" disabled={joining || !joinCode.trim()} className="btn-ghost text-sm px-4">{joining ? 'Joining…' : 'Join'}</button>
          </form>
        )}
        {joinError && <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#DC2626', marginTop: 6 }}>{joinError}</p>}
      </div>
    </div>
  )
}

function ClassTasks({ classId, uid }) {
  const [tasks, setTasks] = useState(null)
  const [done, setDone] = useState({})
  const [marking, setMarking] = useState('')

  useEffect(() => {
    getClassTasks(classId).then(async list => {
      setTasks(list)
      const doneMap = {}
      await Promise.all(list.map(async t => { doneMap[t.id] = await isTaskCompletedByMe(t.id, uid) }))
      setDone(doneMap)
    })
  }, [classId, uid])

  async function complete(taskId) {
    setMarking(taskId)
    try {
      await markTaskComplete(taskId, uid)
      setDone(d => ({ ...d, [taskId]: true }))
    } finally { setMarking('') }
  }

  if (tasks === null || tasks.length === 0) return null

  return (
    <div className="mt-3 space-y-2">
      <p style={{ fontFamily: 'Inter', fontSize: 12, fontWeight: 600, color: 'var(--ink-3)' }}>Tasks from your teacher</p>
      {tasks.map(t => (
        <div key={t.id} className="p-3 rounded-lg flex items-start justify-between gap-3" style={{ background: done[t.id] ? '#F0FDF4' : 'var(--surface-2)', border: `1px solid ${done[t.id] ? '#BBF7D0' : 'var(--border)'}` }}>
          <div>
            <p style={{ fontFamily: 'Inter', fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>{t.title}</p>
            {t.description && <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginTop: 2 }}>{t.description}</p>}
            {t.dueDate && <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginTop: 2 }}>Due {new Date(t.dueDate).toLocaleDateString()}</p>}
          </div>
          {done[t.id] ? (
            <span style={{ fontFamily: 'Inter', fontSize: 11.5, color: '#16A34A', fontWeight: 600, flexShrink: 0 }}>✓ Done</span>
          ) : (
            <button onClick={() => complete(t.id)} disabled={marking === t.id} className="btn-ghost text-xs px-3 py-1.5" style={{ flexShrink: 0 }}>{marking === t.id ? '…' : 'Mark done'}</button>
          )}
        </div>
      ))}
    </div>
  )
}
