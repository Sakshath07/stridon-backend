// src/components/WhatIfSimulator.jsx — Phase 1 of the "ideas" build.
// Every other place in the app that shows a prediction is a snapshot: "here's
// what the model said, once." This is the first place that lets a student
// touch the actual model and see it move — "if my Math interest were a 5
// instead of a 3, does the recommendation change?" — using the real trained
// Random Forest via the same /predict endpoint the questionnaire itself
// calls, not a client-side approximation.
//
// Only the 11 continuous 1–5 features are adjustable (interest_* and the
// soft-skill *_score fields) — personality/learning_style/extracurriculars
// stay fixed at the student's actual values. Those are identity traits, not
// performance levers; "what if I were more of a leader" doesn't mean
// anything the way "what if my Math score were higher" does.
//
// Scoped to fromBackend results only (see lib/streamResult.js's "one engine"
// rule) — the local predictor has no SHAP model behind it to perturb
// meaningfully, and comparing a backend baseline against local-predictor
// deltas is exactly the bug the Pressure Check fix corrected earlier.

import { useState, useRef, useCallback } from 'react'
import { getStreamRecommendation } from '../lib/stridon'

const SLIDER_GROUPS = [
  {
    label: 'Interest scores',
    keys: [
      ['interest_mathematics',        'Mathematics'],
      ['interest_science',            'Science'],
      ['interest_technology',         'Technology'],
      ['interest_arts_culture',       'Arts & Culture'],
      ['interest_business_economics', 'Business & Economics'],
      ['interest_social_humanities',  'Social Sciences / Humanities'],
    ],
  },
  {
    label: 'Soft-skill scores',
    keys: [
      ['analytical_score',      'Analytical thinking'],
      ['creativity_score',      'Creativity'],
      ['leadership_score',      'Leadership'],
      ['communication_score',   'Communication'],
      ['problem_solving_score', 'Problem-solving'],
    ],
  },
]

const STREAM_LABEL = { Science: '⚗️ Science', Commerce: '📈 Commerce', Arts: '🎨 Arts' }
const DEBOUNCE_MS = 400

export default function WhatIfSimulator({ baselineFeatures, studentName, studentId, actualStream, actualConfidence }) {
  const [values, setValues] = useState(() => ({ ...baselineFeatures }))
  const [result, setResult] = useState(null)   // { recommended_stream, confidence } from the last successful call
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const timerRef = useRef(null)
  const abortRef = useRef(null)

  const changed = SLIDER_GROUPS.flatMap(g => g.keys).some(([k]) => values[k] !== baselineFeatures[k])

  const runPrediction = useCallback((nextValues) => {
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(async () => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setBusy(true)
      setError(null)
      try {
        const payload = { ...baselineFeatures, ...nextValues, student_name: studentName || '', student_id: studentId || '' }
        const r = await getStreamRecommendation(payload)
        if (!controller.signal.aborted) setResult(r)
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message || 'Prediction failed')
      } finally {
        if (!controller.signal.aborted) setBusy(false)
      }
    }, DEBOUNCE_MS)
  }, [baselineFeatures, studentName, studentId])

  function handleSlide(key, raw) {
    const next = { ...values, [key]: Number(raw) }
    setValues(next)
    runPrediction(next)
  }

  function handleReset() {
    clearTimeout(timerRef.current)
    abortRef.current?.abort()
    setValues({ ...baselineFeatures })
    setResult(null)
    setError(null)
    setBusy(false)
  }

  const shownStream = result?.recommended_stream || actualStream
  const shownConfidence = result ? Math.round((result.confidence || 0) * 100) : actualConfidence
  const streamFlipped = changed && result && result.recommended_stream !== actualStream

  return (
    <div className="card p-6">
      <div className="flex items-start justify-between gap-3 mb-1">
        <div>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>🎛️ What-If Simulator</p>
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginTop: 4, lineHeight: 1.5 }}>
            Move a slider to see how the trained model's recommendation actually responds — not a guess, the real model, re-run live.
          </p>
        </div>
        {changed && (
          <button onClick={handleReset} style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-3)', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 11px', cursor: 'pointer', flexShrink: 0 }}>
            Reset
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6" style={{ margin: '16px 0' }}>
        {SLIDER_GROUPS.map(group => (
          <div key={group.label}>
            <p style={{ fontFamily: 'Inter', fontSize: 10.5, fontWeight: 700, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 10 }}>{group.label}</p>
            {group.keys.map(([key, label]) => (
              <div key={key} style={{ marginBottom: 12 }}>
                <div className="flex items-center justify-between" style={{ marginBottom: 3 }}>
                  <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-2)' }}>{label}</span>
                  <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12, color: values[key] !== baselineFeatures[key] ? 'var(--primary)' : 'var(--ink-4)' }}>
                    {values[key]}{values[key] !== baselineFeatures[key] ? ` (was ${baselineFeatures[key]})` : ''}
                  </span>
                </div>
                <input
                  type="range" min={1} max={5} step={1}
                  value={values[key]}
                  onChange={e => handleSlide(key, e.target.value)}
                  style={{ width: '100%', accentColor: 'var(--primary)' }}
                />
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="p-4 rounded-xl" style={{ background: streamFlipped ? '#7C3AED12' : 'var(--surface-2)', border: `1px solid ${streamFlipped ? '#7C3AED35' : 'var(--border)'}` }}>
        {error && <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#EF4444' }}>Couldn't reach the model: {error}</p>}
        {!error && (
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em' }}>
                {changed ? 'With these changes' : 'Your actual result'}
              </p>
              <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 17, color: 'var(--ink)' }}>
                {busy ? 'Recalculating…' : `${STREAM_LABEL[shownStream] || shownStream} — ${shownConfidence}%`}
              </p>
            </div>
            {streamFlipped && (
              <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#7C3AED', fontWeight: 600 }}>
                ↳ changed from {STREAM_LABEL[actualStream] || actualStream} ({actualConfidence}%)
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
