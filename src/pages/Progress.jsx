// src/pages/Progress.jsx — Full analytics: charts, improvement, subject mastery
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useStreak } from '../context/StreakContext'
import { useTestResults } from '../context/TestResultsContext'
import Navbar from '../components/Navbar'
import TiltCard from '../components/TiltCard'
import { subscribeConfidence } from '../lib/confidence'
import { SKILL_META, SKILL_TARGET } from '../data/skillMeta'
import { SKILL_CATALOG } from '../data/skillCatalog'
import { readStoredBackendResult } from '../lib/streamResult'
import { predictStream } from '../lib/mlPredictor'

// Same stream keys/labels as Dashboard.jsx's STREAM_INFO — kept local here
// since only the name + "why start now" framing is needed for the catalog.
const SKILL_STREAM_COPY = {
  stem:       { name: 'Engineering/Science', reason: 'entrance-exam competition (JEE/NEET) is fierce, so hands-on technical skills built now compound for years' },
  commerce:   { name: 'Commerce',            reason: 'the earlier you get comfortable with real business tools, the more job- and internship-ready you\'ll be by Class 12' },
  arts:       { name: 'Arts',                reason: 'a strong portfolio of writing/communication work takes years to build — starting now means having one by the time you apply' },
  humanities: { name: 'Humanities',          reason: 'a strong portfolio of writing/communication work takes years to build — starting now means having one by the time you apply' },
}

// ── Skill Gap Analysis: the 5 soft skills already tracked per-student in
// lib/confidence.js (seeded from the questionnaire, nudged by quiz results)
// had a real data pipeline but nowhere in the UI rendered them as an
// explicit "here's your gap, here's what to do about it" view — this closes
// that loop instead of leaving the data collected-but-unseen.
const SKILL_ACTIVITIES = {
  analytical: ['Solve 5 logic/math puzzles a week (e.g. GMAT-style data sufficiency)', 'Play strategy games that reward planning ahead (chess, Sudoku)', 'Practice breaking a real problem into a numbered list of sub-steps before solving it'],
  creativity: ['Keep a daily "3 ideas" journal on any topic, no judging quality', 'Try a new creative medium for 15 min/day (sketching, writing, music)', 'Take a familiar object/story and reimagine it with one constraint changed'],
  leadership: ['Take charge of organising one small group activity or event', 'Volunteer to lead a class project or study group', 'Practice giving clear, specific feedback to a peer on their work'],
  communication: ['Join a debate club or do 1 round of extempore speaking weekly', 'Explain a topic you just learned to someone else, out loud, from memory', 'Write a short daily journal entry — writing clarity feeds speaking clarity'],
  problem_solving: ['Do one "how would you fix this?" real-world exercise a week', 'Try competitive programming or puzzle-hunt problems at your level', 'When stuck on homework, write down 3 different approaches before picking one'],
}

const SUBJECT_COLORS = {
  mathematics:    '#4F6EF7',
  science:        '#16A34A',
  english:        '#7C3AED',
  social_studies: '#F97316',
  computer:       '#0EA5E9',
}

const TIPS = {
  mathematics: ['Practice 5 problems daily — consistency beats cramming', 'Draw diagrams for geometry; visualise algebra on a number line', 'Work backwards from the answer to verify your solutions'],
  science:     ['Link concepts to real-world examples to remember them better', 'Make flashcards for formulas and revise before sleeping', 'Watch 1 experiment video per chapter to build intuition'],
  english:     ['Read one article daily and note 3 new words', 'Write a short paragraph every day — grammar improves with writing', 'Practise spotting errors in newspapers or books'],
  social_studies: ['Create mind maps connecting events, causes, and effects', 'Relate historical events to current affairs for better retention', 'Draw maps from memory — location knowledge sticks visually'],
  computer:    ['Code every day, even 15 minutes of practice compounds fast', 'Trace algorithms step-by-step on paper before coding them', 'Build small projects — theory without practice fades quickly'],
}

