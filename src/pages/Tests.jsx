// src/pages/Tests.jsx — Adaptive + Proctored MCQ Tests
import React, { useState, useEffect, useRef, useCallback } from 'react'
import { collection, addDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../context/AuthContext'
import { useTestResults } from '../context/TestResultsContext'
import Navbar from '../components/Navbar'
import TiltCard from '../components/TiltCard'
import { selectAdaptiveQuestions, computeScore } from '../data/testQuestions'
import { getSubjectsForBoard, findSubjectMeta, LOCAL_FALLBACK_ID } from '../data/boardSubjects'
import { getCuratedSyllabus } from '../data/curatedSyllabus'
import { useRL } from '../context/RLContext'
import { useBehaviorTracker } from '../lib/behaviorTracker'
import { fetchDynamicQuestions, fetchSyllabus } from '../lib/dynamicQuestions'
import { getSeenHashes, recordSeenHashes } from '../lib/questionHistory'
import Loader from '../components/Loader'

export default function Tests() {
  const { user, userProfile } = useAuth()
  const testResults = useTestResults()
  const [phase, setPhase]         = useState('select')
  const [subject, setSubject]     = useState(null)
  const [chapter, setChapter]     = useState(null)
  const [resultData, setResultData] = useState(null)

  if (phase === 'select')   return <SubjectSelect onStart={s => { setSubject(s); setChapter(null); setPhase('chapters') }} userProfile={userProfile} testResults={testResults} />
  if (phase === 'chapters') return <ChapterSelect subject={subject} userProfile={userProfile} onStart={ch => { setChapter(ch); setPhase('test') }} onBack={() => setPhase('select')} />
  if (phase === 'test')     return <ProctoredTest subject={subject} chapter={chapter} user={user} userProfile={userProfile} testResults={testResults} onFinish={r => { setResultData(r); setPhase('result') }} />
  if (phase === 'result')   return <TestResult result={resultData} onRetry={() => setPhase('select')} />
  return null
}

// ══════════════════════════════════════════════════════════════════════════
// CHAPTER SELECT
// ══════════════════════════════════════════════════════════════════════════
function ChapterSelect({ subject, userProfile, onStart, onBack }) {
  const initial = getCuratedSyllabus(userProfile?.board, userProfile?.class, subject.backendSubject || subject.id, userProfile?.state)
  const [state, setState] = useState({
    loading: false,
    chapters: initial?.chapters || [],
    dynamic: false,
    note: initial?.note || '',
  })
  const [picked, setPicked] = useState(null) // null = All Chapters (Mixed)

  useEffect(() => {
    if (!userProfile?.board || !userProfile?.class) return
    let cancelled = false
    fetchSyllabus(userProfile.board, userProfile.class, subject.backendSubject || subject.id, userProfile.state)
      .then(data => {
        if (cancelled) return
        if (data?.chapters?.length > 0) {
          setState({ loading: false, chapters: data.chapters.filter(Boolean), dynamic: !!data.dynamic, note: data.note || '' })
        }
      })
      .catch(() => {})
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject.id, userProfile?.board, userProfile?.class])

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 py-8">
        <div className="mb-6 animate-slide-up">
          <div className="badge mb-3">📖 Chapter Focus</div>
          <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 26, color: 'var(--ink)', marginBottom: 6 }}>{subject.label} — choose a chapter</h1>
          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)' }}>
            {state.dynamic
              ? `✓ Live from your ${userProfile.board} ${userProfile.class} syllabus`
              : `Reference syllabus for ${userProfile.board}${state.note ? ` — ${state.note}` : ''}`}
          </p>
        </div>

        <div className="space-y-2 mb-6 animate-slide-up stagger-1">
          <button onClick={() => setPicked(null)}
                  className="w-full text-left px-5 py-4 rounded-xl transition-all duration-150"
                  style={{
                    background: picked === null ? 'var(--primary-bg)' : 'var(--surface)',
                    border: `1.5px solid ${picked === null ? 'var(--primary)' : 'var(--border)'}`,
                  }}>
            <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: picked === null ? 'var(--primary)' : 'var(--ink)' }}>🎲 All Chapters (Mixed)</span>
            <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', marginTop: 2 }}>A mix of questions across the whole subject</p>
          </button>

          {state.chapters.map(ch => (
            <button key={ch} onClick={() => setPicked(ch)}
                    className="w-full text-left px-5 py-4 rounded-xl transition-all duration-150"
                    style={{
                      background: picked === ch ? 'var(--primary-bg)' : 'var(--surface)',
                      border: `1.5px solid ${picked === ch ? 'var(--primary)' : 'var(--border)'}`,
                    }}>
              <span style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 14, color: picked === ch ? 'var(--primary)' : 'var(--ink)' }}>{ch}</span>
            </button>
          ))}
        </div>

        <div className="flex gap-3">
          <button onClick={onBack} className="btn-ghost flex-1 py-3">← Back</button>
          <button onClick={() => onStart(picked)} className="btn-primary flex-1 py-3">Continue →</button>
        </div>
      </main>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════
