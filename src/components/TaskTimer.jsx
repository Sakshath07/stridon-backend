// src/components/TaskTimer.jsx
// Opens a study resource, then requires minimum time before marking complete.
//
// Phase B: `task.links` is now an array (see lib/resourceLinks.js) instead
// of a single hardcoded `learningUrl` — the student picks which real,
// syllabus-matched resource to open. Falls back to a single-item array from
// `task.learningUrl` for any already-generated task doc from before this
// change (Firestore may still have yesterday's shape cached for a day).
//
// Phase C: focus-lock while "studying" — reuses the exact same three
// browser APIs Tests.jsx already uses for proctoring (Page Visibility,
// `blur`, Fullscreen). The one thing that's different here: opening the
// resource in a new tab is the STUDENT'S OWN intentional action, and it
// predictably triggers a hide/blur/fullscreen-exit on this tab the instant
// they click it — that must never be counted as a violation, or every
// single task would register a false distraction. So the first hide/blur/
// fullscreen-exit after opening a resource is treated as expected and
// ignored; anything after that (bouncing to a different tab, a different
// app, closing and reopening) counts. Same honest ceiling as Tests.jsx's
// proctoring: a browser can't literally lock the screen, so this is a
// signal recorded alongside completion (`distracted: true`), not a hard
// block — visible to the student and, in Progress/Admin, to nobody hiding
// what actually happened.

import { useState, useEffect, useRef } from 'react'
import { TYPE_COLORS } from '../data/dailyTasks'

