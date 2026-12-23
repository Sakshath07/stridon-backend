// src/components/ChatThread.jsx — generic 1:1 message thread UI, used by
// TeacherMessaging (teacher↔teacher) and ParentDashboard (parent↔teacher).
// See lib/messaging.js for the underlying capped-array-per-thread storage.
import { useState, useEffect, useRef } from 'react'
import { subscribeThread, sendMessage } from '../lib/messaging'

export default function ChatThread({ myUid, myName, otherUid, otherName }) {
  const [messages, setMessages] = useState(null)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const endRef = useRef(null)

  useEffect(() => {
    const unsub = subscribeThread(myUid, otherUid, setMessages, () => setMessages([]))
    return unsub
  }, [myUid, otherUid])

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  async function submit(e) {
    e.preventDefault()
    if (!input.trim() || sending) return
    setSending(true)
    try { await sendMessage(myUid, otherUid, input.trim(), myName) } finally { setSending(false); setInput('') }
  }

  return (
    <div className="card p-0" style={{ display: 'flex', flexDirection: 'column', height: 420 }}>
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)' }}>
        <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)' }}>💬 {otherName}</p>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {messages === null ? (
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>Loading…</p>
        ) : messages.length === 0 ? (
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>No messages yet — say hello.</p>
        ) : messages.map((m, i) => (
          <div key={i} style={{ alignSelf: m.senderId === myUid ? 'flex-end' : 'flex-start', maxWidth: '80%' }}>
            <div style={{
              background: m.senderId === myUid ? 'linear-gradient(135deg,#4F6EF7,#7C3AED)' : 'var(--surface-2)',
              color: m.senderId === myUid ? 'white' : 'var(--ink-2)',
              border: m.senderId === myUid ? 'none' : '1px solid var(--border)',
              borderRadius: m.senderId === myUid ? '12px 12px 4px 12px' : '12px 12px 12px 4px',
              padding: '7px 11px', fontFamily: 'Inter', fontSize: 12.5, lineHeight: 1.5,
            }}>{m.text}</div>
            <p style={{ fontFamily: 'Inter', fontSize: 9.5, color: 'var(--ink-4)', marginTop: 2, textAlign: m.senderId === myUid ? 'right' : 'left' }}>
              {new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={submit} style={{ padding: '10px 14px', borderTop: '1px solid var(--border)', display: 'flex', gap: 6 }}>
        <input value={input} onChange={e => setInput(e.target.value)} placeholder="Type a message…" className="input-field" style={{ margin: 0, flex: 1, fontSize: 12.5 }} />
        <button type="submit" disabled={sending || !input.trim()} className="btn-primary text-xs px-3">Send</button>
      </form>
    </div>
  )
}
