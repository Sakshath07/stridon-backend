// src/components/GlobalAssistant.jsx — STRIDON's persistent floating
// assistant: (1) a searchable launcher so every feature is one click away
// from anywhere in the app (the discoverability problem), and (2) a "Hey
// Stridon" wake-word voice assistant that can navigate the app or answer a
// quick question, replying in whichever language the student is actually
// speaking/typing (see data/languages.js).
//
// Browser reality check, stated honestly rather than overpromised: this is
// NOT a true background wake-word service like a phone assistant — the Web
// Speech API only listens while this tab is open and has been granted mic
// permission, and some browsers (notably Safari) don't support continuous
// recognition well. It restarts itself automatically when the browser's
// recognizer times out, which is the best a web app can do without a native
// app or a paid third-party wake-word SDK.
import { useState, useRef, useEffect, useCallback } from 'react'
import { useLocation, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { callAI } from '../lib/ai'
import { FEATURES, findFeatureByQuery } from '../data/featureRegistry'
import { LANGUAGES } from '../data/languages'

// Assistant only makes sense inside the student app — not on auth screens or
// the separate admin/teacher/parent portals (each of those is a different
// role's own space, not this student-facing launcher).
const EXCLUDED_PREFIXES = ['/login', '/signup', '/admin', '/teacher', '/parent', '/shared']

const WAKE_RE = /\bhey,?\s*strid[oae]n[,]?\s*(.*)/i

export default function GlobalAssistant() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, userProfile } = useAuth()

  const [open, setOpen] = useState(false)
  const [wakeActive, setWakeActive] = useState(false)
  const [statusText, setStatusText] = useState('')
  const [log, setLog] = useState([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [langCode, setLangCode] = useState(() => { try { return localStorage.getItem('stridonMentorLang') || 'en' } catch { return 'en' } })

  const recognitionRef = useRef(null)
  const wakeActiveRef = useRef(false)
  const logEndRef = useRef(null)

  const language = LANGUAGES.find(l => l.code === langCode) || LANGUAGES[0]

  useEffect(() => { wakeActiveRef.current = wakeActive }, [wakeActive])
  useEffect(() => { try { localStorage.setItem('stridonMentorLang', langCode) } catch { /* ignore */ } }, [langCode])
  useEffect(() => { logEndRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [log, busy])
  useEffect(() => () => { try { recognitionRef.current?.stop() } catch { /* ignore */ } }, [])

  const speak = useCallback((text) => {
    if (!window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text.replace(/<[^>]*>/g, '').slice(0, 400))
    u.lang = language.speech; u.rate = 0.95
    const voices = window.speechSynthesis.getVoices()
    const match = voices.find(v => v.lang === language.speech) || voices.find(v => v.lang?.startsWith(language.code))
    if (match) u.voice = match
    window.speechSynthesis.speak(u)
  }, [language])

  const handleCommand = useCallback(async (text, { spoken = false } = {}) => {
    const trimmed = text?.trim()
    if (!trimmed) return
    setOpen(true)
    setLog(l => [...l, { role: 'user', text: trimmed }])

    const feature = findFeatureByQuery(trimmed)
    if (feature) {
      const reply = `Opening ${feature.label}.`
      setLog(l => [...l, { role: 'assistant', text: reply }])
      if (spoken) speak(reply)
      navigate(feature.path)
      return
    }

    setBusy(true)
    try {
      const name = userProfile?.name?.split(' ')[0] || 'there'
      const prompt = `You are STRIDON's voice assistant, speaking briefly with ${name}. Answer in 1-3 short, conversational sentences — like a quick spoken reply, not an essay. Detect the language of their message and reply in that same language and script; if ambiguous, default to ${language.promptName}. If you can't help directly, say so briefly and suggest they open the full AI Mentor for a deeper conversation.\n\nMessage: ${trimmed}\n\nReply:`
      const { text: reply } = await callAI(prompt, null, 300, true)
      setLog(l => [...l, { role: 'assistant', text: reply }])
      if (spoken) speak(reply)
    } catch {
      const reply = 'Sorry, I couldn\'t reach the AI right now — try the full AI Mentor page.'
      setLog(l => [...l, { role: 'assistant', text: reply }])
    } finally { setBusy(false) }
  }, [navigate, userProfile, language, speak])

  // ── "Hey Stridon" continuous wake-word listening ─────────────────────
  const startWakeListening = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) { setStatusText('Voice isn\'t supported in this browser — try Chrome or Edge.'); setWakeActive(false); return }

    const r = new SR()
    r.lang = language.speech
    r.continuous = true
    r.interimResults = true

    r.onresult = (e) => {
      let transcript = ''
      for (let i = e.resultIndex; i < e.results.length; i++) transcript += e.results[i][0].transcript
      const m = WAKE_RE.exec(transcript)
      if (m) {
        const command = m[1]?.trim()
        if (command) {
          handleCommand(command, { spoken: true })
          try { r.stop() } catch { /* ignore */ } // fresh session avoids re-matching the same transcript
        } else {
          setStatusText('I\'m listening…')
        }
      }
    }
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setStatusText('Microphone permission denied.')
        setWakeActive(false)
      }
      // other errors (no-speech, network blips) are recovered by onend's restart
    }
    r.onend = () => {
      if (wakeActiveRef.current) {
        try { r.start() } catch { /* ignore — will retry on next tick via toggle */ }
      }
    }

    recognitionRef.current = r
    try {
      r.start()
      setStatusText(`Listening for "Hey Stridon" in ${language.label}…`)
    } catch { /* ignore */ }
  }, [language, handleCommand])

  function toggleWake() {
    if (wakeActive) {
      setWakeActive(false)
      try { recognitionRef.current?.stop() } catch { /* ignore */ }
      setStatusText('')
    } else {
      setWakeActive(true)
      startWakeListening()
    }
  }

  function submitText(e) {
    e?.preventDefault()
    if (!input.trim() || busy) return
    handleCommand(input.trim())
    setInput('')
  }

  if (!user) return null
  if (EXCLUDED_PREFIXES.some(p => location.pathname.startsWith(p))) return null

  const filteredFeatures = search.trim()
    ? FEATURES.filter(f => f.label.toLowerCase().includes(search.toLowerCase()) || f.desc.toLowerCase().includes(search.toLowerCase()) || f.keywords.some(k => k.includes(search.toLowerCase())))
    : FEATURES

  return (
    <>
      <style>{`
        @keyframes stridonPulse { 0%,100%{ transform:scale(1); opacity:1 } 50%{ transform:scale(1.25); opacity:.6 } }
      `}</style>

      <button onClick={() => setOpen(o => !o)} title="STRIDON Assistant" style={{
        position: 'fixed', bottom: 20, right: 20, zIndex: 150,
        width: 56, height: 56, borderRadius: '50%',
        background: 'linear-gradient(135deg,#4F6EF7,#7C3AED)', border: 'none',
        boxShadow: '0 8px 24px rgba(79,110,247,0.4)', cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24,
      }}>
        <span>{open ? '✕' : wakeActive ? '🎙️' : '✨'}</span>
        {wakeActive && !open && (
          <span style={{ position: 'absolute', top: 2, right: 2, width: 12, height: 12, borderRadius: '50%', background: '#EF4444', border: '2px solid white', animation: 'stridonPulse 1.4s ease-in-out infinite' }} />
        )}
      </button>

      {open && (
        <div style={{
          position: 'fixed', bottom: 86, right: 20, zIndex: 150,
          width: 368, maxWidth: 'calc(100vw - 32px)', maxHeight: '72vh',
          background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 20,
          boxShadow: '0 20px 56px rgba(0,0,0,0.28)', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}>
          {/* Header */}
          <div style={{ padding: '13px 16px', borderBottom: '1px solid var(--border)' }}>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>✨ STRIDON Assistant</p>
            <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', marginTop: 1 }}>{statusText || 'Say "Hey Stridon" or search below'}</p>
          </div>

          {/* Wake toggle + language */}
          <div style={{ padding: '8px 16px', display: 'flex', gap: 6, flexWrap: 'wrap', borderBottom: '1px solid var(--border)' }}>
            <button onClick={toggleWake} style={{
              fontFamily: 'Inter', fontSize: 11.5, fontWeight: 600,
              color: wakeActive ? '#DC2626' : 'var(--primary)',
              background: wakeActive ? '#FEF2F2' : 'var(--primary-bg)',
              border: `1px solid ${wakeActive ? '#FCA5A5' : 'var(--primary-border)'}`,
              borderRadius: 999, padding: '4px 11px', cursor: 'pointer',
            }}>{wakeActive ? '⏹ Stop listening' : '🎙️ Hey Stridon'}</button>
            <select value={langCode} onChange={e => setLangCode(e.target.value)} style={{
              fontFamily: 'Inter', fontSize: 11, border: '1px solid var(--border)', borderRadius: 999,
              padding: '4px 8px', background: 'var(--surface-2)', color: 'var(--ink-2)',
            }}>
              {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </div>

          {/* Search / launcher */}
          <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--border)' }}>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search any feature…" className="input-field" style={{ margin: 0, fontSize: 12.5 }} />
            <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, maxHeight: log.length ? 0 : 220, overflow: 'hidden', transition: 'max-height .2s ease' }}>
              {log.length === 0 && filteredFeatures.map(f => (
                <button key={f.id} onClick={() => { navigate(f.path); setOpen(false); setSearch('') }} style={{
                  textAlign: 'left', fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-2)',
                  background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8,
                  padding: '7px 9px', cursor: 'pointer',
                }}>{f.icon} {f.label}</button>
              ))}
            </div>
          </div>

          {/* Conversation log */}
          {log.length > 0 && (
            <div style={{ flex: 1, overflowY: 'auto', padding: '10px 16px', display: 'flex', flexDirection: 'column', gap: 8, minHeight: 100 }}>
              {log.map((m, i) => (
                <div key={i} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                  <div style={{
                    background: m.role === 'user' ? 'linear-gradient(135deg,#4F6EF7,#7C3AED)' : 'var(--surface-2)',
                    color: m.role === 'user' ? 'white' : 'var(--ink-2)',
                    border: m.role === 'user' ? 'none' : '1px solid var(--border)',
                    borderRadius: m.role === 'user' ? '12px 12px 4px 12px' : '12px 12px 12px 4px',
                    padding: '8px 12px', fontFamily: 'Inter', fontSize: 12.5, lineHeight: 1.5,
                  }}>{m.text}</div>
                </div>
              ))}
              {busy && <div style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)' }}>Thinking…</div>}
              <div ref={logEndRef} />
            </div>
          )}

          {/* Text input */}
          <form onSubmit={submitText} style={{ padding: '10px 16px', borderTop: '1px solid var(--border)', display: 'flex', gap: 6 }}>
            <input value={input} onChange={e => setInput(e.target.value)} placeholder="Ask or type a command…" className="input-field" style={{ margin: 0, flex: 1, fontSize: 12.5 }} />
            <button type="submit" disabled={busy || !input.trim()} className="btn-primary text-xs px-3">→</button>
          </form>
          <div style={{ padding: '0 16px 10px' }}>
            <Link to="/guidance" onClick={() => setOpen(false)} style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--primary)', textDecoration: 'none' }}>Open full AI Mentor for deeper conversations →</Link>
          </div>
        </div>
      )}
    </>
  )
}
