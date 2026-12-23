// src/components/TeacherMessaging.jsx — "communicate with all the
// teachers": a directory of colleagues at the same school, each opening a
// ChatThread. Deliberately scoped to same-school colleagues rather than
// every teacher on STRIDON — the people a teacher would actually coordinate
// with about a shared student.
import { useState, useEffect } from 'react'
import { getTeachersAtSchool } from '../lib/classroom'
import ChatThread from './ChatThread'

export default function TeacherMessaging({ myUid, myName, mySchool }) {
  const [colleagues, setColleagues] = useState(null)
  const [active, setActive] = useState(null)

  useEffect(() => {
    if (!mySchool) { setColleagues([]); return }
    getTeachersAtSchool(mySchool, myUid).then(setColleagues)
  }, [mySchool, myUid])

  if (!mySchool) return <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>No school set on your account.</p>
  if (colleagues === null) return <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>Loading…</p>

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="card p-3" style={{ maxHeight: 420, overflowY: 'auto' }}>
        <p style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 600, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '0.05em', padding: '4px 8px 8px' }}>Colleagues at {mySchool}</p>
        {colleagues.length === 0 ? (
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', padding: '0 8px' }}>No other teachers registered from your school yet.</p>
        ) : colleagues.map(c => (
          <button key={c.uid} onClick={() => setActive(c)} style={{
            display: 'block', width: '100%', textAlign: 'left', fontFamily: 'Inter', fontSize: 12.5,
            color: active?.uid === c.uid ? 'var(--primary)' : 'var(--ink-2)',
            background: active?.uid === c.uid ? 'var(--primary-bg)' : 'transparent',
            border: 'none', borderRadius: 8, padding: '8px', cursor: 'pointer', marginBottom: 2,
          }}>{c.name}</button>
        ))}
      </div>
      <div className="sm:col-span-2">
        {active ? (
          <ChatThread myUid={myUid} myName={myName} otherUid={active.uid} otherName={active.name} />
        ) : (
          <div className="card p-6 text-center" style={{ height: 420, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>Pick a colleague to start messaging.</p>
          </div>
        )}
      </div>
    </div>
  )
}
