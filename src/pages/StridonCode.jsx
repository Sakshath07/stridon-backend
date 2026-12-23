// src/pages/StridonCode.jsx — "STRIDON Code": a small VS-Code-like editor
// for learning real, executable skills. First course: SQL, basic to
// advanced (see data/sqlCourse.js). Every exercise runs for real against an
// embedded SQLite database (lib/sqlEngine.js, via sql.js/WASM) — no pattern
// matching, no external API, no cost. Lessons unlock sequentially, like a
// branching roadmap, and progress is saved per-student (lib/skillProgress.js).
import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import CodeMirror from '@uiw/react-codemirror'
import { sql } from '@codemirror/lang-sql'
import { vscodeDark } from '@uiw/codemirror-theme-vscode'
import { useAuth } from '../context/AuthContext'
import { useStreak } from '../context/StreakContext'
import { useTestResults } from '../context/TestResultsContext'
import Navbar from '../components/Navbar'
import Confetti from '../components/Confetti'
import { SQL_SCHEMA_SQL, SQL_LESSONS, SQL_XP_PER_LESSON } from '../data/sqlCourse'
import { checkExercise, createDatabase, runQuery } from '../lib/sqlEngine'
import { subscribeSkillProgress, markLessonComplete } from '../lib/skillProgress'
import { readStoredBackendResult } from '../lib/streamResult'
import { predictStream } from '../lib/mlPredictor'