// SUBJECT SELECT
// ══════════════════════════════════════════════════════════════════════════
function SubjectSelect({ onStart, userProfile, testResults }) {
  const { getRecommendation } = useRL()
  const SUBJECTS = getSubjectsForBoard(userProfile?.board, userProfile?.languageSubjects)
  const weakSet = new Set((userProfile?.weakSubjects || []).map(s => s.toLowerCase()))
  const { indexError } = testResults

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-6 animate-slide-up">
          <div className="badge mb-3">🎯 Adaptive Test</div>
          <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 28, color: 'var(--ink)', marginBottom: 6 }}>Subject Tests</h1>
          <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)' }}>
            Questions adapt to your performance · Tab switches and focus loss are monitored
          </p>
        </div>

        {/* Index warning */}
        {indexError && (
          <div className="mb-4 p-4 rounded-xl animate-fade-in" style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)' }}>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 14, color: '#B45309', marginBottom: 4 }}>⏳ Firestore index is being created (1–3 min)</p>
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: '#92400E' }}>
              Test scores are saving correctly. The "Recent Tests" view needs a composite index — run <code style={{ background: 'rgba(0,0,0,0.1)', padding: '1px 4px', borderRadius: 3 }}>firebase deploy --only firestore:indexes</code> or wait for auto-creation. Results will appear shortly.
            </p>
          </div>
        )}

        {/* Proctoring info */}
        <div className="alert-info mb-6 animate-slide-up stagger-1">
          <span>🛡️</span>
          <div>
            <p style={{ fontWeight: 600, marginBottom: 2 }}>Proctored environment</p>
            <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>
              The test runs in full-screen. Tab switches, window blur, and copy attempts are detected and recorded. Violations are saved with your result.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-slide-up stagger-2">
          {SUBJECTS.map(s => {
            const lastScore = testResults.getLastScore(s.id)
            const attempts  = testResults.getSubjectHistory(s.id).length
            const isWeak    = [...weakSet].some(w => s.label.toLowerCase().includes(w))
            const diff      = lastScore === null ? null : lastScore < 50 ? { label: 'Easy mix', color: '#EF4444' } : lastScore < 75 ? { label: 'Medium mix', color: '#F59E0B' } : { label: 'Hard mix', color: '#16A34A' }

            return (
              <TiltCard as="button" key={s.id} onClick={() => onStart(s)}
                      className="card depth-card p-5 text-left transition-colors duration-200 group"
                      style={{ cursor: 'pointer', position: 'relative' }}>
                <div style={{ position: 'absolute', top: 10, right: 10, display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                  {isWeak && <span style={{ background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.3)', color: '#B45309', borderRadius: 6, padding: '2px 7px', fontFamily: 'Inter', fontSize: 9, fontWeight: 700 }}>PRIORITY</span>}
                  {diff   && <span style={{ background: `${diff.color}15`, border: `1px solid ${diff.color}40`, color: diff.color, borderRadius: 6, padding: '2px 7px', fontFamily: 'Inter', fontSize: 9, fontWeight: 700 }}>{diff.label}</span>}
                </div>
                <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4 text-2xl transition-transform duration-200 group-hover:scale-110" style={{ background: s.bg }}>{s.icon}</div>
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)', marginBottom: 4 }}>{s.label}</p>
                <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', marginBottom: 12, lineHeight: 1.4 }}>{s.desc}</p>
                {/* RL Recommendation */}
                {(() => {
                  const rl = getRecommendation?.(s.id, lastScore, null)
                  if (!rl) return null
                  return (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 8, background: 'var(--surface-2)', border: '1px solid var(--border)', marginBottom: 8 }}>
                      <span style={{ fontSize: 13 }}>{rl.icon}</span>
                      <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-3)' }}>{rl.note}</span>
                    </div>
                  )
                })()}
                <div className="flex items-center justify-between">
                  {lastScore !== null
                    ? <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>Last: <strong style={{ color: lastScore>=75?'#16A34A':lastScore>=50?'#F59E0B':'#EF4444' }}>{lastScore}%</strong> · {attempts} attempts</span>
                    : <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>Not attempted</span>
                  }
                  <span style={{ fontFamily: 'DM Sans', fontSize: 13, fontWeight: 600, color: s.color }}>Start →</span>
                </div>
              </TiltCard>
            )
          })}
        </div>
      </main>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════
