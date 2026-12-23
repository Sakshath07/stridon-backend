// src/pages/CareerTwin.jsx — the "Stridon Career Twin"
//
// Every other page in the app shows one slice of a student's profile —
// stream prediction here, skills there, tests somewhere else, study plan
// on its own page. This page is the unifying view: a continuously updated
// digital twin built from interests, academic performance, and personality,
// that feeds a stream/career prediction, which feeds a skill gap and
// learning plan, which feeds progress tracking, which updates the profile
// again next assessment. No new ML — this composes data the app already
// computes elsewhere into one coherent "who is this student, right now" view.
import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTestResults } from '../context/TestResultsContext'
import Navbar from '../components/Navbar'
import TiltCard from '../components/TiltCard'
import { readStoredBackendResult } from '../lib/streamResult'
import { predictStream } from '../lib/mlPredictor'
import { subscribeConfidence } from '../lib/confidence'
import { subscribeStreamHistory } from '../lib/streamHistory'
import { SKILL_META, SKILL_TARGET } from '../data/skillMeta'
import { CAREERS, computeCareerFit } from '../data/careerData'
import { getProjectsForCareer } from '../data/projectRecommendations'
import CareerOrientationModal from '../components/CareerOrientationModal'

const STREAM_LABELS = { stem: 'Science', arts: 'Arts', commerce: 'Commerce', humanities: 'Humanities' }
const STREAM_COLORS = { stem: '#4F6EF7', arts: '#EC4899', commerce: '#F97316', humanities: '#16A34A' }

