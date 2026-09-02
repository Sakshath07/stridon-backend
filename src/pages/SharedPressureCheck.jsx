// src/pages/SharedPressureCheck.jsx — Phase 5 of the "ideas" build.
// Public, unauthenticated view of one Pressure Check result — reached via a
// link a student generated and shared themselves (see PressureCheck.jsx's
// ShareLinkPanel and lib/shareLinks.js). Deliberately NOT wrapped in
// ProtectedRoute: this is meant for a parent/counsellor with no STRIDON
// account at all, the same way /admin/login isn't gated behind student
// auth. Renders only the minimal snapshot the link's creator chose to
// share — no login, no profile, no test history.

import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import Logo from '../components/Logo'
import { getShareLink } from '../lib/shareLinks'

const STREAM_META = {
  stem:       { name: 'Science (PCM/PCB)', color: '#4F6EF7', emoji: '⚗️' },
  arts:       { name: 'Arts',              color: '#EC4899', emoji: '🎨' },
  commerce:   { name: 'Commerce',          color: '#F97316', emoji: '📈' },
  humanities: { name: 'Humanities',        color: '#16A34A', emoji: '📚' },
}

const INFLUENCE_LABEL = {
  none:  'This was their own call.',
  some:  'They said some family/friend opinion was in the mix.',
  'a-lot': 'They said they felt pushed toward a particular choice.',
}

export default function SharedPressureCheck() {
  const { token } = useParams()
  const [state, setState] = useState('loading') // loading | ok | unavailable
  const [snapshot, setSnapshot] = useState(null)

  useEffect(() => {
    let cancelled = false
    getShareLink(token).then(r => {
      if (cancelled) return
      if (r.status === 'ok') { setSnapshot(r.snapshot); setState('ok') }
      else setState('unavailable')
    })
    return () => { cancelled = true }
  }, [token])

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg)' }}>
      <div className="card p-7" style={{ maxWidth: 460, width: '100%' }}>
        <div className="flex items-center gap-2" style={{ marginBottom: 18 }}>
          <Logo size={26} />
          <span style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 15, color: 'var(--ink)' }}>STRIDON</span>
          <span style={{
            fontFamily: 'Inter', fontSize: 9.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.05em',
            color: '#7C3AED', background: '#7C3AED14', border: '1px solid #7C3AED35', borderRadius: 6, padding: '2px 7px',
          }}>Shared result</span>
        </div>

        {state === 'loading' && (
          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', textAlign: 'center', padding: '30px 0' }}>Loading…</p>
        )}

        {state === 'unavailable' && (
          <>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>This link isn't available</p>
            <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', marginTop: 8, lineHeight: 1.6 }}>
              It may have expired (links last 30 days), been revoked by the student who shared it, or the link itself
              is incorrect.
            </p>
          </>
        )}

        {state === 'ok' && snapshot && (
          <>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 17, color: 'var(--ink)' }}>{snapshot.firstName}'s Pressure Check</p>
            <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', marginTop: 6, marginBottom: 4, lineHeight: 1.6 }}>
              STRIDON checks whether a stream recommendation reflects a student's own genuine interest, or carries
              family/peer influence without them noticing. {snapshot.firstName} chose to share this result with you.
            </p>
            {INFLUENCE_LABEL[snapshot.influence] && (
              <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', marginBottom: 16 }}>{INFLUENCE_LABEL[snapshot.influence]}</p>
            )}

            <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)', marginTop: 12 }}>
              <div className="grid grid-cols-2">
                <div className="p-3" style={{ background: 'var(--surface-2)', borderRight: '1px solid var(--border)' }}>
                  <p style={{ fontFamily: 'Inter', fontSize: 9.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>Questionnaire result</p>
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 15, color: STREAM_META[snapshot.actualStream]?.color }}>
                    {STREAM_META[snapshot.actualStream]?.emoji} {STREAM_META[snapshot.actualStream]?.name || snapshot.actualStream}
                  </p>
                  <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', marginTop: 2 }}>{snapshot.actualConfidence}% confidence</p>
                </div>
                <div className="p-3">
                  <p style={{ fontFamily: 'Inter', fontSize: 9.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>Pressure-removed result</p>
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 15, color: STREAM_META[snapshot.adjustedStream]?.color }}>
                    {STREAM_META[snapshot.adjustedStream]?.emoji} {STREAM_META[snapshot.adjustedStream]?.name || snapshot.adjustedStream}
                  </p>
                  <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', marginTop: 2 }}>{snapshot.adjustedConfidence}% confidence</p>
                </div>
              </div>
              <div className="p-3" style={{ background: snapshot.diverges ? '#B4530912' : '#16A34A12', borderTop: '1px solid var(--border)' }}>
                {snapshot.diverges ? (
                  <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#B45309', lineHeight: 1.6 }}>
                    <strong>There's a gap.</strong> Their questionnaire points to one stream, but what they'd genuinely
                    pick points elsewhere. This doesn't mean either answer is "wrong" — it's worth an open conversation,
                    using this gap as a starting point rather than a verdict.
                  </p>
                ) : (
                  <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#16A34A', lineHeight: 1.6 }}>
                    <strong>Good sign.</strong> Even with outside opinion factored out, they land on the same stream —
                    a real signal this recommendation reflects what they actually want.
                  </p>
                )}
              </div>
            </div>
          </>
        )}

        <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginTop: 20, textAlign: 'center' }}>
          <Link to="/login" style={{ color: 'var(--ink-3)' }}>What is STRIDON? →</Link>
        </p>
      </div>
    </div>
  )
}
