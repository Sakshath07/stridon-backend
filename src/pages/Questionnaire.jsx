// src/pages/Questionnaire.jsx
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { QUESTIONNAIRE, CATEGORIES, CATEGORY_COLORS, computeLearningStyle, computePersonality, computeInterestArea, computeOceanProfile, computeMLFeatures } from '../data/questionnaire'
import { getStreamRecommendation, checkBackendHealth } from '../lib/stridon'
import { normalizeBackendResult } from '../lib/streamResult'
import { predictStream } from '../lib/mlPredictor'
import { seedSkillsFromFeatures } from '../lib/confidence'
import { appendStreamHistory } from '../lib/streamHistory'
import Logo from '../components/Logo'

const TOTAL = QUESTIONNAIRE.length

// This screen predates the CSS-variable theme system the rest of the app
// uses, so its colors were hardcoded for light mode only — it stayed light
// no matter what theme was active. Two palettes here (picked by isDark
// below) instead of just swapping to var(--...) tokens, because each
// category needs its own accent hue, which the shared tokens don't carry.
const CAT_STYLES_LIGHT = {
  [CATEGORIES.LEARNING_STYLE]:   { bg: '#EEF2FF', border: '#C7D2FE', text: '#4338CA', dot: '#4F6EF7' },
  [CATEGORIES.PERSONALITY]:      { bg: '#F5F3FF', border: '#DDD6FE', text: '#6D28D9', dot: '#7C3AED' },
  [CATEGORIES.STUDY_HABITS]:     { bg: '#FFF7ED', border: '#FED7AA', text: '#C2410C', dot: '#F97316' },
  [CATEGORIES.INTERESTS]:        { bg: '#F0FDF4', border: '#BBF7D0', text: '#15803D', dot: '#22C55E' },
  [CATEGORIES.CAREER_AWARENESS]: { bg: '#FEFCE8', border: '#FDE68A', text: '#92400E', dot: '#F59E0B' },
}

const CAT_STYLES_DARK = {
  [CATEGORIES.LEARNING_STYLE]:   { bg: 'rgba(107,138,255,0.14)', border: 'rgba(107,138,255,0.35)', text: '#93A9FF', dot: '#6B8AFF' },
  [CATEGORIES.PERSONALITY]:      { bg: 'rgba(167,139,250,0.14)', border: 'rgba(167,139,250,0.35)', text: '#C4B5FD', dot: '#A78BFA' },
  [CATEGORIES.STUDY_HABITS]:     { bg: 'rgba(251,146,60,0.14)',  border: 'rgba(251,146,60,0.35)',  text: '#FDBA74', dot: '#FB923C' },
  [CATEGORIES.INTERESTS]:        { bg: 'rgba(52,211,153,0.14)',  border: 'rgba(52,211,153,0.35)',  text: '#6EE7B7', dot: '#34D399' },
  [CATEGORIES.CAREER_AWARENESS]: { bg: 'rgba(251,191,36,0.14)',  border: 'rgba(251,191,36,0.35)',  text: '#FCD34D', dot: '#FBBF24' },
}

// Builds the ML backend input straight from the student's raw answers (see
// computeMLFeatures in data/questionnaire.js) — every score and interest
// value is a direct function of what they actually picked, not a lookup
// against a fixed table keyed by a collapsed personality/interest bucket.
function buildMLInput(rawAnswers, user) {
  return {
    ...computeMLFeatures(rawAnswers),
    student_name: user?.displayName || '',
    student_id:   user?.uid || '',
  }
}

