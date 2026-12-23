// src/components/InviteBell.jsx — a real notification surface for class
// invites, mounted in the Navbar so it's visible from every page instead of
// waiting for the student to think to open Profile → Family & Classroom.
import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { subscribePendingInvites, respondToInvite } from '../lib/classroom'

export default function InviteBell() {
  const { userProfile, updateUserProfile } = useAuth()
  const [invites, setInvites] = useState([])
  const [open, setOpen] = useState(false)
  const [responding, setResponding] = useState('')
  const rootRef = useRef(null)

  useEffect(() => {
    if (!userProfile?.uid) return
    return subscribePendingInvites(userProfile.uid, setInvites, () => {})
  }, [userProfile?.uid])

  useEffect(() => {
    function onClickOutside(e) { if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  async function respond(invite, accept) {
    setResponding(invite.id)
    try {
      await respondToInvite(invite.id, accept, userProfile.uid)
      if (accept) updateUserProfile({ classId: invite.classId })
    } finally { setResponding('') }
  }

  if (!userProfile || invites.length === 0) return null

  return (
    <div ref={rootRef} className="relative">
      <button onClick={() => setOpen(o => !o)} title="Class invites" style={{
        position: 'relative', width: 34, height: 34, borderRadius: 10,
        background: open ? 'var(--primary-bg)' : 'transparent', border: `1px solid ${open ? 'var(--primary-border)' : 'transparent'}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: 16,
      }}>
        🔔
        <span style={{
          position: 'absolute', top: -2, right: -2, minWidth: 16, height: 16, borderRadius: 999,
          background: '#EF4444', color: 'white', fontFamily: 'Inter', fontSize: 9.5, fontWeight: 700,
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 3px', border: '2px solid var(--surface)',
        }}>{invites.length}</span>
      </button>

      {open && (
        <div className="card py-1.5 animate-fade-in" style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: 300, zIndex: 200, boxShadow: '0 8px 32px rgba(0,0,0,0.15)' }}>
          <p style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 700, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '0.05em', padding: '6px 14px' }}>Class Invites</p>
          {invites.map(inv => (
            <div key={inv.id} style={{ padding: '8px 14px', borderTop: '1px solid var(--border)' }}>
              <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-2)', marginBottom: 8 }}>A teacher invited you to join <strong>{inv.className}</strong></p>
              <div className="flex gap-2">
                <button onClick={() => respond(inv, true)} disabled={responding === inv.id} className="btn-primary text-xs px-3 py-1.5" style={{ flex: 1 }}>Accept</button>
                <button onClick={() => respond(inv, false)} disabled={responding === inv.id} className="btn-ghost text-xs px-3 py-1.5" style={{ flex: 1 }}>Decline</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
