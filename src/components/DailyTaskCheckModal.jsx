// src/components/DailyTaskCheckModal.jsx — Phase D of the "syllabus + adaptive
// tests" build: once every daily task is complete, this is the "test
// regarding the completed daily tasks, based on what's in the resource"
// the user asked for. Grounded in the TOPIC of each completed task (its
// syllabus chapter — see dailyTasks.js's buildSyllabusTask), not literal
// video content, per the user's own scope answer. Reuses the exact
// question-generation path Tests.jsx uses (fetchDynamicQuestions, now with
// a `chapter` param — see lib/dynamicQuestions.js), scoped to 2 questions
// per completed academic task.
//
// General (wellness/planning/social) tasks aren't syllabus content, so
// they're excluded from the quiz — there's nothing academic to check.
//
// Scoring feeds lib/confidence.js's updateFromDailyCheck: each source
// task's own questions are scored separately, so a student's confidence
// only moves for the specific subject/skill they actually demonstrated,
// not a blend across everything.

import { useState, useEffect } from 'react'
import { fetchDynamicQuestions } from '../lib/dynamicQuestions'
import { updateFromDailyCheck } from '../lib/confidence'

const QUESTIONS_PER_TASK = 2

export default function DailyTaskCheckModal({ uid, board, classLevel, completedTasks, onClose, onDone }) {
  const [phase, setPhase] = useState('loading') // loading | quiz | scoring | summary | empty | error
  const [questions, setQuestions] = useState([]) // [{...question, sourceSubject, sourceType}]
  const [current, setCurrent] = useState(0)
  const [selected, setSelected] = useState(null)
  const [answers, setAnswers] = useState({})
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState(null)

  const eligibleTasks = completedTasks.filter(t => t.subject && t.subject !== 'General' && t.chapter)

  useEffect(() => {
    if (!eligibleTasks.length) { setPhase('empty'); onDone?.(null); return }
    let cancelled = false
    Promise.all(eligibleTasks.map(t =>
      fetchDynamicQuestions(board, classLevel, t.subject, QUESTIONS_PER_TASK, { chapter: t.chapter })
        .then(data => (data.questions || []).map(q => ({ ...q, sourceSubject: t.subject, sourceType: t.type })))
        .catch(() => []) // one subject failing shouldn't sink the whole check-in
    )).then(groups => {
      if (cancelled) return
      const flat = groups.flat()
      if (!flat.length) { setPhase('empty'); onDone?.(null); return }
      setQuestions(flat)
      setPhase('quiz')
    }).catch(err => {
      if (cancelled) return
      setError(err.message); setPhase('error'); onDone?.(null)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function choose(opt) {
    setSelected(opt)
  }

  async function next() {
    const q = questions[current]
    const finalAnswers = { ...answers, [current]: selected }
    setAnswers(finalAnswers)
    setSelected(null)

    if (current < questions.length - 1) {
      setCurrent(c => c + 1)
      return
    }

    setPhase('scoring')
    // Group by source subject, score each slice independently.
    const bySubject = new Map()
    questions.forEach((q, i) => {
      const key = q.sourceSubject
      if (!bySubject.has(key)) bySubject.set(key, { subject: key, taskType: q.sourceType, correct: 0, total: 0 })
      const g = bySubject.get(key)
      g.total++
      if (finalAnswers[i] === q.answer) g.correct++
    })
    const groups = [...bySubject.values()]
    const results = groups.map(g => ({
      subject: g.subject, taskType: g.taskType, scorePercent: Math.round((g.correct / g.total) * 100),
    }))
    const totalCorrect = groups.reduce((s, g) => s + g.correct, 0)
    try {
      await updateFromDailyCheck(uid, results)
    } catch (err) {
      console.warn('[DailyTaskCheck] confidence update failed:', err.message)
    }
    setSummary({ results, correct: totalCorrect, total: questions.length })
    setPhase('summary')
  }

  // Nothing meaningful to quiz on today (all fallback/General tasks, or a
  // fetch failure) — onDone already fired from the effect above; render
  // nothing rather than blocking on an empty modal.
  if (phase === 'empty' || phase === 'error') return null

  return (
    <div onClick={phase === 'summary' ? undefined : onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={e => e.stopPropagation()} className="card p-6" style={{ maxWidth: 460, width: '100%' }}>
        {phase !== 'summary' && (
          <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 16, color: 'var(--ink)' }}>✅ Daily Task Check</p>
            <button onClick={onClose} style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', background: 'none', border: 'none', cursor: 'pointer' }}>✕</button>
          </div>
        )}

        {(phase === 'loading' || phase === 'scoring') && (
          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', textAlign: 'center', padding: '30px 0' }}>
            {phase === 'loading' ? 'Preparing a few questions on what you just studied…' : 'Scoring…'}
          </p>
        )}

        {phase === 'quiz' && questions[current] && (
          <>
            <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)', marginBottom: 14 }}>
              Question {current + 1} of {questions.length} · {questions[current].sourceSubject}
              {questions[current].topic ? ` · ${questions[current].topic}` : ''}
            </p>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14.5, color: 'var(--ink)', marginBottom: 14, lineHeight: 1.5 }}>{questions[current].q}</p>
            <div className="flex flex-col gap-2" style={{ marginBottom: 16 }}>
              {questions[current].options.map((opt, i) => {
                const label = 'ABCD'[i]
                return (
                  <button
                    key={label}
                    onClick={() => choose(label)}
                    style={{
                      textAlign: 'left', padding: '10px 12px', borderRadius: 10, cursor: 'pointer',
                      fontFamily: 'Inter', fontSize: 12.5,
                      background: selected === label ? '#7C3AED14' : 'var(--surface-2)',
                      border: selected === label ? '1px solid #7C3AED60' : '1px solid var(--border)',
                      color: selected === label ? '#7C3AED' : 'var(--ink-2)',
                    }}
                  ><strong style={{ marginRight: 6 }}>{label}</strong>{opt}</button>
                )
              })}
            </div>
            <button onClick={next} disabled={!selected} className="btn-primary w-full py-2.5 text-sm" style={{ opacity: selected ? 1 : 0.5 }}>
              {current < questions.length - 1 ? 'Next' : 'Finish'}
            </button>
          </>
        )}

        {phase === 'summary' && summary && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 18 }}>
              <div style={{ fontSize: 44, marginBottom: 6 }}>{summary.correct === summary.total ? '🎉' : '👍'}</div>
              <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 18, color: 'var(--ink)' }}>{summary.correct}/{summary.total} correct</p>
              <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>Your confidence in what you studied today just updated.</p>
            </div>
            <div className="space-y-2" style={{ marginBottom: 16 }}>
              {summary.results.map(r => (
                <div key={r.subject} className="flex items-center justify-between p-2.5 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <span style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-2)' }}>{r.subject}</span>
                  <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: r.scorePercent >= 70 ? '#16A34A' : r.scorePercent >= 40 ? '#F59E0B' : '#EF4444' }}>{r.scorePercent}%</span>
                </div>
              ))}
            </div>
            <button onClick={() => onDone?.(summary)} className="btn-primary w-full py-2.5 text-sm">Done</button>
          </>
        )}
      </div>
    </div>
  )
}