export default function TaskTimer({ task, onComplete, onClose }) {
  const durationMinutes = parseInt(task.duration) || 15
  const minSeconds      = durationMinutes * 60
  const links = task.links?.length ? task.links : (task.learningUrl ? [{ label: 'Resource', icon: '🔗', color: '#4F6EF7', url: task.learningUrl }] : [])

  const [phase, setPhase]         = useState('intro')   // intro → studying → done
  const [elapsed, setElapsed]     = useState(0)
  const [running, setRunning]     = useState(false)
  const intervalRef = useRef(null)
  const tc = TYPE_COLORS[task.type] || TYPE_COLORS.practice

  // ── Focus-lock state ─────────────────────────────────────────────────
  const usedExpectedTransition = useRef(false) // the one "opening the resource" hide/blur/exit we don't count
  const [violations, setViolations] = useState(0)
  const [warning, setWarning]       = useState(false)

  function noteExpectedOrViolation() {
    if (!usedExpectedTransition.current) {
      usedExpectedTransition.current = true
      return
    }
    setViolations(v => v + 1)
    setWarning(true)
    setTimeout(() => setWarning(false), 3000)
  }

  useEffect(() => {
    if (phase !== 'studying') return
    const onVisibility = () => { if (document.hidden) noteExpectedOrViolation() }
    const onBlur = () => noteExpectedOrViolation()
    const onFsChange = () => { if (!document.fullscreenElement) noteExpectedOrViolation() }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', onBlur)
    document.addEventListener('fullscreenchange', onFsChange)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('fullscreenchange', onFsChange)
    }
  }, [phase])

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setElapsed(e => {
          const next = e + 1
          if (next >= minSeconds) { setRunning(false); setPhase('done') }
          return next
        })
      }, 1000)
    } else {
      clearInterval(intervalRef.current)
    }
    return () => clearInterval(intervalRef.current)
  }, [running, minSeconds])

  useEffect(() => () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) }, [])

  async function openAndStart(url) {
    window.open(url, '_blank', 'noopener,noreferrer')
    try { await document.documentElement.requestFullscreen() } catch { /* not available — degrade gracefully */ }
    setPhase('studying')
    setRunning(true)
  }

  function finish() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    onComplete({ distracted: violations > 0, violations })
  }

  const progress  = Math.min(100, (elapsed / minSeconds) * 100)
  const remaining = Math.max(0, minSeconds - elapsed)
  const remMin    = Math.floor(remaining / 60)
  const remSec    = remaining % 60
  const CIRC      = 2 * Math.PI * 54

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(6px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div className="card p-6 w-full max-w-sm animate-slide-up" style={{ position: 'relative' }}>

        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ink-4)', fontSize: 18, lineHeight: 1 }}>✕</button>

        {warning && (
          <div style={{ position: 'absolute', top: -40, left: 0, right: 0, textAlign: 'center', fontFamily: 'Inter', fontSize: 11.5, fontWeight: 600, color: '#B45309', background: '#B4530912', border: '1px solid #B4530935', borderRadius: 8, padding: '6px 10px' }}>
            ⚠️ Looks like you stepped away — that's been noted.
          </div>
        )}

        {/* Header */}
        <div className="text-center mb-5">
          <div style={{ fontSize: 36, marginBottom: 8 }}>{task.icon}</div>
          <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)', marginBottom: 6 }}>{task.title}</h3>
          <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
            <span style={{ background: tc.bg, color: tc.color, borderRadius: 999, padding: '3px 10px', fontFamily: 'Inter', fontSize: 11, fontWeight: 600, textTransform: 'capitalize' }}>{task.type}</span>
            <span style={{ background: 'var(--surface-2)', color: 'var(--ink-4)', borderRadius: 999, padding: '3px 10px', fontFamily: 'Inter', fontSize: 11 }}>⏱ {task.duration}</span>
            <span style={{ background: 'var(--primary-bg)', color: 'var(--primary)', borderRadius: 999, padding: '3px 10px', fontFamily: 'JetBrains Mono', fontSize: 11, fontWeight: 700 }}>+{task.xp} XP</span>
          </div>
        </div>

        {/* INTRO PHASE */}
        {phase === 'intro' && (
          <>
            <div className="alert-info mb-5">
              <span>📖</span>
              <div>
                <p style={{ fontWeight: 600, fontSize: 13, marginBottom: 3 }}>How this works</p>
                <p style={{ fontSize: 12, color: 'var(--ink-3)', lineHeight: 1.5 }}>
                  Pick a resource below to open it and start the timer — it runs for {task.duration}. Come back to this
                  tab; leaving it repeatedly gets noted alongside your completion, same as the proctored tests.
                </p>
              </div>
            </div>
            <div className="card p-3 mb-4" style={{ background: 'var(--surface-2)' }}>
              <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginBottom: 4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Topic</p>
              <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)' }}>{task.description}</p>
            </div>
            <div className="space-y-2">
              {links.map(l => (
                <button
                  key={l.url} onClick={() => openAndStart(l.url)}
                  className="w-full flex items-center gap-2.5"
                  style={{ padding: '10px 12px', borderRadius: 10, cursor: 'pointer', textAlign: 'left', background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                >
                  <span style={{ fontSize: 16 }}>{l.icon}</span>
                  <span style={{ fontFamily: 'Inter', fontSize: 13, fontWeight: 600, color: l.color || 'var(--ink)' }}>{l.label}</span>
                </button>
              ))}
              {links.length === 0 && <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>No resource link available for this task.</p>}
            </div>
          </>
        )}

        {/* STUDYING PHASE */}
        {phase === 'studying' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
              <div style={{ position: 'relative', width: 120, height: 120 }}>
                <svg width="120" height="120" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r="54" fill="none" stroke="var(--border)" strokeWidth="8" />
                  <circle cx="60" cy="60" r="54" fill="none" stroke={tc.color} strokeWidth="8"
                          strokeDasharray={`${progress * CIRC / 100} ${CIRC}`} strokeLinecap="round"
                          strokeDashoffset={CIRC * 0.25} transform="rotate(-90 60 60)"
                          style={{ transition: 'stroke-dasharray 0.5s ease' }} />
                </svg>
                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 22, color: tc.color, lineHeight: 1 }}>
                    {remMin}:{remSec.toString().padStart(2,'0')}
                  </span>
                  <span style={{ fontFamily: 'Inter', fontSize: 10, color: 'var(--ink-4)' }}>remaining</span>
                </div>
              </div>
            </div>

            <p style={{ fontFamily: 'Inter', fontSize: 12, color: running ? '#16A34A' : 'var(--ink-4)', textAlign: 'center', marginBottom: 8, fontWeight: 600 }}>
              {running ? '🟢 Timer running — study in the other tab!' : '⏸ Paused'}
            </p>
            {violations > 0 && (
              <p style={{ fontFamily: 'Inter', fontSize: 11, color: '#B45309', textAlign: 'center', marginBottom: 8 }}>
                {violations} distraction{violations > 1 ? 's' : ''} noted so far
              </p>
            )}

            <div className="flex gap-2">
              {running
                ? <button onClick={() => setRunning(false)} className="btn-ghost flex-1 py-2.5 text-sm">⏸ Pause</button>
                : <button onClick={() => setRunning(true)} className="btn-primary flex-1 py-2.5 text-sm">▶ Resume</button>
              }
              {links[0] && (
                <button onClick={() => window.open(links[0].url, '_blank', 'noopener,noreferrer')}
                        className="btn-ghost py-2.5 px-3 text-sm">🔗 Reopen</button>
              )}
            </div>

            <button disabled className="btn-primary w-full py-2.5 text-sm mt-2 disabled:opacity-30">
              🔒 Complete unlocks in {remMin}m {remSec}s
            </button>
          </>
        )}

        {/* DONE PHASE */}
        {phase === 'done' && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <div style={{ fontSize: 52, marginBottom: 8 }}>🎉</div>
              <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 18, color: '#16A34A', marginBottom: 4 }}>Time's up!</p>
              <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)' }}>
                You've spent {task.duration} on this task. Did you complete the work?
              </p>
              {violations > 0 && (
                <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: '#B45309', marginTop: 6 }}>
                  {violations} distraction{violations > 1 ? 's' : ''} noted — this'll show up alongside your completion, not block it.
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button onClick={onClose} className="btn-ghost flex-1 py-2.5 text-sm">Not yet</button>
              <button onClick={finish} className="btn-primary flex-1 py-2.5 text-sm" style={{ background: '#16A34A' }}>
                ✓ Mark Complete (+{task.xp} XP)
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