export default function Progress() {
  const { userProfile } = useAuth()
  const { streakData, xp, level, dailyTasks } = useStreak()
  const { results: tests, loading, saveError } = useTestResults()
  const [activeTab, setActiveTab] = useState('overview')
  const [skills, setSkills] = useState(null)

  const streamResult = readStoredBackendResult() || predictStream(userProfile, tests)
  const recommendedStream = streamResult?.recommended || null

  useEffect(() => {
    const uid = userProfile?.uid
    if (!uid) return
    const unsub = subscribeConfidence(uid, data => setSkills(data.skills || {}), () => setSkills({}))
    return unsub
  }, [userProfile?.uid])

  // ── Derived stats ──────────────────────────────────────────────────────
  const bySubject = tests.reduce((acc, t) => {
    if (!acc[t.subjectId]) acc[t.subjectId] = []
    acc[t.subjectId].push(t)
    return acc
  }, {})

  const subjectStats = Object.entries(bySubject).map(([id, arr]) => {
    const avgScore = Math.round(arr.reduce((a, t) => a + t.percentage, 0) / arr.length)
    const avgEng   = Math.round(arr.reduce((a, t) => a + (t.engagementScore || 0), 0) / arr.length)
    const latest   = arr[0]
    const trend    = arr.length > 1 ? arr[0].percentage - arr[1].percentage : 0
    return { id, label: arr[0].subjectLabel, attempts: arr.length, avgScore, avgEng, latest, trend, history: arr.slice(0, 6).reverse() }
  }).sort((a, b) => b.avgScore - a.avgScore)

  const overallAvg    = tests.length ? Math.round(tests.reduce((a, t) => a + t.percentage, 0) / tests.length) : 0
  const avgEngagement = tests.length ? Math.round(tests.reduce((a, t) => a + (t.engagementScore || 0), 0) / tests.length) : 0
  const weakSubjects  = subjectStats.filter(s => s.avgScore < 60)
  const strongSubjects = subjectStats.filter(s => s.avgScore >= 75)

  const TABS = ['overview', 'subjects', 'skills', 'engagement', 'improvement']

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 py-8">

        {/* Header */}
        <div className="mb-6 animate-slide-up">
          <div className="badge mb-3">📈 Your Progress</div>
          <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 28, color: 'var(--ink)', marginBottom: 4 }}>Progress Report</h1>
          <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)' }}>
            {tests.length} test{tests.length !== 1 ? 's' : ''} taken · AI-powered improvement insights
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 p-1 rounded-xl w-fit" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
          {TABS.map(t => (
            <button key={t} onClick={() => setActiveTab(t)}
                    style={{
                      fontFamily: 'Inter', fontSize: 13, fontWeight: activeTab === t ? 600 : 400,
                      color: activeTab === t ? 'var(--primary)' : 'var(--ink-3)',
                      background: activeTab === t ? 'var(--surface)' : 'transparent',
                      border: activeTab === t ? '1px solid var(--primary-border)' : '1px solid transparent',
                      borderRadius: 10, padding: '7px 14px', cursor: 'pointer',
                      transition: 'all 0.15s', textTransform: 'capitalize',
                    }}>
              {t}
            </button>
          ))}
        </div>

        {/* Rules not deployed warning */}
        {saveError === 'permission-denied' && (
          <div className="mb-4 p-4 rounded-xl" style={{ background: '#FEF2F2', border: '1px solid #FECACA' }}>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: '#DC2626', marginBottom: 4 }}>🚨 Firestore rules not deployed</p>
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: '#B91C1C' }}>
              Run <code style={{ background: 'rgba(0,0,0,0.08)', padding: '1px 6px', borderRadius: 4 }}>firebase deploy --only firestore</code> in your terminal to enable saving test scores. See README.md for full steps.
            </p>
          </div>
        )}

        {loading ? (
          <div style={{ textAlign: 'center', padding: 80 }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>⏳</div>
            <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-4)' }}>Loading your data…</p>
          </div>
        ) : tests.length === 0 && activeTab !== 'skills' ? (
          <EmptyState />
        ) : (
          <>
            {/* ══ SKILLS TAB — independent of test history; seeded at
                questionnaire completion, nudged by quiz results since ══ */}
            {activeTab === 'skills' && (
              <div className="animate-fade-in space-y-5">
                <div className="card depth-card p-6" style={{ background: 'linear-gradient(135deg, var(--primary-bg), rgba(124,58,237,0.06))', borderColor: 'var(--primary-border)' }}>
                  <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)', marginBottom: 6 }}>🧩 Skill Gap Analysis</h3>
                  <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.6 }}>
                    Five soft skills behind your stream recommendation, seeded from your questionnaire and nudged by every quiz you take. A {SKILL_TARGET}%+ score is considered strong for stream/career readiness.
                  </p>
                </div>

                {skills === null ? (
                  <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)', textAlign: 'center', padding: 30 }}>Loading skill data…</p>
                ) : Object.keys(skills).length === 0 ? (
                  <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)', textAlign: 'center', padding: 30 }}>Complete the questionnaire to unlock skill tracking.</p>
                ) : (
                  <>
                    <div className="card depth-card p-6">
                      <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: 'var(--ink)', marginBottom: 16 }}>Current Skills</h3>
                      <div className="space-y-4">
                        {Object.entries(SKILL_META).map(([key, meta]) => {
                          const score = skills[key] ?? 50
                          const barColor = score >= SKILL_TARGET ? '#16A34A' : score >= 50 ? meta.color : '#EF4444'
                          return (
                            <div key={key}>
                              <div className="flex items-center justify-between mb-1.5">
                                <span style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 13.5, color: 'var(--ink)' }}>{meta.icon} {meta.label}</span>
                                <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: barColor }}>{score}%</span>
                              </div>
                              <div style={{ height: 8, borderRadius: 99, background: 'var(--border)', position: 'relative', overflow: 'hidden' }}>
                                <div style={{ height: '100%', width: `${score}%`, borderRadius: 99, background: `linear-gradient(90deg, ${barColor}, ${barColor}bb)`, transition: 'width 1s ease' }} />
                                <div style={{ position: 'absolute', top: 0, left: `${SKILL_TARGET}%`, width: 2, height: '100%', background: 'var(--ink-4)', opacity: 0.5 }} />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {/* Gap-closing activities for anything under target */}
                    {Object.entries(SKILL_META).filter(([key]) => (skills[key] ?? 50) < SKILL_TARGET).map(([key, meta]) => {
                      const score = skills[key] ?? 50
                      return (
                        <div key={key} className="card p-6">
                          <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${meta.color}18`, fontSize: 18 }}>{meta.icon}</div>
                            <div>
                              <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>Close the gap: {meta.label}</h3>
                              <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>Current: {score}% · Target: {SKILL_TARGET}%+ · {SKILL_TARGET - score}% gap to close</p>
                            </div>
                          </div>
                          <div className="space-y-2">
                            {SKILL_ACTIVITIES[key].map((tip, i) => (
                              <div key={i} className="flex items-start gap-2.5 p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                                <div className="w-5 h-5 rounded flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: 'var(--primary-bg)' }}>
                                  <span style={{ fontSize: 10, color: 'var(--primary)' }}>{i + 1}</span>
                                </div>
                                <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>{tip}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                    {Object.entries(SKILL_META).every(([key]) => (skills[key] ?? 50) >= SKILL_TARGET) && (
                      <div className="card p-5 text-center">
                        <p style={{ fontFamily: 'Inter', fontSize: 13, color: '#16A34A', fontWeight: 600 }}>🎉 All tracked skills are at or above target — great work!</p>
                      </div>
                    )}
                  </>
                )}

                <SkillCatalogSection stream={recommendedStream} studentClass={userProfile?.class} />
              </div>
            )}

            {/* ══ OVERVIEW TAB ══ */}
            {activeTab === 'overview' && (
              <div className="animate-fade-in">
                {/* Big 4 stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                  {[
                    { label: 'Overall Avg',    value: `${overallAvg}%`,          color: overallAvg >= 70 ? '#16A34A' : overallAvg >= 50 ? '#F59E0B' : '#EF4444', icon: '📊' },
                    { label: 'Avg Engagement', value: `${avgEngagement}/100`,    color: '#4F6EF7', icon: '🧠' },
                    { label: 'Subjects Tested', value: Object.keys(bySubject).length, color: '#7C3AED', icon: '📚' },
                    { label: 'Day Streak',     value: `${streakData?.streak || 0}🔥`, color: '#F97316', icon: '🔥' },
                  ].map((s, i) => (
                    <TiltCard key={i} className="card depth-card p-4 text-center">
                      <div style={{ fontSize: 22, marginBottom: 6 }}>{s.icon}</div>
                      <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 22, color: s.color, lineHeight: 1 }}>{s.value}</p>
                      <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginTop: 4 }}>{s.label}</p>
                    </TiltCard>
                  ))}
                </div>

                {/* Score timeline chart */}
                <div className="card depth-card p-6 mb-5">
                  <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)', marginBottom: 4 }}>Score Timeline</h3>
                  <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', marginBottom: 20 }}>Your last {Math.min(tests.length, 10)} test scores</p>
                  <LineChart data={tests.slice(0, 10).reverse()} />
                </div>

                {/* Subject mastery bars */}
                <div className="card depth-card p-6">
                  <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)', marginBottom: 16 }}>Subject Mastery</h3>
                  <div className="space-y-4">
                    {subjectStats.map(s => {
                      const c = SUBJECT_COLORS[s.id] || '#4F6EF7'
                      const barColor = s.avgScore >= 75 ? '#16A34A' : s.avgScore >= 50 ? c : '#EF4444'
                      return (
                        <div key={s.id}>
                          <div className="flex items-center justify-between mb-1.5">
                            <div className="flex items-center gap-2">
                              <span style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>{s.label}</span>
                              {s.trend > 0 && <span style={{ fontSize: 11, color: '#16A34A', fontWeight: 600 }}>↑ +{s.trend}%</span>}
                              {s.trend < 0 && <span style={{ fontSize: 11, color: '#EF4444', fontWeight: 600 }}>↓ {s.trend}%</span>}
                            </div>
                            <div className="flex items-center gap-2">
                              <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>{s.attempts} attempt{s.attempts !== 1 ? 's' : ''}</span>
                              <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: barColor }}>{s.avgScore}%</span>
                            </div>
                          </div>
                          <div style={{ height: 8, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
                            <div style={{ height: '100%', borderRadius: 99, width: `${s.avgScore}%`, background: `linear-gradient(90deg, ${barColor}, ${barColor}bb)`, transition: 'width 1s ease 0.2s' }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ══ SUBJECTS TAB ══ */}
            {activeTab === 'subjects' && (
              <div className="animate-fade-in space-y-5">
                {subjectStats.length === 0
                  ? <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-4)', textAlign: 'center', padding: 40 }}>No subject data yet.</p>
                  : subjectStats.map(s => {
                    const c = SUBJECT_COLORS[s.id] || '#4F6EF7'
                    return (
                      <div key={s.id} className="card depth-card p-6">
                        <div className="flex items-start justify-between mb-4 flex-wrap gap-3">
                          <div>
                            <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 17, color: 'var(--ink)' }}>{s.label}</h3>
                            <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', marginTop: 2 }}>
                              {s.attempts} test{s.attempts !== 1 ? 's' : ''} · Avg engagement: {s.avgEng}/100
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <CircleScore value={s.avgScore} color={s.avgScore >= 75 ? '#16A34A' : s.avgScore >= 50 ? c : '#EF4444'} size={64} label="Avg" />
                            <CircleScore value={s.avgEng} color="#4F6EF7" size={64} label="Eng." />
                          </div>
                        </div>
                        {s.history.length > 1 && (
                          <div>
                            <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginBottom: 8, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Score history</p>
                            <MiniLineChart data={s.history} color={c} />
                          </div>
                        )}
                      </div>
                    )
                  })
                }
              </div>
            )}

            {/* ══ ENGAGEMENT TAB ══ */}
            {activeTab === 'engagement' && (
              <div className="animate-fade-in">
                <div className="card depth-card p-6 mb-5">
                  <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)', marginBottom: 4 }}>What is Engagement Score?</h3>
                  <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', lineHeight: 1.6, marginBottom: 16 }}>
                    Your engagement score (0–100) is computed from three behavioural signals measured during every test.
                    A high score means you were focused, quick, and decisive.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { label: '⏱ Response Speed', desc: '50% weight — how quickly you answered questions', color: '#4F6EF7' },
                      { label: '💤 Idle Time',       desc: '30% weight — how much time you spent inactive', color: '#F97316' },
                      { label: '↺ Answer Changes',   desc: '20% weight — how many times you changed your answer', color: '#7C3AED' },
                    ].map((f, i) => (
                      <div key={i} className="p-4 rounded-xl" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                        <p style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 13, color: f.color, marginBottom: 4 }}>{f.label}</p>
                        <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', lineHeight: 1.5 }}>{f.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Engagement by test */}
                <div className="card depth-card p-6">
                  <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)', marginBottom: 16 }}>Engagement by Test</h3>
                  <div className="space-y-4">
                    {tests.slice(0, 8).map((t, i) => {
                      const engScore = t.engagementScore || 0
                      const engColor = engScore >= 70 ? '#16A34A' : engScore >= 40 ? '#F59E0B' : '#EF4444'
                      return (
                        <div key={t.id}>
                          <div className="flex items-center justify-between mb-1.5">
                            <div>
                              <span style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 13, color: 'var(--ink)' }}>{t.subjectLabel}</span>
                              <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginLeft: 8 }}>
                                avg {Math.round(t.avgResponseTime || 0)}s/q
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span style={{ fontFamily: 'Inter', fontSize: 11, color: engColor, fontWeight: 600, textTransform: 'capitalize' }}>{t.engagementLevel}</span>
                              <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: engColor }}>{engScore}</span>
                            </div>
                          </div>
                          <div style={{ height: 6, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${engScore}%`, borderRadius: 99, background: engColor, transition: `width 0.8s ease ${i * 0.1}s` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ══ IMPROVEMENT TAB ══ */}
            {activeTab === 'improvement' && (
              <div className="animate-fade-in space-y-5">

                {/* Summary */}
                <div className="card depth-card p-6" style={{ background: 'linear-gradient(135deg, var(--primary-bg), rgba(124,58,237,0.06))', borderColor: 'var(--primary-border)' }}>
                  <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 17, color: 'var(--ink)', marginBottom: 8 }}>
                    🤖 AI Improvement Summary
                  </h3>
                  <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.7 }}>
                    Based on {tests.length} test{tests.length !== 1 ? 's' : ''}, your overall average is <strong>{overallAvg}%</strong> with an engagement score of <strong>{avgEngagement}/100</strong>.{' '}
                    {strongSubjects.length > 0 && `You're excelling in ${strongSubjects.map(s=>s.label).join(', ')}. `}
                    {weakSubjects.length > 0
                      ? `Focus on improving ${weakSubjects.map(s=>s.label).join(', ')} — these are your priority areas.`
                      : 'Keep up the great work across all subjects!'
                    }
                  </p>
                </div>

                {/* Strong vs Weak */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="card depth-card p-5" style={{ borderTop: '3px solid #16A34A' }}>
                    <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: '#16A34A', marginBottom: 12 }}>💪 Strengths</p>
                    {strongSubjects.length === 0
                      ? <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>Take more tests to identify strengths.</p>
                      : strongSubjects.map(s => (
                        <div key={s.id} className="flex items-center justify-between py-2" style={{ borderBottom: '1px solid var(--border)' }}>
                          <span style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)' }}>{s.label}</span>
                          <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: '#16A34A' }}>{s.avgScore}%</span>
                        </div>
                      ))
                    }
                  </div>

                  <div className="card depth-card p-5" style={{ borderTop: '3px solid #EF4444' }}>
                    <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: '#EF4444', marginBottom: 12 }}>⚡ Needs Focus</p>
                    {weakSubjects.length === 0
                      ? <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>No weak subjects found — great job!</p>
                      : weakSubjects.map(s => (
                        <div key={s.id} className="flex items-center justify-between py-2" style={{ borderBottom: '1px solid var(--border)' }}>
                          <span style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)' }}>{s.label}</span>
                          <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: '#EF4444' }}>{s.avgScore}%</span>
                        </div>
                      ))
                    }
                  </div>
                </div>

                {/* Actionable tips per weak subject */}
                {weakSubjects.map(s => (
                  <div key={s.id} className="card p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                           style={{ background: 'var(--error-bg)', color: 'var(--error)', fontFamily: 'DM Sans', fontWeight: 800, fontSize: 16 }}>
                        {s.label[0]}
                      </div>
                      <div>
                        <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>
                          Improve: {s.label}
                        </h3>
                        <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>Current avg: {s.avgScore}% · Target: 75%+</p>
                      </div>
                    </div>

                    {/* Progress to target */}
                    <div className="mb-4">
                      <div className="flex justify-between mb-1">
                        <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>Current</span>
                        <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>Target: 75%</span>
                      </div>
                      <div style={{ height: 8, borderRadius: 99, background: 'var(--border)', position: 'relative', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${s.avgScore}%`, borderRadius: 99, background: '#EF4444', transition: 'width 1s ease' }} />
                        <div style={{ position: 'absolute', top: 0, left: '75%', width: 2, height: '100%', background: '#16A34A' }} />
                      </div>
                      <p style={{ fontFamily: 'Inter', fontSize: 11, color: '#EF4444', marginTop: 4, fontWeight: 600 }}>
                        {75 - s.avgScore}% gap to close
                      </p>
                    </div>

                    {/* Tips */}
                    <div className="space-y-2">
                      {(TIPS[s.id] || TIPS.mathematics).map((tip, i) => (
                        <div key={i} className="flex items-start gap-2.5 p-3 rounded-lg"
                             style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                          <div className="w-5 h-5 rounded flex items-center justify-center flex-shrink-0 mt-0.5"
                               style={{ background: 'var(--primary-bg)' }}>
                            <span style={{ fontSize: 10, color: 'var(--primary)' }}>{i + 1}</span>
                          </div>
                          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>{tip}</p>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2 mt-4">
                      <a href="#" onClick={e => { e.preventDefault(); window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(s.label + ' class 10 explained')}`, '_blank') }}
                         className="btn-ghost text-xs px-3 py-2 flex items-center gap-1.5">
                        📺 YouTube lessons
                      </a>
                      <a href="#" onClick={e => { e.preventDefault(); window.open(`https://www.khanacademy.org/search?page_search_query=${encodeURIComponent(s.label)}`, '_blank') }}
                         className="btn-ghost text-xs px-3 py-2 flex items-center gap-1.5">
                        🎓 Khan Academy
                      </a>
                    </div>
                  </div>
                ))}

                {/* XP breakdown */}
                <div className="card p-6">
                  <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)', marginBottom: 16 }}>⚡ XP & Level Progress</h3>
                  <div className="flex items-center gap-4 mb-4">
                    <div style={{ fontSize: 40 }}>{['🌱','🌿','📚','🎓','⭐','🏆','👑'][level.level - 1]}</div>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 18, color: level.color }}>Level {level.level}: {level.title}</p>
                      <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginBottom: 8 }}>{xp} XP · {level.next - xp} XP to next level</p>
                      <div style={{ height: 10, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
                        <div style={{ height: '100%', borderRadius: 99, background: `linear-gradient(90deg, ${level.color}, var(--primary))`,
                                      width: `${Math.min(100, ((xp - ([0,0,100,300,600,1000,1500][level.level])) / (level.next - ([0,0,100,300,600,1000,1500][level.level]))) * 100)}%`,
                                      transition: 'width 1.2s ease' }} />
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-7 gap-2">
                    {['🌱','🌿','📚','🎓','⭐','🏆','👑'].map((badge, i) => {
                      const unlocked = level.level > i + 1 || (level.level === i + 1)
                      return (
                        <div key={i} className="flex flex-col items-center gap-1 p-2 rounded-lg"
                             style={{ background: unlocked ? 'var(--primary-bg)' : 'var(--surface-2)', border: `1px solid ${unlocked ? 'var(--primary-border)' : 'var(--border)'}`, opacity: unlocked ? 1 : 0.4 }}>
                          <span style={{ fontSize: 20 }}>{badge}</span>
                          <span style={{ fontFamily: 'Inter', fontSize: 9, color: unlocked ? 'var(--primary)' : 'var(--ink-4)', fontWeight: 600 }}>Lv.{i+1}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

// ── SVG Line Chart ──────────────────────────────────────────────────────────
function LineChart({ data }) {
  if (!data || data.length === 0) return null
  const W = 600, H = 180, PAD = 30
  const maxV = 100, minV = 0
  const pts = data.map((t, i) => ({
    x: PAD + (i / Math.max(data.length - 1, 1)) * (W - 2 * PAD),
    y: H - PAD - ((t.percentage - minV) / (maxV - minV)) * (H - 2 * PAD),
    score: t.percentage,
    label: t.subjectLabel?.slice(0, 3) || '?',
    grade: t.grade,
    eng: t.engagementScore,
  }))

  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const area = `${path} L${pts[pts.length-1].x},${H-PAD} L${PAD},${H-PAD} Z`

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H + 30}`} style={{ width: '100%', minWidth: 300 }}>
        {/* Grid lines */}
        {[0, 25, 50, 75, 100].map(v => {
          const y = H - PAD - (v / 100) * (H - 2 * PAD)
          return (
            <g key={v}>
              <line x1={PAD} y1={y} x2={W - PAD} y2={y} stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />
              <text x={PAD - 5} y={y + 4} textAnchor="end" fontSize="10" fill="var(--ink-4)" fontFamily="JetBrains Mono">{v}%</text>
            </g>
          )
        })}
        {/* Area fill */}
        <path d={area} fill="url(#lineGrad)" opacity="0.15" />
        <defs>
          <linearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* Line */}
        <path d={path} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
              style={{ filter: 'drop-shadow(0 2px 4px rgba(79,110,247,0.35))' }} />
        {/* Points */}
        {pts.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="5" fill="var(--primary)" stroke="var(--surface)" strokeWidth="2" />
            <text x={p.x} y={H + 15} textAnchor="middle" fontSize="9" fill="var(--ink-4)" fontFamily="Inter">{p.label}</text>
            <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="10" fill="var(--primary)" fontFamily="DM Sans" fontWeight="bold">{p.score}%</text>
          </g>
        ))}
      </svg>
    </div>
  )
}

// ── Mini sparkline for subject history ──────────────────────────────────────
function MiniLineChart({ data, color }) {
  if (!data || data.length < 2) return null
  const W = 400, H = 60, PAD = 10
  const scores = data.map(t => t.percentage)
  const min = Math.min(...scores), max = Math.max(...scores)
  const range = max - min || 1
  const pts = scores.map((s, i) => ({
    x: PAD + (i / (scores.length - 1)) * (W - 2 * PAD),
    y: H - PAD - ((s - min) / range) * (H - 2 * PAD),
    v: s,
  }))
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 60 }}>
        <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {pts.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="3.5" fill={color} stroke="var(--surface)" strokeWidth="1.5" />
            <text x={p.x} y={p.y - 7} textAnchor="middle" fontSize="9" fill={color} fontFamily="JetBrains Mono" fontWeight="bold">{p.v}%</text>
          </g>
        ))}
      </svg>
    </div>
  )
}

// ── Circle score gauge ──────────────────────────────────────────────────────
function CircleScore({ value, color, size = 70, label = '' }) {
  const r = size / 2 - 6
  const circ = 2 * Math.PI * r
  const dash = (value / 100) * circ
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--border)" strokeWidth="5" />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth="5"
                strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
                strokeDashoffset={circ * 0.25} transform={`rotate(-90 ${size/2} ${size/2})`}
                style={{ filter: `drop-shadow(0 0 5px ${color}66)`, transition: 'stroke-dasharray 0.8s ease' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: size > 60 ? 16 : 13, color, lineHeight: 1 }}>{value}%</span>
        {label && <span style={{ fontFamily: 'Inter', fontSize: 9, color: 'var(--ink-4)', marginTop: 1 }}>{label}</span>}
      </div>
    </div>
  )
}

// ── Empty state ──────────────────────────────────────────────────────────────
function EmptyState() {
  return (
    <div style={{ textAlign: 'center', padding: '60px 20px' }}>
      <div style={{ fontSize: 56, marginBottom: 16 }} className="animate-float">📊</div>
      <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 22, color: 'var(--ink)', marginBottom: 8 }}>No data yet</h2>
      <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)', maxWidth: 360, margin: '0 auto 24px', lineHeight: 1.6 }}>
        Take your first subject test to start tracking your progress, engagement, and improvement areas.
      </p>
      <a href="/tests" className="btn-primary text-sm px-6 py-3 inline-flex">Take First Test →</a>
    </div>
  )
}

// ── "Learn a New Skill" catalog — Start to Learn entry point ────────────
// Filtered to the student's own recommended stream: an Engineering/Science
// student sees SQL & coding, a Commerce student sees business tools, an
// Arts/Humanities student sees writing & communication — not the same list
// for everyone. Framed around starting in Class 9/10, since by the time
// stream-specific competition (entrance exams, portfolios, internships)
// peaks in 11th/12th, an early head start is what separates candidates.
function SkillCatalogSection({ stream, studentClass }) {
  const navigate = useNavigate()
  const copy = SKILL_STREAM_COPY[stream]
  const relevant = SKILL_CATALOG.filter(s => !s.streams || s.streams.includes(stream))

  return (
    <div className="card depth-card p-6">
      <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: 'var(--ink)', marginBottom: 4 }}>🚀 Learn a New Skill</h3>
      <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', marginBottom: copy ? 8 : 16, lineHeight: 1.5 }}>
        Real, hands-on skills you can build inside STRIDON — write actual code/queries and get them checked for real, not just multiple choice.
      </p>
      {copy && (
        <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--primary)', background: 'var(--primary-bg)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', marginBottom: 16, lineHeight: 1.5 }}>
          🎯 Recommended for {copy.name}{studentClass ? ` · ${studentClass}` : ''} — start building these now: {copy.reason}.
        </p>
      )}
      {relevant.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '20px 10px' }}>
          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', marginBottom: 12 }}>
            Complete your stream assessment to see the skills recommended for you.
          </p>
          <button onClick={() => navigate('/questionnaire')} className="btn-primary text-xs px-4 py-2">Take the Assessment →</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {relevant.map(s => (
            <div key={s.id} className="p-4 rounded-xl flex items-center justify-between gap-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-3">
                <div style={{ fontSize: 24 }}>{s.icon}</div>
                <div>
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13.5, color: 'var(--ink)' }}>{s.label}</p>
                  <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)' }}>{s.desc}</p>
                </div>
              </div>
              {s.available ? (
                <button onClick={() => navigate(s.path)} className="btn-primary text-xs px-3 py-2" style={{ flexShrink: 0 }}>Start to Learn →</button>
              ) : (
                <span style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 999, padding: '3px 9px', flexShrink: 0 }}>Coming soon</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
