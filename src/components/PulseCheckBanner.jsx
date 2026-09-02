// src/components/PulseCheckBanner.jsx — Phase 2 of the "ideas" build.
// Visually modeled on StreakRiskBanner.jsx's card/border/icon treatment,
// but this isn't bad news — a due check-in gets a calmer, violet accent
// (matching PressureCheck's "New" badge) instead of the streak banner's
// warning-orange.
import { useState } from 'react'
import { isPulseDue, isPulseDismissedToday, dismissPulseToday } from '../lib/pulseCheck'
import PulseCheckModal, { PULSE_STREAM_META } from './PulseCheckModal'

export default function PulseCheckBanner({ userProfile }) {
  const [dismissed, setDismissed] = useState(isPulseDismissedToday)
  const [open, setOpen] = useState(false)
  const [outcome, setOutcome] = useState(null) // { impliedInterestArea, drifted } after completing

  if (outcome) {
    const meta = PULSE_STREAM_META[outcome.impliedInterestArea]
    return (
      <div className="card p-4 mb-4 animate-slide-up" style={{ border: '1.5px solid #7C3AED55', background: 'rgba(124,58,237,0.08)' }}>
        <div className="flex items-start gap-3">
          <span style={{ fontSize: 20, flexShrink: 0 }}>{outcome.drifted ? '👀' : '✅'}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13.5, color: 'var(--ink)' }}>
              {outcome.drifted ? 'Your interest may have shifted' : 'Still lines up with your recommendation'}
            </p>
            <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginTop: 2 }}>
              {outcome.drifted
                ? `Right now you're leaning ${meta?.emoji} ${meta?.name} — different from your stored recommendation. Worth another look at Stream Explanation.`
                : "Good sign — no change worth flagging."}
            </p>
          </div>
          <button onClick={() => setOutcome(null)} style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}>✕</button>
        </div>
      </div>
    )
  }

  if (dismissed || !isPulseDue(userProfile)) return null

  return (
    <>
      <div className="card p-4 mb-4 animate-slide-up" style={{ display: 'flex', alignItems: 'center', gap: 12, border: '1.5px solid #7C3AED55', background: 'rgba(124,58,237,0.08)' }}>
        <span style={{ fontSize: 22, flexShrink: 0 }}>🌡️</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13.5, color: 'var(--ink)' }}>Quick check-in — has your interest shifted?</p>
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>3 questions, ~20 seconds. It's been a while since your last one.</p>
        </div>
        <button
          onClick={() => { setDismissed(true); dismissPulseToday() }}
          style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', flexShrink: 0 }}
        >Not now</button>
        <button onClick={() => setOpen(true)} className="btn-primary text-xs flex-shrink-0" style={{ padding: '7px 14px' }}>
          Check in →
        </button>
      </div>

      {open && (
        <PulseCheckModal
          uid={userProfile.uid}
          priorRecommendedStream={userProfile.recommendedStream}
          onClose={() => setOpen(false)}
          onDone={result => { setOpen(false); setOutcome(result) }}
        />
      )}
    </>
  )
}
