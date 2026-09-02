// src/components/PulseCheckModal.jsx — Phase 2 of the "ideas" build.
// The 3 interest questions from the real questionnaire (Q17–19), re-asked.
// ~20 seconds, 3 taps, no page navigation — opened from PulseCheckBanner.jsx.
import { useState } from 'react'
import { PULSE_QUESTIONS, recordPulse } from '../lib/pulseCheck'

export const PULSE_STREAM_META = {
  stem:       { name: 'Science', emoji: '⚗️', color: '#4F6EF7' },
  arts:       { name: 'Arts',    emoji: '🎨', color: '#EC4899' },
  commerce:   { name: 'Commerce', emoji: '📈', color: '#F97316' },
  humanities: { name: 'Humanities', emoji: '📚', color: '#16A34A' },
}

export default function PulseCheckModal({ uid, priorRecommendedStream, onClose, onDone }) {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const q = PULSE_QUESTIONS[step]
  const isLast = step === PULSE_QUESTIONS.length - 1

  async function choose(value) {
    const next = { ...answers, [q.id]: value }
    setAnswers(next)
    if (!isLast) {
      setStep(s => s + 1)
      return
    }
    setSaving(true)
    setError(null)
    try {
      const result = await recordPulse(uid, next, priorRecommendedStream)
      onDone(result)
    } catch (err) {
      setError(err.message || 'Could not save this check-in.')
      setSaving(false)
    }
  }

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={e => e.stopPropagation()} className="card p-6" style={{ maxWidth: 440, width: '100%' }}>
        <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 16, color: 'var(--ink)' }}>🌡️ Quick Check-in</p>
          <button onClick={onClose} style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', background: 'none', border: 'none', cursor: 'pointer' }}>✕</button>
        </div>
        <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)', marginBottom: 18 }}>
          Question {step + 1} of {PULSE_QUESTIONS.length}
        </p>

        {saving ? (
          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', textAlign: 'center', padding: '20px 0' }}>Saving…</p>
        ) : (
          <>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14.5, color: 'var(--ink)', marginBottom: 14, lineHeight: 1.5 }}>{q.question}</p>
            <div className="flex flex-col gap-2">
              {q.options.map(opt => (
                <button
                  key={opt.label}
                  onClick={() => choose(opt.value)}
                  style={{
                    textAlign: 'left', padding: '10px 12px', borderRadius: 10, cursor: 'pointer',
                    fontFamily: 'Inter', fontSize: 12.5, background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink-2)',
                  }}
                >
                  <strong style={{ color: 'var(--primary)', marginRight: 6 }}>{opt.label}</strong>{opt.text}
                </button>
              ))}
            </div>
          </>
        )}

        {error && <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#EF4444', marginTop: 12 }}>{error}</p>}
      </div>
    </div>
  )
}