// PROCTORED TEST SESSION
// ══════════════════════════════════════════════════════════════════════════
function ProctoredTest({ subject, chapter, user, userProfile, testResults, onFinish }) {
  const { setSaveError, refreshNow } = testResults
  const { updateAfterTest, getSubjectRLData, getRecommendation } = useRL()
  const tracker = useBehaviorTracker()
  const lastScore  = testResults.getLastScore(subject.id)
  const seenIds    = testResults.getSeenQuestionIds(subject.id)

  // RLContext's per-subject Q-learning recommendation — previously only
  // rendered as a UI badge (see the "Challenge mode" note on the subject
  // card) with zero influence on which questions actually got served. Now
  // threaded into BOTH question paths below so "adaptive" is real.
  const rlRec = getRecommendation(subject.id, lastScore, getSubjectRLData(subject.id)?.lastEngagement)
  const rlAction = rlRec?.action || null

  // Local static bank is strictly isolated per subject and filtered by chapter
  const [questions, setQuestions] = useState(() => selectAdaptiveQuestions(LOCAL_FALLBACK_ID[subject.id] || subject.id, lastScore, seenIds, rlAction, chapter))
  const TOTAL = questions.length

  // ── Dynamic, syllabus-grounded questions ─────────────────────────────
  // This is now the RELIABLE primary path, not a race the local bank could
  // win: the pre-test screen keeps "Start" disabled while this is loading
  // (see the !ready screen below), so a student can only begin once this
  // has resolved one way or the other — syllabus-grounded when it succeeds,
  // an explicitly-labeled fallback when it doesn't. Previously the local
  // generic bank could be clicked into instantly, before the syllabus fetch
  // had any chance to respond.
  const [questionMeta, setQuestionMeta] = useState({ source: 'local', loading: !!(userProfile?.board && userProfile?.class) })
  const startedRef = useRef(false)
  const servedHashesRef = useRef([]) // dynamic questions actually shown, for questionHistory after submit

  useEffect(() => {
    if (!userProfile?.board || !userProfile?.class) return
    let cancelled = false
    getSeenHashes(user?.uid, subject.id).then(excludeHashes =>
      fetchDynamicQuestions(userProfile.board, userProfile.class, subject.backendSubject || subject.id, 10, {
        excludeHashes, difficultyBias: rlAction, chapter, state: userProfile.state,
      })
    )
      .then(data => {
        if (cancelled || startedRef.current || !data?.questions?.length) return
        setQuestions(data.questions)
        servedHashesRef.current = data.questions.map(q => q.hash).filter(Boolean)
        setQuestionMeta({
          source: 'dynamic', loading: false,
          syllabusDynamic: data.syllabusDynamic,
          syllabusSourceUrl: data.syllabusSourceUrl,
          groundedIn: data.groundedIn,
        })
      })
      .catch(() => { if (!cancelled) setQuestionMeta(m => ({ ...m, loading: false })) })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [current, setCurrent]   = useState(0)
  const [answers, setAnswers]   = useState({})
  const [selected, setSelected] = useState(null)
  const [saving, setSaving]     = useState(false)
  const [ready, setReady]       = useState(false)    // pre-test fullscreen prompt
  const [fullscreenWarning, setFullscreenWarning] = useState(false)

  // ── Behavioral tracking ─────────────────────────────────────────────
  const sessionStart  = useRef(Date.now())
  const qStart        = useRef(Date.now())
  const timings       = useRef({})
  const changeCounts  = useRef({})
  const idleSeconds   = useRef({})
  const lastActivity  = useRef(Date.now())

  // ── Proctoring state ────────────────────────────────────────────────
  const tabSwitches   = useRef(0)
  const blurEvents    = useRef(0)
  const copyAttempts  = useRef(0)
  const fullscreenExits = useRef(0)
  const [violations, setViolations]       = useState([])
  const [warningMsg, setWarningMsg]       = useState('')
  const [showWarning, setShowWarning]     = useState(false)
  const containerRef = useRef(null)

  function addViolation(type, detail) {
    const v = { type, detail, time: new Date().toLocaleTimeString() }
    setViolations(prev => [...prev, v])
    setWarningMsg(detail)
    setShowWarning(true)
    setTimeout(() => setShowWarning(false), 4000)
    console.warn('[STRIDON PROCTOR]', type, detail)
  }

  // ── Proctoring listeners ────────────────────────────────────────────
  useEffect(() => {
    if (!ready) return

    // Tab / visibility change
    const onVis = () => {
      if (document.hidden) {
        tabSwitches.current++
        addViolation('tab_switch', `Tab switch detected (${tabSwitches.current} total)`)
      }
    }

    // Window blur
    const onBlur = () => {
      blurEvents.current++
      addViolation('window_blur', `Window lost focus (${blurEvents.current} total)`)
    }

    // Copy attempt
    const onCopy = (e) => {
      e.preventDefault()
      copyAttempts.current++
      addViolation('copy_attempt', 'Copy/paste attempt blocked')
    }

    // Fullscreen change
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        fullscreenExits.current++
        setFullscreenWarning(true)
        addViolation('fullscreen_exit', `Fullscreen exited (${fullscreenExits.current} total)`)
        setTimeout(() => setFullscreenWarning(false), 3000)
      }
    }

    // Right-click block
    const onCtxMenu = (e) => e.preventDefault()

    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('blur', onBlur)
    document.addEventListener('copy', onCopy)
    document.addEventListener('cut', onCopy)
    document.addEventListener('fullscreenchange', onFsChange)
    document.addEventListener('contextmenu', onCtxMenu)

    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('copy', onCopy)
      document.removeEventListener('cut', onCopy)
      document.removeEventListener('fullscreenchange', onFsChange)
      document.removeEventListener('contextmenu', onCtxMenu)
      // Exit fullscreen when unmounting
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
  }, [ready])

  // ── Idle tracking ───────────────────────────────────────────────────
  useEffect(() => {
    if (!ready) return
    const h = () => { lastActivity.current = Date.now() }
    window.addEventListener('mousemove', h)
    window.addEventListener('keydown', h)
    window.addEventListener('click', h)
    const poll = setInterval(() => {
      if ((Date.now() - lastActivity.current) / 1000 > 5) {
        const qId = questions[current]?.id
        if (qId) idleSeconds.current[qId] = (idleSeconds.current[qId] || 0) + 1
      }
    }, 1000)
    return () => {
      window.removeEventListener('mousemove', h)
      window.removeEventListener('keydown', h)
      window.removeEventListener('click', h)
      clearInterval(poll)
    }
  }, [ready, current])

  useEffect(() => {
    if (ready) { qStart.current = Date.now(); setSelected(answers[questions[current]?.id] || null); if (questions[current]) tracker.onQuestionStart(questions[current].id) }
  }, [current, ready])

  // ── Enter fullscreen ────────────────────────────────────────────────
  async function enterFullscreen() {
    startedRef.current = true
    try {
      await document.documentElement.requestFullscreen()
    } catch (e) {
      console.warn('Fullscreen not available:', e)
    }
    setReady(true)
  }

  function handleSelect(opt) {
    const qId = questions[current].id
    if (answers[qId] && answers[qId] !== opt) changeCounts.current[qId] = (changeCounts.current[qId] || 0) + 1
    setSelected(opt)
    tracker.onOptionSelected(qId, opt)
  }

  function handleNext() {
    if (!selected) return
    const qId = questions[current].id
    timings.current[qId] = Math.round((Date.now() - qStart.current) / 1000)
    const currentQ   = questions[current]
    const isCorrect  = selected === currentQ?.answer
    const difficulty = currentQ?.difficulty || 'medium'
    tracker.onQuestionSubmit(qId, isCorrect, difficulty, current + 1)
    const newAnswers = { ...answers, [qId]: selected }
    setAnswers(newAnswers)
    if (current === TOTAL - 1) submitTest(newAnswers)
    else setCurrent(c => c + 1)
  }

  async function submitTest(finalAnswers) {
    setSaving(true)
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {})

    const score     = computeScore(subject.id, finalAnswers, questions)
    const totalTime = Math.round((Date.now() - sessionStart.current) / 1000)
    const tVals     = Object.values(timings.current)
    const avgTime   = tVals.length > 0 ? Math.round(tVals.reduce((a,b)=>a+b,0)/tVals.length) : 0

    const timeScore   = Math.max(0, 100 - (avgTime / 60) * 60)
    const totalIdle   = Object.values(idleSeconds.current).reduce((a,b)=>a+b,0)
    const idleScore   = Math.max(0, 100 - (totalIdle / Math.max(totalTime, 1)) * 100)
    const totalChg    = Object.values(changeCounts.current).reduce((a,b)=>a+b,0)
    const changeScore = Math.max(0, 100 - totalChg * 5)
    // Deduct for violations
    const violationPenalty = Math.min(30, tabSwitches.current * 5 + blurEvents.current * 3 + fullscreenExits.current * 5)
    const engScore    = Math.max(0, Math.round(timeScore*0.5 + idleScore*0.3 + changeScore*0.2) - violationPenalty)
    const engLevel    = engScore >= 70 ? 'high' : engScore >= 40 ? 'medium' : 'low'

    const diffBreakdown = { easy:{correct:0,total:0}, medium:{correct:0,total:0}, hard:{correct:0,total:0} }
    questions.forEach(q => {
      diffBreakdown[q.difficulty].total++
      if (finalAnswers[q.id] === q.answer) diffBreakdown[q.difficulty].correct++
    })

    const proctoringReport = {
      tabSwitches:     tabSwitches.current,
      blurEvents:      blurEvents.current,
      copyAttempts:    copyAttempts.current,
      fullscreenExits: fullscreenExits.current,
      totalViolations: violations.length,
      violationLog:    violations.slice(0, 20),
    }

    const result = {
      subjectId: subject.id, subjectLabel: subject.label,
      answers: finalAnswers, score: score.correct, total: score.total,
      behaviorSignals: tracker.getSignals(),
      percentage: score.percentage, grade: score.grade,
      timings: timings.current, changeCounts: changeCounts.current,
      idleSeconds: idleSeconds.current, avgResponseTime: avgTime, totalTime,
      engagementScore: engScore, engagementLevel: engLevel,
      diffBreakdown, lastScoreBefore: lastScore,
      adaptiveMode: lastScore===null?'first':lastScore<50?'easy':lastScore<75?'medium':'hard',
      proctoringReport, questions,
    }

    let savedOk = false
    if (user) {
      const saveData = {
        uid:             user.uid,
        subjectId:       result.subjectId,
        subjectLabel:    result.subjectLabel,
        score:           result.score,
        total:           result.total,
        percentage:      result.percentage,
        grade:           result.grade,
        avgResponseTime: result.avgResponseTime   || 0,
        totalTime:       result.totalTime         || 0,
        engagementScore: result.engagementScore   || 0,
        engagementLevel: result.engagementLevel   || 'medium',
        timings:         result.timings           || {},
        behaviorSignals: result.behaviorSignals     || [],
        changeCounts:    result.changeCounts      || {},
        idleSeconds:     result.idleSeconds       || {},
        answers:         result.answers           || {},
        diffBreakdown:   result.diffBreakdown     || {},
        adaptiveMode:    result.adaptiveMode      || 'first',
        questionIds:     questions.map(q => q.id),
        proctoringReport: result.proctoringReport || {},
        createdAt:       serverTimestamp(),
      }
      try {
        const ref = await addDoc(collection(db, 'testResults'), saveData)
        console.log('[STRIDON] ✅ Test saved:', ref.id)
        savedOk = true
        // So a future attempt on this subject excludes what was just shown
        // — only dynamic questions carry a stable `hash`; the local bank's
        // own id-based seenIds mechanism already handles the local path.
        if (questionMeta.source === 'dynamic' && servedHashesRef.current.length) {
          recordSeenHashes(user.uid, subject.id, servedHashesRef.current)
        }
        // Immediately refresh context so Dashboard and Progress update
        if (refreshNow) await refreshNow()
        // Update RL Q-table with this test's results
        if (updateAfterTest) {
          const prevScore = result.lastScoreBefore
          const prevEng   = null // no previous engagement for same subject in this session
          await updateAfterTest(subject.id, prevScore, result.percentage, prevEng, result.engagementScore)
        }
      } catch (err) {
        console.error('[STRIDON] ❌ SAVE FAILED:', err.code, err.message)
        result._saveError = err.code
        result._saveMessage = err.message
        if (setSaveError) setSaveError(err.code)
      }
    }
    result._savedOk = savedOk
    onFinish(result)
  }

  // ── PRE-TEST SCREEN ─────────────────────────────────────────────────
  if (!ready) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <div className="card p-8 w-full max-w-md text-center animate-slide-up">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-5" style={{ background: subject.bg }}>{subject.icon}</div>
          <h2 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 24, color: 'var(--ink)', marginBottom: 4 }}>Ready for {subject.label}?</h2>
          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', marginBottom: 8 }}>
            {TOTAL} adaptive questions · {lastScore !== null ? `Last score: ${lastScore}%` : 'First attempt'}
          </p>
          <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: questionMeta.source === 'dynamic' ? '#16A34A' : 'var(--ink-4)', marginBottom: 12 }}>
            {questionMeta.loading && '⏳ Aligning questions with syllabus… (you can start right away)'}
            {!questionMeta.loading && questionMeta.source === 'dynamic' && (
              <>✓ Grounded in your {userProfile?.board} {userProfile?.class} syllabus{questionMeta.syllabusDynamic ? ' (live)' : ' (reference)'}{chapter ? ` · ${chapter}` : ''}</>
            )}
            {!questionMeta.loading && questionMeta.source === 'local' && userProfile?.board && '✓ Adaptive question bank ready'}
          </p>

          {/* Q-Learning Reinforcement Learning Policy Indicator */}
          <div className="mb-5 p-2.5 rounded-xl text-left" style={{ background: 'rgba(79, 110, 247, 0.08)', border: '1px solid rgba(79, 110, 247, 0.2)' }}>
            <div className="flex items-center gap-2 mb-1">
              <span style={{ fontSize: 13 }}>🧠</span>
              <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 11.5, color: 'var(--primary)', letterSpacing: '0.02em', textTransform: 'uppercase' }}>
                Q-Learning RL Agent Active
              </span>
            </div>
            <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-2)', margin: 0, lineHeight: 1.4 }}>
              {rlRec?.note || 'Adaptive policy balancing question complexity according to your learning curve.'}
            </p>
          </div>

          {/* Rules */}
          <div className="text-left mb-6 space-y-2">
            {[
              { icon: '🖥️', text: 'Test opens in full-screen mode' },
              { icon: '🚫', text: 'Tab switches are detected and recorded' },
              { icon: '⚠️', text: 'Window blur triggers a violation warning' },
              { icon: '📋', text: 'Copy/paste is disabled during the test' },
              { icon: '⏱️', text: 'No time limit — focus on accuracy' },
              { icon: '💾', text: 'Results saved to Firebase automatically' },
            ].map((r, i) => (
              <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <span style={{ fontSize: 16, flexShrink: 0 }}>{r.icon}</span>
                <span style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)' }}>{r.text}</span>
              </div>
            ))}
          </div>

          <button
            onClick={enterFullscreen}
            className="btn-primary w-full py-3 text-sm"
            style={{ cursor: 'pointer' }}
          >
            🛡️ Enter Full-Screen & Begin Test
          </button>
          <button onClick={() => window.history.back()} className="btn-ghost w-full py-2.5 text-sm mt-2">← Go Back</button>
        </div>
      </div>
    )
  }

  if (saving) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
      <div style={{ fontSize: 52 }} className="animate-float">💾</div>
      <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 22, color: 'var(--ink)' }}>Saving to Firebase…</h2>
      <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)' }}>Computing score, engagement, and proctoring report</p>
      <div className="flex gap-2">{[0,1,2].map(i=><div key={i} style={{width:8,height:8,borderRadius:'50%',background:'var(--primary)',animation:`dot 1.2s ${i*0.2}s ease-in-out infinite`}}/>)}</div>
      <style>{`@keyframes dot{0%,80%,100%{transform:scale(.5);opacity:.3}40%{transform:scale(1);opacity:1}}`}</style>
    </div>
  )

  const q        = questions[current]
  const progress = Math.round(((current + (selected?1:0)) / TOTAL) * 100)
  const OPTIONS  = ['A','B','C','D']
  const diffColors = { easy:'#16A34A', medium:'#F59E0B', hard:'#EF4444' }

  return (
    <div ref={containerRef} style={{ minHeight: '100vh', background: 'var(--bg)', userSelect: 'none' }}>

      {/* Violation warning toast */}
      {showWarning && (
        <div className="animate-slide-up" style={{ position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 9999, background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 12, padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 8, boxShadow: '0 4px 20px rgba(239,68,68,0.25)', maxWidth: 380, width: '90%' }}>
          <span style={{ fontSize: 18 }}>⚠️</span>
          <div>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: '#DC2626' }}>Violation Detected</p>
            <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#B91C1C' }}>{warningMsg}</p>
          </div>
        </div>
      )}

      {/* Fullscreen nudge */}
      {fullscreenWarning && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(239,68,68,0.1)', zIndex: 9998, border: '4px solid #EF4444', pointerEvents: 'none' }}>
          <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', background: '#FEF2F2', border: '2px solid #FECACA', borderRadius: 16, padding: '20px 28px', textAlign: 'center' }}>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 18, color: '#DC2626', marginBottom: 6 }}>⛔ Fullscreen exited!</p>
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: '#B91C1C', marginBottom: 12 }}>This has been recorded as a violation.</p>
            <button onClick={() => { document.documentElement.requestFullscreen().catch(()=>{}); setFullscreenWarning(false) }}
                    style={{ background: '#DC2626', color: 'white', border: 'none', borderRadius: 8, padding: '8px 16px', fontFamily: 'DM Sans', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
              Re-enter Fullscreen
            </button>
          </div>
        </div>
      )}

      {/* Top bar */}
      <div style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, zIndex: 100 }}>
        <div className="max-w-2xl mx-auto flex items-center justify-between h-14 px-4 gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center text-lg" style={{ background: subject.bg }}>{subject.icon}</div>
            <div>
              <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)' }}>{subject.label}</p>
              <p style={{ fontFamily: 'Inter', fontSize: 10, color: 'var(--ink-4)' }}>
                Adaptive · {lastScore !== null ? `Last: ${lastScore}%` : 'First attempt'}
              </p>
            </div>
          </div>

          {/* Proctoring status row */}
          <div className="flex items-center gap-2">
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--success-bg)', border: '1px solid var(--success-border)', borderRadius: 999, padding: '3px 8px' }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)', animation: 'pulse 1.5s ease-in-out infinite' }} />
              <span style={{ fontFamily: 'JetBrains Mono', fontSize: 10, color: 'var(--success)', fontWeight: 700 }}>PROCTORED</span>
            </div>
            {violations.length > 0 && (
              <span style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', borderRadius: 999, padding: '3px 8px', fontFamily: 'JetBrains Mono', fontSize: 10, fontWeight: 700 }}>
                ⚠ {violations.length}
              </span>
            )}
            <span style={{ fontFamily: 'JetBrains Mono', fontSize: 12, color: 'var(--ink-3)', fontWeight: 600 }}>{current+1}/{TOTAL}</span>
          </div>
        </div>
        <div className="max-w-2xl mx-auto px-4">
          <div style={{ height: 3, background: 'var(--border)', borderRadius: 99 }}>
            <div style={{ height: 3, borderRadius: 99, width: `${progress}%`, background: `linear-gradient(90deg,${subject.color},#7C3AED)`, transition: 'width 0.4s ease' }} />
          </div>
        </div>
      </div>

      {/* Question */}
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div key={q.id} className="animate-fade-in">
          <div className="flex items-center gap-2 mb-4">
            <span style={{ background: `${diffColors[q.difficulty]}15`, border: `1px solid ${diffColors[q.difficulty]}40`, color: diffColors[q.difficulty], borderRadius: 999, padding: '3px 10px', fontFamily: 'JetBrains Mono', fontSize: 10, fontWeight: 700, textTransform: 'uppercase' }}>{q.difficulty}</span>
            <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>Question {current+1} of {TOTAL}</span>
          </div>

          <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 20, color: 'var(--ink)', lineHeight: 1.4, marginBottom: 24 }}>{q.q}</h2>

          <div className="space-y-3 mb-8">
            {q.options.map((opt, i) => {
              const letter = OPTIONS[i]
              const isSel  = selected === letter
              return (
                <button key={letter} onClick={() => handleSelect(letter)}
                        className="w-full flex items-center gap-4 px-5 py-4 rounded-xl text-left transition-all duration-150"
                        style={{
                          background: isSel ? subject.bg : 'var(--surface)',
                          border: `1.5px solid ${isSel ? subject.color+'88' : 'var(--border)'}`,
                          boxShadow: isSel ? `0 0 0 3px ${subject.color}18` : 'var(--shadow-card)',
                          transform: isSel ? 'translateX(4px)' : 'none',
                        }}
                        onMouseEnter={e => { if(!isSel){e.currentTarget.style.borderColor='var(--border-2)';e.currentTarget.style.background='var(--surface-2)'}}}
                        onMouseLeave={e => { if(!isSel){e.currentTarget.style.borderColor='var(--border)';e.currentTarget.style.background='var(--surface)'}}}>
                  <div style={{ width:36,height:36,borderRadius:'50%',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',background:isSel?subject.color:'var(--surface-2)',border:`2px solid ${isSel?subject.color:'var(--border)'}`,color:isSel?'white':'var(--ink-4)',fontFamily:'DM Sans',fontWeight:700,fontSize:13,transition:'all 0.15s' }}>
                    {isSel?'✓':letter}
                  </div>
                  <span style={{ fontFamily:'Inter',fontSize:14,color:isSel?'var(--ink)':'var(--ink-2)',fontWeight:isSel?500:400,flex:1,lineHeight:1.45 }}>{opt}</span>
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-3">
            <button onClick={() => {if(current>0)setCurrent(c=>c-1)}} disabled={current===0} className="btn-ghost px-5 py-2.5 text-sm disabled:opacity-30">← Back</button>
            <div className="flex-1 flex justify-center gap-1">
              {questions.map((_,i) => <div key={i} style={{ borderRadius:99,transition:'all 0.2s',width:i===current?18:6,height:6,background:i<current?'var(--success)':i===current?subject.color:'var(--border)' }} />)}
            </div>
            <button onClick={handleNext} disabled={!selected} className="btn-primary px-6 py-2.5 text-sm disabled:opacity-40" style={{ background:selected?subject.color:undefined, minWidth:100 }}>
              {current===TOTAL-1?'🎯 Submit':'Next →'}
            </button>
          </div>
        </div>
      </div>
      <style>{`@keyframes pulse{0%,100%{opacity:.5;transform:scale(.8)}50%{opacity:1;transform:scale(1.2)}}`}</style>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════
// TEST RESULT
// ══════════════════════════════════════════════════════════════════════════
function BehaviorInsightsPanel({ signals, subject, userId }) {
  const [analysis, setAnalysis] = React.useState(null)
  const [loading, setLoading]  = React.useState(true)

  React.useEffect(() => {
    if (!signals?.length) { setLoading(false); return }
    const { analyzeBehaviorSession } = require('../lib/behaviorTracker')
    analyzeBehaviorSession(signals, subject, userId)
      .then(r => { setAnalysis(r); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  if (loading) return (
    <div className="card p-5 mb-5" style={{ textAlign:'center' }}>
      <p style={{ fontFamily:'Inter', fontSize:13, color:'var(--ink-3)' }}>⚙️ Analysing your test behaviour…</p>
    </div>
  )
  if (!analysis) return null

  const loadColor = { low:'#16A34A', medium:'#F59E0B', high:'#EF4444' }
  const confColor = { low:'#EF4444', medium:'#F59E0B', high:'#16A34A' }
  const stabColor = { stable:'#16A34A', moderate:'#F59E0B', fluctuating:'#EF4444' }

  return (
    <div className="card depth-card p-6 mb-5" style={{ borderTop:'3px solid #7C3AED' }}>
      <h3 style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:16, color:'var(--ink)', marginBottom:4 }}>🧠 Behavioural Analysis</h3>
      <p style={{ fontFamily:'Inter', fontSize:12, color:'var(--ink-4)', marginBottom:16 }}>How you answered — not just what you got right</p>

      {/* Score pills */}
      <div style={{ display:'flex', flexWrap:'wrap', gap:10, marginBottom:18 }}>
        {[
          { label:'Engagement',   value:`${analysis.engagement_score}/100`,  color:'#7C3AED' },
          { label:'Mastery Est.', value:`${analysis.mastery_estimate}/100`,  color:'#4F6EF7' },
          { label:'Confidence',   value:analysis.confidence_level,           color:confColor[analysis.confidence_level] },
          { label:'Cog. Load',    value:analysis.cognitive_load,             color:loadColor[analysis.cognitive_load]   },
          { label:'Attention',    value:analysis.attention_stability,        color:stabColor[analysis.attention_stability] },
        ].map(p => (
          <div key={p.label} style={{ padding:'6px 14px', borderRadius:999, background:`${p.color}12`, border:`1px solid ${p.color}35` }}>
            <span style={{ fontFamily:'Inter', fontSize:10, color:'var(--ink-4)', display:'block', textTransform:'uppercase', letterSpacing:'0.06em' }}>{p.label}</span>
            <span style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:14, color:p.color, textTransform:'capitalize' }}>{p.value}</span>
          </div>
        ))}
      </div>

      {/* Insights */}
      {analysis.behavioral_insights?.length > 0 && (
        <div style={{ marginBottom:16 }}>
          <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:13, color:'var(--ink)', marginBottom:8 }}>💡 Observations</p>
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {analysis.behavioral_insights.map((ins, i) => (
              <div key={i} style={{ display:'flex', gap:8, padding:'10px 14px', borderRadius:10, background:'var(--surface-2)', border:'1px solid var(--border)' }}>
                <span style={{ color:'var(--primary)', flexShrink:0, marginTop:1 }}>✦</span>
                <p style={{ fontFamily:'Inter', fontSize:13, color:'var(--ink-2)', lineHeight:1.6, margin:0 }}>{ins}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Adaptive action */}
      {analysis.adaptive_action && (
        <div style={{ padding:'12px 16px', borderRadius:12, background:'var(--primary-bg)', border:'1px solid var(--primary-border)', display:'flex', gap:10, alignItems:'flex-start' }}>
          <span style={{ fontSize:20, flexShrink:0 }}>{analysis.adaptive_action.icon}</span>
          <div>
            <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:13, color:'var(--primary)', marginBottom:2 }}>
              Next step: {analysis.adaptive_action.next_difficulty === 'harder' ? 'Level Up' : analysis.adaptive_action.next_difficulty === 'easier' ? 'Consolidate' : 'Continue'}
            </p>
            <p style={{ fontFamily:'Inter', fontSize:13, color:'var(--ink-2)', lineHeight:1.6, margin:0 }}>{analysis.adaptive_action.action}</p>
          </div>
        </div>
      )}
    </div>
  )
}

function TestResult({ result, onRetry }) {
  const [showReview, setShowReview]     = useState(false)
  const [showProctor, setShowProctor]   = useState(false)
  const subject  = findSubjectMeta(result.subjectId)
  const OPTIONS  = ['A','B','C','D']
  const gc = result.grade==='A+'||result.grade==='A'?'#16A34A':result.grade==='B'?'#4F6EF7':result.grade==='C'?'#F59E0B':'#EF4444'
  const ec = result.engagementLevel==='high'?'#16A34A':result.engagementLevel==='medium'?'#F59E0B':'#EF4444'
  const diffColors = { easy:'#16A34A', medium:'#F59E0B', hard:'#EF4444' }
  const pr = result.proctoringReport || {}
  const totalViol = pr.totalViolations || 0
  const improvement = result.lastScoreBefore !== null ? result.percentage - result.lastScoreBefore : null

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 py-8">

        {/* Save status banner */}
        {result._savedOk === false && (
          <div className="mb-4 p-4 rounded-xl animate-fade-in" style={{ background: '#FEF2F2', border: '1px solid #FECACA' }}>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: '#DC2626', marginBottom: 4 }}>
              ❌ Score not saved to Firebase
            </p>
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: '#B91C1C', marginBottom: 8 }}>
              Error: <code style={{ background: 'rgba(0,0,0,0.08)', padding: '1px 6px', borderRadius: 4 }}>{result._saveError}</code> — {result._saveMessage}
            </p>
            <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#B91C1C' }}>
              {result._saveError === 'permission-denied'
                ? '→ You need to deploy Firestore rules. Open your terminal and run: firebase deploy --only firestore'
                : '→ Check your Firebase Console and browser console for details.'
              }
            </p>
          </div>
        )}
        {result._savedOk === true && (
          <div className="mb-4 p-3 rounded-xl animate-fade-in" style={{ background: 'var(--success-bg)', border: '1px solid var(--success-border)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 16 }}>✅</span>
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: '#15803D', fontWeight: 600 }}>Score saved to Firebase successfully</p>
          </div>
        )}

        {/* Score hero */}
        <TiltCard className="card depth-card p-8 mb-5 text-center animate-slide-up" max={5} style={{ borderTop: `4px solid ${gc}` }}>
          <div style={{ fontSize: 52, marginBottom: 8 }}>{result.grade==='A+'||result.grade==='A'?'🎉':result.grade==='B'?'👍':'💪'}</div>
          <h1 style={{ fontFamily:'DM Sans',fontWeight:800,fontSize:36,color:gc,marginBottom:4 }}>{result.grade}</h1>
          <p style={{ fontFamily:'DM Sans',fontWeight:700,fontSize:18,color:'var(--ink)' }}>{result.score}/{result.total} correct · {result.percentage}%</p>
          {improvement !== null && (
            <p style={{ fontFamily:'Inter',fontSize:14,color:improvement>=0?'#16A34A':'#EF4444',marginTop:6,fontWeight:600 }}>
              {improvement>=0?`↑ +${improvement}% vs last attempt`:`↓ ${improvement}% vs last attempt`}
            </p>
          )}
          <p style={{ fontFamily:'Inter',fontSize:12,color:'var(--ink-4)',marginTop:4 }}>
            {result.subjectLabel || subject?.label} · {Math.floor(result.totalTime/60)}m {result.totalTime%60}s · <span style={{textTransform:'capitalize'}}>{result.adaptiveMode} mode</span>
            {totalViol > 0 && <span style={{ color:'#EF4444',marginLeft:8 }}>· ⚠ {totalViol} violation{totalViol!==1?'s':''}</span>}
          </p>
        </TiltCard>

        {/* Stats 3-col */}
        <div className="grid grid-cols-3 gap-3 mb-5 animate-slide-up stagger-1">
          {[
            { label:'Score',      value:`${result.percentage}%`, color:gc,                  sub:`${result.score}/${result.total}` },
            { label:'Engagement', value:result.engagementScore,  color:ec,                  sub:result.engagementLevel },
            { label:'Avg Speed',  value:`${result.avgResponseTime}s`, color:'var(--primary)', sub:'per question' },
          ].map((s,i)=>(
            <TiltCard key={i} className="card depth-card p-4 text-center">
              <p style={{ fontFamily:'Inter',fontSize:10,color:'var(--ink-4)',textTransform:'uppercase',letterSpacing:'0.06em',marginBottom:6,fontWeight:600 }}>{s.label}</p>
              <p style={{ fontFamily:'DM Sans',fontWeight:800,fontSize:22,color:s.color,lineHeight:1 }}>{s.value}</p>
              <p style={{ fontFamily:'Inter',fontSize:11,color:'var(--ink-4)',marginTop:4,textTransform:'capitalize' }}>{s.sub}</p>
            </TiltCard>
          ))}
        </div>

        {/* Difficulty breakdown */}
        {result.diffBreakdown && (
          <div className="card depth-card p-5 mb-4 animate-slide-up stagger-2">
            <p style={{ fontFamily:'DM Sans',fontWeight:700,fontSize:14,color:'var(--ink)',marginBottom:14 }}>📊 Performance by Difficulty</p>
            <div className="space-y-3">
              {Object.entries(result.diffBreakdown).map(([diff,data])=>{
                if(data.total===0)return null
                const pct=Math.round((data.correct/data.total)*100)
                const c=diffColors[diff]
                return(
                  <div key={diff}>
                    <div className="flex justify-between items-center mb-1">
                      <div className="flex items-center gap-2">
                        <span style={{ background:`${c}15`,border:`1px solid ${c}40`,color:c,borderRadius:6,padding:'1px 8px',fontFamily:'JetBrains Mono',fontSize:10,fontWeight:700,textTransform:'uppercase' }}>{diff}</span>
                        <span style={{ fontFamily:'Inter',fontSize:12,color:'var(--ink-4)' }}>{data.correct}/{data.total} correct</span>
                      </div>
                      <span style={{ fontFamily:'DM Sans',fontWeight:700,fontSize:14,color:c }}>{pct}%</span>
                    </div>
                    <div style={{ height:6,borderRadius:99,background:'var(--border)' }}>
                      <div style={{ height:6,borderRadius:99,width:`${pct}%`,background:c,transition:'width 0.8s ease' }}/>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Proctoring report */}
        <div className="card depth-card p-5 mb-4 animate-slide-up stagger-3">
          <button onClick={()=>setShowProctor(r=>!r)} style={{ display:'flex',alignItems:'center',justifyContent:'space-between',width:'100%',background:'none',border:'none',cursor:'pointer' }}>
            <div className="flex items-center gap-2">
              <p style={{ fontFamily:'DM Sans',fontWeight:700,fontSize:14,color:'var(--ink)' }}>🛡️ Proctoring Report</p>
              {totalViol===0
                ? <span style={{ background:'var(--success-bg)',border:'1px solid var(--success-border)',color:'var(--success)',borderRadius:999,padding:'2px 8px',fontFamily:'Inter',fontSize:11,fontWeight:600 }}>✓ Clean</span>
                : <span style={{ background:'var(--error-bg)',border:'1px solid var(--error-border)',color:'var(--error)',borderRadius:999,padding:'2px 8px',fontFamily:'Inter',fontSize:11,fontWeight:600 }}>⚠ {totalViol} violations</span>
              }
            </div>
            <span style={{ color:'var(--ink-3)',transform:showProctor?'rotate(180deg)':'none',transition:'transform 0.2s',fontSize:18 }}>⌃</span>
          </button>

          {showProctor && (
            <div className="mt-4 animate-fade-in">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                {[
                  { label:'Tab Switches',    value:pr.tabSwitches||0,     color:'#F97316' },
                  { label:'Window Blur',     value:pr.blurEvents||0,      color:'#EF4444' },
                  { label:'Copy Attempts',   value:pr.copyAttempts||0,    color:'#7C3AED' },
                  { label:'FS Exits',        value:pr.fullscreenExits||0, color:'#EC4899' },
                ].map((s,i)=>(
                  <div key={i} className="p-3 rounded-xl text-center" style={{ background:'var(--surface-2)',border:'1px solid var(--border)' }}>
                    <p style={{ fontFamily:'DM Sans',fontWeight:800,fontSize:22,color:s.value>0?s.color:'var(--success)' }}>{s.value}</p>
                    <p style={{ fontFamily:'Inter',fontSize:10,color:'var(--ink-4)',marginTop:2 }}>{s.label}</p>
                  </div>
                ))}
              </div>
              {pr.violationLog?.length > 0 && (
                <div style={{ maxHeight:140,overflowY:'auto' }} className="space-y-1">
                  {pr.violationLog.map((v,i)=>(
                    <div key={i} style={{ display:'flex',gap:8,padding:'5px 10px',background:'var(--error-bg)',border:'1px solid var(--error-border)',borderRadius:8 }}>
                      <span style={{ fontFamily:'JetBrains Mono',fontSize:10,color:'var(--error)',flexShrink:0 }}>{v.time}</span>
                      <span style={{ fontFamily:'Inter',fontSize:12,color:'var(--error)' }}>{v.detail}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Q-by-Q tracking */}
        <div className="card depth-card p-5 mb-4 animate-slide-up stagger-4">
          <p style={{ fontFamily:'DM Sans',fontWeight:700,fontSize:14,color:'var(--ink)',marginBottom:12 }}>📋 Per-Question Analytics</p>
          <div className="space-y-2">
            {result.questions.map((q,i)=>{
              const correct=result.answers[q.id]===q.answer
              const time=result.timings[q.id]||0
              const changes=result.changeCounts[q.id]||0
              const idle=result.idleSeconds[q.id]||0
              return(
                <div key={q.id} style={{ display:'flex',alignItems:'center',gap:10,padding:'8px 12px',borderRadius:10,background:'var(--surface-2)',border:'1px solid var(--border)' }}>
                  <div style={{ width:24,height:24,borderRadius:'50%',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700,background:correct?'var(--success-bg)':'var(--error-bg)',color:correct?'var(--success)':'var(--error)',fontFamily:'DM Sans' }}>
                    {correct?'✓':'✗'}
                  </div>
                  <p style={{ fontFamily:'Inter',fontSize:12,color:'var(--ink-2)',flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap' }}>Q{i+1}: {q.q.slice(0,44)}{q.q.length>44?'…':''}</p>
                  <div style={{ display:'flex',gap:6,flexShrink:0,alignItems:'center' }}>
                    <span style={{ fontFamily:'JetBrains Mono',fontSize:10,color:'var(--ink-4)' }}>{time}s</span>
                    <span style={{ background:`${diffColors[q.difficulty]}15`,color:diffColors[q.difficulty],borderRadius:4,padding:'1px 5px',fontFamily:'Inter',fontSize:9,fontWeight:700,textTransform:'uppercase' }}>{q.difficulty[0]}</span>
                    {changes>0&&<span style={{ background:'rgba(245,158,11,0.1)',color:'#F59E0B',borderRadius:4,padding:'1px 5px',fontFamily:'Inter',fontSize:9,fontWeight:700 }}>↺{changes}</span>}
                    {idle>3&&<span style={{ background:'var(--surface)',color:'var(--ink-4)',borderRadius:4,padding:'1px 5px',fontFamily:'Inter',fontSize:9 }}>💤{idle}s</span>}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Answer review */}
        <div className="card depth-card p-5 mb-5">
          <button onClick={()=>setShowReview(r=>!r)} style={{ display:'flex',alignItems:'center',justifyContent:'space-between',width:'100%',background:'none',border:'none',cursor:'pointer' }}>
            <p style={{ fontFamily:'DM Sans',fontWeight:700,fontSize:14,color:'var(--ink)' }}>📖 Review Answers & Explanations</p>
            <span style={{ color:'var(--ink-3)',fontSize:18,transform:showReview?'rotate(180deg)':'none',transition:'transform 0.2s',display:'block' }}>⌃</span>
          </button>
          {showReview&&(
            <div className="mt-4 space-y-5 animate-fade-in">
              {result.questions.map((q,i)=>{
                const userAns=result.answers[q.id]
                const correct=userAns===q.answer
                return(
                  <div key={q.id} style={{ paddingBottom:16,borderBottom:'1px solid var(--border)' }}>
                    <div className="flex items-start gap-2 mb-3">
                      <span style={{ width:20,height:20,borderRadius:4,display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700,background:correct?'var(--success-bg)':'var(--error-bg)',color:correct?'var(--success)':'var(--error)',flexShrink:0,marginTop:2 }}>{correct?'✓':'✗'}</span>
                      <p style={{ fontFamily:'DM Sans',fontWeight:600,fontSize:14,color:'var(--ink)',lineHeight:1.4 }}>Q{i+1}. {q.q}</p>
                    </div>
                    <div className="space-y-1.5 ml-7">
                      {q.options.map((opt,oi)=>{
                        const letter=OPTIONS[oi]
                        const isUser=letter===userAns
                        const isRight=letter===q.answer
                        return(
                          <div key={letter} style={{ display:'flex',alignItems:'center',gap:8,padding:'6px 12px',borderRadius:8,background:isRight?'var(--success-bg)':isUser&&!isRight?'var(--error-bg)':'var(--surface-2)',border:`1px solid ${isRight?'var(--success-border)':isUser&&!isRight?'var(--error-border)':'transparent'}` }}>
                            <span style={{ fontFamily:'DM Sans',fontWeight:700,fontSize:12,color:isRight?'var(--success)':isUser&&!isRight?'var(--error)':'var(--ink-4)',minWidth:18 }}>{letter}.</span>
                            <span style={{ fontFamily:'Inter',fontSize:13,color:isRight?'#15803D':isUser&&!isRight?'var(--error)':'var(--ink-3)',flex:1 }}>{opt}</span>
                            {isRight&&<span style={{ fontSize:11,color:'var(--success)',fontWeight:600,flexShrink:0 }}>✓ Correct</span>}
                            {isUser&&!isRight&&<span style={{ fontSize:11,color:'var(--error)',flexShrink:0 }}>Your answer</span>}
                          </div>
                        )
                      })}
                      <div style={{ background:'var(--primary-bg)',border:'1px solid var(--primary-border)',borderRadius:8,padding:'8px 12px',marginTop:6 }}>
                        <p style={{ fontFamily:'Inter',fontSize:12,color:'var(--primary)' }}><strong>💡 </strong>{q.explanation}</p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <button onClick={onRetry} className="btn-ghost flex-1 py-3">← Choose Subject</button>
          <button onClick={onRetry} className="btn-primary flex-1 py-3">Try Another →</button>
        </div>
      </main>
    </div>
  )
}