// STRIDON Code is the Engineering/Science skill path — SQL today, more
// coding skills later (see data/skillCatalog.js's `streams` tags). It's
// gated to the 'stem' recommended stream rather than shown to everyone,
// same as Commerce/Arts get their own stream-appropriate skills in Progress.
export default function StridonCode() {
  const { userProfile } = useAuth()
  const { awardBonusXP } = useStreak()
  const { results: tests } = useTestResults()
  const navigate = useNavigate()

  const [progress, setProgress] = useState(null) // { completedLessons: [] }
  const [lessonId, setLessonId] = useState(SQL_LESSONS[0].id)
  const [exIndex, setExIndex] = useState(0)
  const [query, setQuery] = useState('')
  const [output, setOutput] = useState(null) // { ok, columns, rows, error }
  const [exerciseResults, setExerciseResults] = useState({}) // exId -> 'correct' | 'incorrect'
  const [running, setRunning] = useState(false)
  const [celebrate, setCelebrate] = useState(false)
  const [engineError, setEngineError] = useState('')
  const [phase, setPhase] = useState('learn') // 'learn' | 'practice' — concept first, then hands-on

  useEffect(() => {
    if (!userProfile?.uid) return
    return subscribeSkillProgress(userProfile.uid, 'sql', setProgress, () => setProgress({ completedLessons: [] }))
  }, [userProfile?.uid])

  const streamResult = readStoredBackendResult() || predictStream(userProfile, tests)
  const recommendedStream = streamResult?.recommended || null

  const completed = progress?.completedLessons || []
  const lesson = SQL_LESSONS.find(l => l.id === lessonId)
  const exercise = lesson.exercises[exIndex]

  useEffect(() => { setQuery(''); setOutput(null) }, [lessonId, exIndex])
  useEffect(() => { setPhase('learn') }, [lessonId])

  const lessonIndex = SQL_LESSONS.findIndex(l => l.id === lessonId)
  const lessonUnlocked = (i) => i === 0 || completed.includes(SQL_LESSONS[i - 1].id)
  const allExercisesDone = lesson.exercises.every(e => exerciseResults[`${lesson.id}:${e.id}`] === 'correct')

  function selectLesson(id, idx) {
    if (!lessonUnlocked(idx)) return
    setLessonId(id); setExIndex(0)
  }

  async function runAndCheck() {
    setRunning(true); setEngineError('')
    try {
      const result = await checkExercise(SQL_SCHEMA_SQL, query, exercise.reference)
      if (!result.ok) {
        setOutput({ ok: false, error: result.error })
        return
      }
      setOutput({ ok: true, ...result.studentResult })
      const key = `${lesson.id}:${exercise.id}`
      setExerciseResults(r => ({ ...r, [key]: result.correct ? 'correct' : 'incorrect' }))
      if (result.correct) {
        setCelebrate(true); setTimeout(() => setCelebrate(false), 1000)
        const allDone = lesson.exercises.every(e => e.id === exercise.id || exerciseResults[`${lesson.id}:${e.id}`] === 'correct')
        if (allDone && !completed.includes(lesson.id)) {
          await markLessonComplete(userProfile.uid, 'sql', lesson.id)
          await awardBonusXP(SQL_XP_PER_LESSON)
        }
      }
    } catch (err) {
      setEngineError(err.message || 'Could not start the SQL engine — try refreshing.')
    } finally { setRunning(false) }
  }

  function tryExample() { setQuery(lesson.example.query) }
  function showHint() { setQuery(exercise.hint) }

  const exResultKey = `${lesson.id}:${exercise.id}`
  const exResult = exerciseResults[exResultKey]

  if (recommendedStream && recommendedStream !== 'stem') {
    return (
      <div style={{ minHeight: '100vh', background: '#1e1e1e' }}>
        <Navbar />
        <div style={{ maxWidth: 520, margin: '80px auto', textAlign: 'center', padding: '0 20px' }}>
          <div style={{ fontSize: 44, marginBottom: 14 }}>🗄️</div>
          <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 20, color: '#fff', marginBottom: 10 }}>STRIDON Code is an Engineering/Science skill path</h1>
          <p style={{ fontFamily: 'Inter', fontSize: 13.5, color: '#9ca3af', lineHeight: 1.7, marginBottom: 22 }}>
            SQL and coding skills are recommended for the Engineering/Science stream. Head back to Progress to see the hands-on skills recommended for your stream instead.
          </p>
          <button onClick={() => navigate('/progress')} className="btn-primary text-sm px-5 py-2.5">← Back to Progress</button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#1e1e1e' }}>
      <Navbar />
      <div className="flex" style={{ maxWidth: 1240, margin: '0 auto', minHeight: 'calc(100vh - 56px)' }}>

        {/* Roadmap sidebar */}
        <aside style={{ width: 230, flexShrink: 0, padding: '20px 14px', borderRight: '1px solid #333' }}>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 15, color: '#fff', marginBottom: 4 }}>🧑‍💻 STRIDON Code</p>
          <p style={{ fontFamily: 'Inter', fontSize: 11, color: '#9ca3af', marginBottom: 16 }}>SQL · {completed.length}/{SQL_LESSONS.length} lessons</p>
          <div style={{ position: 'relative', paddingLeft: 4 }}>
            <div style={{ position: 'absolute', left: 15, top: 16, bottom: 16, width: 2, background: '#333' }} />
            {SQL_LESSONS.map((l, i) => {
              const done = completed.includes(l.id)
              const unlocked = lessonUnlocked(i)
              const active = l.id === lessonId
              return (
                <button key={l.id} onClick={() => selectLesson(l.id, i)} disabled={!unlocked} style={{
                  display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left',
                  background: active ? 'rgba(79,110,247,0.15)' : 'none', border: 'none', borderRadius: 8,
                  padding: '8px 6px', cursor: unlocked ? 'pointer' : 'default', marginBottom: 2, position: 'relative',
                }}>
                  <div style={{
                    width: 30, height: 30, borderRadius: '50%', flexShrink: 0, zIndex: 1, fontSize: 13,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: done ? '#16A34A' : unlocked ? '#4F6EF7' : '#333',
                    color: '#fff', opacity: unlocked ? 1 : 0.5,
                  }}>{done ? '✓' : unlocked ? i + 1 : '🔒'}</div>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ fontFamily: 'Inter', fontSize: 12, fontWeight: active ? 700 : 500, color: unlocked ? '#e5e7eb' : '#6b7280', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.title}</p>
                    <p style={{ fontFamily: 'Inter', fontSize: 9.5, color: '#6b7280' }}>{l.level}</p>
                  </div>
                </button>
              )
            })}
          </div>
          <button onClick={() => navigate('/progress')} style={{ marginTop: 20, fontFamily: 'Inter', fontSize: 11, color: '#9ca3af', background: 'none', border: 'none', cursor: 'pointer' }}>← Back to Progress</button>
        </aside>

        {/* Main editor area */}
        <main style={{ flex: 1, padding: '20px 24px', minWidth: 0 }}>
          <div className="flex items-center justify-between flex-wrap gap-2" style={{ marginBottom: 14 }}>
            <div>
              <p style={{ fontFamily: 'Inter', fontSize: 10.5, fontWeight: 700, color: '#4F6EF7', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{lesson.level}</p>
              <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 22, color: '#fff' }}>{lesson.title}</h1>
            </div>
            {allExercisesDone && <span style={{ fontFamily: 'Inter', fontSize: 12, fontWeight: 600, color: '#16A34A', background: 'rgba(22,163,74,0.15)', border: '1px solid rgba(22,163,74,0.35)', borderRadius: 999, padding: '4px 12px' }}>✓ Lesson complete</span>}
          </div>

          {/* Step indicator */}
          <div className="flex items-center gap-2" style={{ marginBottom: 16 }}>
            <span style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 700, color: phase === 'learn' ? '#4F6EF7' : '#16A34A' }}>① Learn the concept</span>
            <span style={{ color: '#444' }}>→</span>
            <span style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 700, color: phase === 'practice' ? '#4F6EF7' : '#6b7280' }}>② Practice hands-on</span>
          </div>

          {phase === 'learn' ? (
            <>
              <p style={{ fontFamily: 'Inter', fontSize: 13.5, color: '#d1d5db', lineHeight: 1.7, marginBottom: 14 }}>{lesson.explain}</p>

              <div style={{ background: '#252526', border: '1px solid #333', borderRadius: 10, padding: 14, marginBottom: 18 }}>
                <div className="flex items-center justify-between" style={{ marginBottom: 6 }}>
                  <span style={{ fontFamily: 'Inter', fontSize: 11, color: '#9ca3af' }}>Example — {lesson.example.label}</span>
                </div>
                <pre style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 12.5, color: '#e5e7eb', margin: 0, whiteSpace: 'pre-wrap' }}>{lesson.example.query}</pre>
              </div>

              <button onClick={() => setPhase('practice')} className="btn-primary text-sm px-5 py-2.5">Start Practice →</button>
            </>
          ) : (
            <>
              <button onClick={() => setPhase('learn')} style={{ fontFamily: 'Inter', fontSize: 11.5, color: '#9ca3af', background: 'none', border: 'none', cursor: 'pointer', marginBottom: 12, display: 'block' }}>← Review the concept</button>

              <div style={{ background: '#252526', border: '1px solid #333', borderRadius: 10, padding: 14, marginBottom: 18 }}>
                <div className="flex items-center justify-between" style={{ marginBottom: 6 }}>
                  <span style={{ fontFamily: 'Inter', fontSize: 11, color: '#9ca3af' }}>Example — {lesson.example.label}</span>
                  <button onClick={tryExample} style={{ fontFamily: 'Inter', fontSize: 11, color: '#4F6EF7', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>Try it →</button>
                </div>
                <pre style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 12.5, color: '#e5e7eb', margin: 0, whiteSpace: 'pre-wrap' }}>{lesson.example.query}</pre>
              </div>

              {/* Exercise tabs */}
              <div className="flex gap-2 flex-wrap" style={{ marginBottom: 12 }}>
                {lesson.exercises.map((e, i) => {
                  const r = exerciseResults[`${lesson.id}:${e.id}`]
                  return (
                    <button key={e.id} onClick={() => setExIndex(i)} style={{
                      fontFamily: 'Inter', fontSize: 12, fontWeight: exIndex === i ? 700 : 400,
                      color: exIndex === i ? '#fff' : '#9ca3af',
                      background: exIndex === i ? '#4F6EF7' : '#2d2d2d', border: 'none', borderRadius: 8, padding: '6px 12px', cursor: 'pointer',
                    }}>{r === 'correct' ? '✓ ' : ''}Exercise {i + 1}</button>
                  )
                })}
              </div>

              <p style={{ fontFamily: 'Inter', fontSize: 14, color: '#fff', marginBottom: 10, lineHeight: 1.6 }}>{exercise.prompt}</p>

              <div style={{ borderRadius: 10, overflow: 'hidden', border: '1px solid #333' }}>
                <CodeMirror
                  value={query}
                  height="140px"
                  theme={vscodeDark}
                  extensions={[sql()]}
                  onChange={setQuery}
                  placeholder="-- write your SQL query here"
                />
              </div>

              <div className="flex items-center gap-2 flex-wrap" style={{ marginTop: 10 }}>
                <button onClick={runAndCheck} disabled={running || !query.trim()} className="btn-primary text-sm px-5 py-2">{running ? 'Running…' : '▶ Run & Check'}</button>
                <button onClick={showHint} style={{ fontFamily: 'Inter', fontSize: 12, color: '#9ca3af', background: 'none', border: '1px solid #333', borderRadius: 8, padding: '7px 12px', cursor: 'pointer' }}>💡 Show hint</button>
                {exResult === 'correct' && <span style={{ fontFamily: 'Inter', fontSize: 12.5, color: '#16A34A', fontWeight: 600 }}>✓ Correct!</span>}
                {exResult === 'incorrect' && <span style={{ fontFamily: 'Inter', fontSize: 12.5, color: '#F59E0B', fontWeight: 600 }}>Not quite — check the results below and try again.</span>}
              </div>

              {engineError && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: '#EF4444', marginTop: 10 }}>{engineError}</p>}
            </>
          )}

          {/* Output */}
          {phase === 'practice' && output && (
            <div style={{ marginTop: 16, background: '#252526', border: '1px solid #333', borderRadius: 10, padding: 14, overflowX: 'auto' }}>
              <p style={{ fontFamily: 'Inter', fontSize: 11, color: '#9ca3af', marginBottom: 8 }}>Output</p>
              {!output.ok ? (
                <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 12.5, color: '#F87171' }}>{output.error}</p>
              ) : output.rows.length === 0 ? (
                <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: '#9ca3af' }}>(0 rows)</p>
              ) : (
                <table style={{ borderCollapse: 'collapse', fontFamily: 'JetBrains Mono, monospace', fontSize: 12 }}>
                  <thead>
                    <tr>{output.columns.map(c => <th key={c} style={{ textAlign: 'left', padding: '4px 12px 4px 0', color: '#9ca3af', borderBottom: '1px solid #333' }}>{c}</th>)}</tr>
                  </thead>
                  <tbody>
                    {output.rows.map((row, i) => (
                      <tr key={i}>{row.map((v, j) => <td key={j} style={{ padding: '4px 12px 4px 0', color: '#e5e7eb' }}>{String(v)}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {allExercisesDone && lessonIndex + 1 < SQL_LESSONS.length && (
            <button onClick={() => selectLesson(SQL_LESSONS[lessonIndex + 1].id, lessonIndex + 1)} className="btn-primary text-sm px-5 py-2.5" style={{ marginTop: 20 }}>
              Next: {SQL_LESSONS[lessonIndex + 1].title} →
            </button>
          )}
          {allExercisesDone && lessonIndex + 1 >= SQL_LESSONS.length && (
            <div className="card p-5" style={{ marginTop: 20, background: 'rgba(22,163,74,0.1)', border: '1px solid rgba(22,163,74,0.3)' }}>
              <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: '#fff' }}>🎉 You've completed the whole SQL course!</p>
            </div>
          )}
        </main>
      </div>
      {celebrate && <Confetti variant="emoji" count={18} />}
    </div>
  )
}