export default function CareerTwin() {
  const { userProfile } = useAuth()
  const { results: testResults } = useTestResults()
  const navigate = useNavigate()

  const [skills, setSkills] = useState(null)
  const [history, setHistory] = useState(null)
  const [selectedCareer, setSelectedCareer] = useState(null)

  useEffect(() => {
    const uid = userProfile?.uid
    if (!uid) return
    const unsub1 = subscribeConfidence(uid, d => setSkills(d.skills || {}), () => setSkills({}))
    const unsub2 = subscribeStreamHistory(uid, setHistory, () => setHistory([]))
    return () => { unsub1?.(); unsub2?.() }
  }, [userProfile?.uid])

  const [mlResult] = useState(readStoredBackendResult)
  const localMlResult = predictStream(userProfile, testResults)
  const effective = mlResult || localMlResult || { recommended: 'stem', confidence: 70, probabilities: { stem: 70, arts: 10, commerce: 15, humanities: 5 } }
  const streamKey = effective.recommended
  const streamColor = STREAM_COLORS[streamKey] || '#4F6EF7'

  // Best-fit career within the recommended stream, by the same fit-scoring
  // logic CareerOrientationModal already uses — the twin's "your most likely
  // next-step career" isn't a separate model, just the existing fit function
  // applied across all careers in this stream and taking the top result.
  const topCareer = useMemo(() => {
    const inStream = Object.entries(CAREERS).filter(([, c]) => c.stream === streamKey)
    if (inStream.length === 0) return null
    const scored = inStream.map(([name, c]) => ({ name, ...computeCareerFit(userProfile, c) }))
      .sort((a, b) => b.score - a.score)
    return scored[0]
  }, [userProfile, streamKey])

  const avgScore = testResults.length ? Math.round(testResults.reduce((a, r) => a + r.percentage, 0) / testResults.length) : null
  const weakSkills = skills ? Object.entries(SKILL_META).filter(([k]) => (skills[k] ?? 50) < SKILL_TARGET) : []

  // Reassessment trend — compare the two most recent history entries to
  // surface a genuine "your profile has shifted" signal instead of making
  // the student dig through raw numbers themselves.
  const trendNote = useMemo(() => {
    if (!history || history.length < 2) return null
    const prev = history[history.length - 2]
    const latest = history[history.length - 1]
    if (prev.recommended !== latest.recommended) {
      return { changed: true, text: `Your top recommendation shifted from ${STREAM_LABELS[prev.recommended]} to ${STREAM_LABELS[latest.recommended]} since your last assessment.` }
    }
    const delta = (latest.confidence || 0) - (prev.confidence || 0)
    if (Math.abs(delta) >= 8) {
      return { changed: true, text: `Your confidence in ${STREAM_LABELS[latest.recommended]} ${delta > 0 ? 'strengthened' : 'softened'} by ${Math.abs(Math.round(delta))} points since your last assessment.` }
    }
    return { changed: false, text: `Your profile has stayed consistent — still ${STREAM_LABELS[latest.recommended]} across your last ${history.length} assessments.` }
  }, [history])

  if (!userProfile?.questionnaireCompleted) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Navbar />
      <main className="max-w-lg mx-auto px-4 pt-24 text-center">
        <div style={{ fontSize: 60, marginBottom: 16 }}>🧬</div>
        <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 22, color: 'var(--ink)', marginBottom: 8 }}>Complete your assessment to build your Career Twin</h2>
        <a href="/questionnaire" className="btn-primary text-sm px-6 py-3 inline-flex">Take Assessment →</a>
      </main>
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 py-8 space-y-5">

        {/* Header */}
        <div className="mb-2">
          <div className="badge mb-3">🧬 Your Digital Twin</div>
          <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 30, color: 'var(--ink)', marginBottom: 6 }}>
            {userProfile?.name?.split(' ')[0]}'s Career Twin
          </h1>
          <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)', maxWidth: 560 }}>
            A single, continuously updated view of your interests, academics, skills, and predicted path — updated every time you take an assessment or test.
          </p>
        </div>

        {/* Flow strip: how the twin is built */}
        <TiltCard className="card p-4" max={4} style={{ overflowX: 'auto' }}>
          <div className="flex items-center gap-2 flex-nowrap" style={{ minWidth: 'max-content' }}>
            {['Interests', 'Academics', 'Personality', 'Student Profile', `${STREAM_LABELS[streamKey]} Stream`, topCareer?.name || 'Careers', 'Skill Gap', 'Learning Plan'].map((node, i, arr) => (
              <span key={i} className="flex items-center gap-2">
                <span style={{
                  fontFamily: 'Inter', fontSize: 11, fontWeight: i === 4 ? 700 : 500,
                  color: i === 4 ? streamColor : 'var(--ink-2)',
                  background: i === 4 ? `${streamColor}15` : 'var(--surface-2)',
                  border: `1px solid ${i === 4 ? `${streamColor}40` : 'var(--border)'}`,
                  borderRadius: 999, padding: '5px 11px', whiteSpace: 'nowrap',
                }}>{node}</span>
                {i < arr.length - 1 && <span style={{ color: 'var(--ink-4)', fontSize: 12 }}>→</span>}
              </span>
            ))}
          </div>
        </TiltCard>

        {/* Current snapshot */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <TiltCard className="card depth-card p-5" style={{ borderTop: `3px solid ${streamColor}` }}>
            <p style={{ fontFamily: 'Inter', fontSize: 10, fontWeight: 700, color: streamColor, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6 }}>Predicted Stream</p>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 20, color: 'var(--ink)' }}>{STREAM_LABELS[streamKey]}</p>
            <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>{effective.confidence}% confidence</p>
          </TiltCard>
          <TiltCard className="card depth-card p-5" style={{ borderTop: '3px solid #7C3AED' }}>
            <p style={{ fontFamily: 'Inter', fontSize: 10, fontWeight: 700, color: '#7C3AED', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6 }}>Best-Fit Career</p>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 20, color: 'var(--ink)' }}>{topCareer?.name || '—'}</p>
            <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>{topCareer ? `${topCareer.score}% fit to your profile` : 'Take more tests to refine this'}</p>
          </TiltCard>
          <TiltCard className="card depth-card p-5" style={{ borderTop: '3px solid #16A34A' }}>
            <p style={{ fontFamily: 'Inter', fontSize: 10, fontWeight: 700, color: '#16A34A', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6 }}>Academic Average</p>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 20, color: 'var(--ink)' }}>{avgScore !== null ? `${avgScore}%` : '—'}</p>
            <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>{testResults.length} test{testResults.length !== 1 ? 's' : ''} taken</p>
          </TiltCard>
        </div>

        {/* Reassessment trend */}
        <div className="card p-5">
          <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)', marginBottom: 10 }}>📆 Assessment History</p>
          {!history ? (
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>Loading…</p>
          ) : history.length === 0 ? (
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>This is your first recorded assessment — retake the questionnaire in a few months to start tracking how your profile evolves.</p>
          ) : (
            <>
              {trendNote && (
                <div className="p-3 rounded-lg mb-4" style={{ background: trendNote.changed ? '#FFFBEB' : '#F0FDF4', border: `1px solid ${trendNote.changed ? '#FDE68A' : '#BBF7D0'}` }}>
                  <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: trendNote.changed ? '#92400E' : '#166534', lineHeight: 1.6 }}>
                    {trendNote.changed ? '📈' : '✅'} {trendNote.text}
                  </p>
                </div>
              )}
              <HistoryChart history={history} />
              <div className="flex justify-between mt-2">
                <span style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)' }}>{history.length} assessment{history.length !== 1 ? 's' : ''} on record</span>
                <button onClick={() => navigate('/questionnaire')} style={{ fontFamily: 'Inter', fontSize: 11.5, fontWeight: 600, color: 'var(--primary)', background: 'none', border: 'none', cursor: 'pointer' }}>Retake assessment →</button>
              </div>
            </>
          )}
        </div>

        {/* Skill snapshot */}
        <div className="card p-5">
          <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)', marginBottom: 10 }}>🧩 Skill Snapshot</p>
          {skills === null ? (
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>Loading…</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(SKILL_META).map(([key, meta]) => {
                const score = skills[key] ?? 50
                const barColor = score >= SKILL_TARGET ? '#16A34A' : score >= 50 ? meta.color : '#EF4444'
                return (
                  <div key={key}>
                    <div className="flex items-center justify-between mb-1">
                      <span style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-2)' }}>{meta.icon} {meta.label}</span>
                      <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: barColor }}>{score}%</span>
                    </div>
                    <div style={{ height: 6, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${score}%`, borderRadius: 99, background: barColor, transition: 'width .8s ease' }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {weakSkills.length > 0 && (
            <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)', marginTop: 10 }}>
              {weakSkills.map(([, m]) => m.label).join(', ')} below target — see the full breakdown and activities in <a href="/progress" style={{ color: 'var(--primary)' }}>Progress → Skills</a>.
            </p>
          )}
        </div>

        {/* Next steps: projects + learning plan */}
        {topCareer && (
          <div className="card p-5">
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)', marginBottom: 4 }}>🛠️ Try This Next: {topCareer.name} Projects</p>
            <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginBottom: 12 }}>Hands-on ways to test whether {topCareer.name} is really for you.</p>
            <div className="flex flex-wrap gap-2 mb-3">
              {getProjectsForCareer(topCareer.name, streamKey).slice(0, 3).map(p => (
                <span key={p.name} style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-2)', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 999, padding: '4px 12px' }}>{p.name}</span>
              ))}
            </div>
            <div className="flex gap-2 flex-wrap">
              <button onClick={() => setSelectedCareer(topCareer.name)} className="btn-ghost text-xs px-3 py-2">🧭 Full career orientation</button>
              <button onClick={() => navigate('/plan')} className="btn-ghost text-xs px-3 py-2">📅 Build a learning plan</button>
              <button onClick={() => navigate('/guidance')} className="btn-ghost text-xs px-3 py-2">💬 Ask AI Mentor</button>
            </div>
          </div>
        )}
      </main>

      {selectedCareer && (
        <CareerOrientationModal careerName={selectedCareer} streamColor={streamColor} userProfile={userProfile} onClose={() => setSelectedCareer(null)} />
      )}
    </div>
  )
}

// ── Multi-series line chart: stream probability over each assessment ──────
function HistoryChart({ history }) {
  const W = 600, H = 160, PAD = 28
  const streams = ['stem', 'commerce', 'arts', 'humanities']
  const series = streams.map(s => ({
    key: s,
    color: STREAM_COLORS[s],
    points: history.map((h, i) => ({
      x: PAD + (i / Math.max(history.length - 1, 1)) * (W - 2 * PAD),
      y: H - PAD - ((h.probabilities?.[s] || 0) / 100) * (H - 2 * PAD),
    })),
  }))
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H + 24}`} style={{ width: '100%', minWidth: 280 }}>
        {[0, 50, 100].map(v => {
          const y = H - PAD - (v / 100) * (H - 2 * PAD)
          return <line key={v} x1={PAD} y1={y} x2={W - PAD} y2={y} stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />
        })}
        {series.map(s => (
          <path key={s.key} d={s.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                fill="none" stroke={s.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
        ))}
        {series.map(s => s.points.map((p, i) => (
          <circle key={`${s.key}-${i}`} cx={p.x} cy={p.y} r="3" fill={s.color} />
        )))}
      </svg>
      <div className="flex flex-wrap gap-3 mt-1">
        {streams.map(s => (
          <span key={s} style={{ display: 'flex', alignItems: 'center', gap: 5, fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-3)' }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: STREAM_COLORS[s], display: 'inline-block' }} /> {STREAM_LABELS[s]}
          </span>
        ))}
      </div>
    </div>
  )
}