export default function Questionnaire() {
  const { saveQuestionnaireResults, updateUserProfile, user, userProfile } = useAuth()
  const { isDark } = useTheme()
  const navigate = useNavigate()
  const [current, setCurrent]   = useState(0)
  const [answers, setAnswers]   = useState({})
  const [selected, setSelected] = useState(null)
  const [saving, setSaving]     = useState(false)
  const [savingStatus, setSavingStatus] = useState('')
  const [startTime]             = useState(Date.now())
  const [qStart, setQStart]     = useState(Date.now())
  const [timings, setTimings]   = useState({})

  const CAT_STYLES = isDark ? CAT_STYLES_DARK : CAT_STYLES_LIGHT
  const q        = QUESTIONNAIRE[current]
  const style    = CAT_STYLES[q.category]
  const isLast   = current === TOTAL - 1
  const progress = Math.round(((current + (selected ? 1 : 0)) / TOTAL) * 100)

  useEffect(() => { setSelected(answers[q.id] || null); setQStart(Date.now()) }, [current])

  function handleNext() {
    if (!selected) return
    const elapsed    = Math.round((Date.now() - qStart) / 1000)
    const newTimings = { ...timings, [q.id]: elapsed }
    const newAnswers = { ...answers, [q.id]: selected }
    setTimings(newTimings)
    setAnswers(newAnswers)
    if (isLast) submit(newAnswers, newTimings)
    else setTimeout(() => setCurrent(c => c + 1), 60)
  }

  async function submit(finalAnswers, finalTimings) {
    setSaving(true)

    try {
      const computed = {
        learningStyle:  computeLearningStyle(finalAnswers),
        personality:    computePersonality(finalAnswers),
        interestArea:   computeInterestArea(finalAnswers),
        oceanProfile:   computeOceanProfile(finalAnswers),
      }
      console.log('[STRIDON] Computed profile:', computed)

      // Step 1: Save to Firebase
      setSavingStatus('Saving your profile…')
      await saveQuestionnaireResults({
        questionnaireAnswers:   finalAnswers,
        questionnaireTimings:   finalTimings,
        ...computed,
        totalQuestionnaireTime: Math.round((Date.now() - startTime) / 1000),
        avgResponseTime:        Math.round(Object.values(finalTimings).reduce((a,b) => a+b, 0) / TOTAL),
      })
      console.log('[STRIDON] Firebase save ✅')

      // Seed the soft-skill half of the confidence system (see
      // lib/confidence.js) from the real 1–5 scores computeMLFeatures just
      // derived — regardless of whether the ML backend is reachable, since
      // this doesn't depend on it. Never blocks submission on failure.
      try {
        await seedSkillsFromFeatures(user.uid, computeMLFeatures(finalAnswers))
      } catch (seedErr) {
        console.warn('[STRIDON] Could not seed confidence skills:', seedErr.message)
      }

      // Step 2: Call ML backend
      setSavingStatus('Getting AI recommendation…')
      const backendHealthy = await checkBackendHealth()
      console.log('[STRIDON] Backend healthy:', backendHealthy)

      // Whichever engine actually answers, its recommendation gets written
      // back to the profile as `recommendedStream` — previously this only
      // ever lived in localStorage (stridonResult), so nothing server-side
      // (like the admin dashboard) could ever see what a student was
      // actually told. Uses the same normalizer as StreamExplanation/
      // PressureCheck (lib/streamResult.js) so the value saved here is
      // never a different reading than what the student sees on-screen.
      let effective = null

      if (backendHealthy) {
        try {
          const mlInput  = buildMLInput(finalAnswers, user)
          console.log('[STRIDON] ML input:', mlInput)
          const mlResult = await getStreamRecommendation(mlInput)
          console.log('[STRIDON] ML result ✅:', mlResult)
          localStorage.setItem('stridonResult', JSON.stringify(mlResult))
          effective = normalizeBackendResult(mlResult)
          setSavingStatus('Done! ✅')
        } catch (mlErr) {
          console.warn('[STRIDON] ML call failed:', mlErr.message)
          localStorage.removeItem('stridonResult')
          setSavingStatus('Using local predictor…')
        }
      } else {
        console.warn('[STRIDON] Backend offline — using local predictor')
        localStorage.removeItem('stridonResult')
        setSavingStatus('Using local predictor…')
      }

      if (!effective) {
        effective = predictStream({ ...userProfile, ...computed }, [])
      }
      if (effective) {
        try {
          await updateUserProfile({
            recommendedStream: effective.recommended,
            recommendedStreamConfidence: effective.confidence,
          })
        } catch (saveErr) {
          console.warn('[STRIDON] Could not save recommendedStream:', saveErr.message)
        }

        // Periodic reassessment: log this result onto the student's history
        // instead of only ever keeping the latest one — see
        // lib/streamHistory.js and pages/CareerTwin.jsx for the trend view
        // this makes possible. Never blocks submission on failure.
        try {
          await appendStreamHistory(user.uid, {
            recommended: effective.recommended,
            confidence: effective.confidence,
            probabilities: effective.probabilities,
            fromBackend: !!effective.fromBackend,
          })
        } catch (histErr) {
          console.warn('[STRIDON] Could not append stream history:', histErr.message)
        }
      }

      navigate('/stream-explanation')
    } catch (err) {
      console.error('[STRIDON] Submit error:', err)
      setSavingStatus('Error — please try again')
      setSaving(false)
    }
  }

  if (saving) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6" style={{ background: 'var(--bg)' }}>
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center animate-float"
           style={{ background: 'linear-gradient(135deg, #4F6EF7, #7C3AED)', boxShadow: '0 8px 32px rgba(79,110,247,0.25)' }}>
        <span style={{ fontSize: 28 }}>🧠</span>
      </div>
      <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 22, color: 'var(--ink)' }}>Building your AI profile…</h2>
      <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)' }}>{savingStatus || 'Analysing your responses…'}</p>
      <div className="flex gap-2">
        {[0,1,2].map(i => <div key={i} className="w-2 h-2 rounded-full" style={{ background: '#4F6EF7', animation: `dot 1.2s ${i*0.2}s ease-in-out infinite` }} />)}
      </div>
      <style>{`@keyframes dot{0%,80%,100%{transform:scale(0.5);opacity:0.3}40%{transform:scale(1);opacity:1}}`}</style>
    </div>
  )

  const categories = Object.values(CATEGORIES)
  const catIdx     = categories.indexOf(q.category)

  const doneChip = isDark
    ? { bg: 'rgba(52,211,153,0.14)', border: 'rgba(52,211,153,0.35)', text: '#6EE7B7' }
    : { bg: '#F0FDF4', border: '#BBF7D0', text: '#15803D' }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* Top nav */}
      <div style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)', padding: '14px 24px' }}>
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo size={32} animate={false} />
            <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>Assessment</span>
          </div>
          <span style={{ fontFamily: 'JetBrains Mono', fontSize: 12, color: 'var(--ink-3)' }}>
            {current + 1} / {TOTAL}
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)', padding: '0 24px' }}>
        <div className="max-w-2xl mx-auto">
          <div className="h-1.5 rounded-full my-0" style={{ background: 'var(--border)' }}>
            <div className="h-1.5 rounded-full transition-all duration-500"
                 style={{ width: `${progress}%`, background: `linear-gradient(90deg, #4F6EF7, #7C3AED)` }} />
          </div>
        </div>
      </div>

      {/* Category chips */}
      <div style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)', padding: '10px 24px' }}>
        <div className="max-w-2xl mx-auto flex gap-2 overflow-x-auto pb-0.5">
          {categories.map((cat, i) => {
            const s      = CAT_STYLES[cat]
            const done   = i < catIdx
            const active = i === catIdx
            return (
              <div key={cat} className="flex-shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-all"
                   style={{
                     fontFamily: 'Inter',
                     background: active ? s.bg : done ? doneChip.bg : 'var(--surface-2)',
                     border: `1px solid ${active ? s.border : done ? doneChip.border : 'var(--border)'}`,
                     color: active ? s.text : done ? doneChip.text : 'var(--ink-4)',
                   }}>
                {done ? '✓ ' : ''}{cat}
              </div>
            )
          })}
        </div>
      </div>

      {/* Main question */}
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div key={q.id} className="animate-fade-in">
          {/* Category label */}
          <div className="flex items-center gap-2 mb-5">
            <div className="w-2 h-2 rounded-full" style={{ background: style.dot }} />
            <span style={{ fontFamily: 'Inter', fontSize: 12, fontWeight: 600, color: style.text, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              {q.category}
            </span>
          </div>

          {/* Question */}
          <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 22, color: 'var(--ink)', lineHeight: 1.35, marginBottom: 24 }}>
            {q.question}
          </h2>

          {/* Options */}
          <div className="space-y-3 mb-8">
            {q.options.map((opt) => {
              const isSelected = selected === opt.value
              return (
                <button key={opt.value} onClick={() => setSelected(opt.value)}
                        className="w-full flex items-center gap-4 px-5 py-4 rounded-xl text-left transition-all duration-150"
                        style={{
                          background:   isSelected ? style.bg : 'var(--surface)',
                          border:       `1.5px solid ${isSelected ? style.border : 'var(--border)'}`,
                          boxShadow:    isSelected ? `0 0 0 3px ${style.border}` : '0 1px 3px rgba(0,0,0,0.04)',
                          transform:    isSelected ? 'translateX(3px)' : 'none',
                        }}
                        onMouseEnter={e => { if (!isSelected) e.currentTarget.style.borderColor = 'var(--primary-border)' }}
                        onMouseLeave={e => { if (!isSelected) e.currentTarget.style.borderColor = 'var(--border)' }}>
                  <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold transition-all duration-150"
                       style={{
                         background: isSelected ? style.dot : 'var(--surface-2)',
                         border:     `2px solid ${isSelected ? style.dot : 'var(--border-2)'}`,
                         color:      isSelected ? 'white' : 'var(--ink-4)',
                         fontFamily: 'DM Sans',
                       }}>
                    {isSelected ? '✓' : opt.label}
                  </div>
                  <span style={{ fontFamily: 'Inter', fontSize: 14, color: isSelected ? style.text : 'var(--ink-2)', fontWeight: isSelected ? 500 : 400, flex: 1 }}>
                    {opt.text}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Navigation */}
          <div className="flex items-center gap-3">
            <button onClick={() => { if (current > 0) setCurrent(c => c - 1) }} disabled={current === 0}
                    className="btn-ghost px-5 py-2.5 text-sm disabled:opacity-30">
              ← Back
            </button>
            <div className="flex-1 flex justify-center gap-1">
              {QUESTIONNAIRE.slice(Math.max(0, current - 4), Math.min(TOTAL, current + 5)).map((_, idx) => {
                const abs = Math.max(0, current - 4) + idx
                return (
                  <div key={abs} className="rounded-full transition-all duration-300"
                       style={{
                         width: abs === current ? 20 : 6, height: 6,
                         background: abs < current ? 'var(--success)' : abs === current ? 'var(--primary)' : 'var(--border-2)',
                       }} />
                )
              })}
            </div>
            <button onClick={handleNext} disabled={!selected}
                    className="btn-primary px-6 py-2.5 text-sm disabled:opacity-40"
                    style={{ minWidth: 110 }}>
              {isLast ? '🎯 Finish' : 'Next →'}
            </button>
          </div>

          {selected && (
            <p className="text-center mt-4" style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>
              {current < 5 ? 'Great start! Keep going ✦' : current < 12 ? "You're halfway there — doing great ✦" : current < 18 ? 'Almost done! Your profile is taking shape ✦' : 'Last few questions — finish strong! 🚀'}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
