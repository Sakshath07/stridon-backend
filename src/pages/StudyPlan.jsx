// src/pages/StudyPlan.jsx — Phase 8: AI-Powered Personalised Study Planner
// Uses Google Gemini API (free) to generate week-by-week study schedule

import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useTestResults } from '../context/TestResultsContext'
import Navbar from '../components/Navbar'

const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']

export default function StudyPlan() {
  const { userProfile } = useAuth()
  const { results: testResults } = useTestResults()
  const [plan, setPlan]           = useState(null)
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState('')
  const [weeks, setWeeks]         = useState(4)
  const [goal, setGoal]           = useState('')
  const [activeWeek, setActiveWeek] = useState(0)

  const apiKey = import.meta.env.VITE_GEMINI_API_KEY

  function buildPrompt() {
    // Compute weak subjects from test results
    const subjectAvg = testResults.reduce((acc, r) => {
      if (!acc[r.subjectLabel]) acc[r.subjectLabel] = { total: 0, count: 0 }
      acc[r.subjectLabel].total += r.percentage
      acc[r.subjectLabel].count++
      return acc
    }, {})
    const weakFromTests = Object.entries(subjectAvg)
      .filter(([_, d]) => (d.total/d.count) < 65)
      .map(([s]) => s)

    const allWeakSubjects = [...new Set([...(userProfile?.weakSubjects||[]), ...weakFromTests])]
    const studyHours = userProfile?.studyHoursPerDay || 2
    const learningStyle = userProfile?.learningStyle || 'visual'

    return `You are creating a personalised ${weeks}-week study plan for a student.

STUDENT PROFILE:
- Name: ${userProfile?.name?.split(' ')[0] || 'Student'}
- Class: ${userProfile?.class || 'Class 10'}, Board: ${userProfile?.board || 'CBSE'}
- Learning style: ${learningStyle}
- Available study time: ${studyHours} hours/day
- Weak subjects (priority): ${allWeakSubjects.join(', ') || 'None identified yet'}
- Strong subjects: ${(userProfile?.favouriteSubjects||[]).join(', ') || 'Not specified'}
- Goal: ${userProfile?.goal || 'Not set'}
- Specific goal for this plan: ${goal || 'General improvement'}

Create a ${weeks}-week study plan. Respond ONLY with valid JSON, no other text, no markdown code blocks.

Format:
{
  "title": "Study Plan Title",
  "summary": "2-sentence summary of the approach",
  "weeks": [
    {
      "week": 1,
      "theme": "Week theme",
      "focus": "Main focus area",
      "days": [
        {
          "day": "Monday",
          "tasks": [
            {
              "subject": "Subject name",
              "topic": "Specific topic",
              "duration": "45 min",
              "type": "practice|revision|reading|exercise",
              "resource": "Specific resource or activity description"
            }
          ],
          "totalHours": 2
        }
      ]
    }
  ],
  "tips": ["Tip 1", "Tip 2", "Tip 3"]
}

Rules:
- Each day should have 2-4 tasks totalling ~${studyHours} hours
- Prioritise weak subjects: give them 60% of study time
- Sunday should be lighter (revision + rest)
- Match resources to learning style: ${learningStyle === 'visual' ? 'diagrams, videos, mind maps' : learningStyle === 'auditory' ? 'podcasts, discussions, recordings' : learningStyle === 'kinesthetic' ? 'practice problems, experiments, exercises' : 'textbook reading, note-taking, summaries'}
- Be specific with topics (e.g. "Quadratic equations — factorisation method" not just "Mathematics")`
  }

  async function generatePlan() {
    setLoading(true)
    setError('')
    setPlan(null)

    try {
      if (!apiKey || apiKey === 'your_gemini_api_key_here') {
        throw new Error('no_key')
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: buildPrompt() }] }],
            generationConfig: { maxOutputTokens: 3000, temperature: 0.6 },
          }),
        }
      )

      const data = await response.json()
      let text = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''

      // Strip markdown code blocks if present
      text = text.replace(/```json\n?/gi, '').replace(/```\n?/g, '').trim()

      const parsed = JSON.parse(text)
      setPlan(parsed)
      setActiveWeek(0)
    } catch (err) {
      if (err.message === 'no_key') {
        setError('Gemini API key not set. Add VITE_GEMINI_API_KEY to your .env file. Get a free key at aistudio.google.com')
      } else if (err instanceof SyntaxError) {
        setError('AI returned invalid format. Please try again.')
      } else {
        setError(`Error: ${err.message}`)
      }
    } finally {
      setLoading(false)
    }
  }

  const TYPE_STYLES = {
    practice:  { color: '#4F6EF7', bg: '#EEF2FF', icon: '✏️' },
    revision:  { color: '#7C3AED', bg: '#F5F3FF', icon: '🔄' },
    reading:   { color: '#EC4899', bg: '#FDF2F8', icon: '📖' },
    exercise:  { color: '#16A34A', bg: '#F0FDF4', icon: '💪' },
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 py-8">

        <div className="mb-6 animate-slide-up">
          <div className="badge mb-3">🧠 Smart Study Planner</div>
          <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 28, color: 'var(--ink)', marginBottom: 4 }}>
            AI Study Planner
          </h1>
          <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)' }}>
            Personalised week-by-week schedule based on your weak subjects, learning style, and study hours
          </p>
        </div>

        {/* Config card */}
        {!plan && (
          <div className="card p-6 mb-6 animate-slide-up stagger-1">
            <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)', marginBottom: 16 }}>
              Configure Your Plan
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="field-label">Number of weeks</label>
                <select value={weeks} onChange={e => setWeeks(Number(e.target.value))} className="input-field">
                  <option value={2}>2 weeks</option>
                  <option value={4}>4 weeks (recommended)</option>
                  <option value={8}>8 weeks</option>
                </select>
              </div>
              <div>
                <label className="field-label">Specific goal for this plan (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Prepare for term exams in 4 weeks"
                  value={goal}
                  onChange={e => setGoal(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>

            {/* Profile summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              {[
                { label: 'Study hours/day', value: `${userProfile?.studyHoursPerDay || 2} hrs` },
                { label: 'Learning style',  value: userProfile?.learningStyle || 'Not set' },
                { label: 'Weak subjects',   value: (userProfile?.weakSubjects || []).length > 0 ? `${(userProfile?.weakSubjects||[]).length} subjects` : 'None set' },
                { label: 'Tests taken',     value: `${testResults.length} tests` },
              ].map(f => (
                <div key={f.label} className="p-3 rounded-xl text-center"
                     style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: 'var(--primary)' }}>{f.value}</p>
                  <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginTop: 2 }}>{f.label}</p>
                </div>
              ))}
            </div>

            {error && <div className="alert-error mb-4"><span>⚠️</span> {error}</div>}

            <button onClick={generatePlan} disabled={loading} className="btn-primary w-full py-3 text-sm">
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <div style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: 'white', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                  Generating your {weeks}-week plan…
                </span>
              ) : `✨ Generate ${weeks}-Week Study Plan`}
            </button>
          </div>
        )}

        {/* Generated plan */}
        {plan && (
          <div className="animate-fade-in">
            {/* Plan header */}
            <div className="card p-6 mb-5" style={{ borderTop: '3px solid var(--primary)' }}>
              <div className="flex items-start justify-between flex-wrap gap-3 mb-3">
                <div>
                  <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 20, color: 'var(--ink)', marginBottom: 4 }}>{plan.title}</h2>
                  <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', lineHeight: 1.6 }}>{plan.summary}</p>
                </div>
                <button onClick={() => setPlan(null)} className="btn-ghost text-sm px-4 py-2">🔄 Regenerate</button>
              </div>
              {plan.tips?.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {plan.tips.map((tip, i) => (
                    <span key={i} style={{ background: 'var(--primary-bg)', border: '1px solid var(--primary-border)', color: 'var(--primary)', borderRadius: 8, padding: '4px 10px', fontFamily: 'Inter', fontSize: 12 }}>💡 {tip}</span>
                  ))}
                </div>
              )}
            </div>

            {/* Week selector */}
            <div className="flex gap-1 mb-5 p-1 rounded-xl w-fit overflow-x-auto" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              {plan.weeks?.map((w, i) => (
                <button key={i} onClick={() => setActiveWeek(i)}
                        style={{
                          fontFamily: 'Inter', fontSize: 13, fontWeight: activeWeek === i ? 600 : 400,
                          color: activeWeek === i ? 'var(--primary)' : 'var(--ink-3)',
                          background: activeWeek === i ? 'var(--surface)' : 'transparent',
                          border: activeWeek === i ? '1px solid var(--primary-border)' : '1px solid transparent',
                          borderRadius: 10, padding: '7px 14px', cursor: 'pointer', transition: 'all 0.15s',
                          whiteSpace: 'nowrap',
                        }}>
                  Week {w.week}
                </button>
              ))}
            </div>

            {/* Active week */}
            {plan.weeks?.[activeWeek] && (
              <div className="animate-fade-in">
                <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                  <div>
                    <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 17, color: 'var(--ink)' }}>{plan.weeks[activeWeek].theme}</h3>
                    <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', marginTop: 2 }}>Focus: {plan.weeks[activeWeek].focus}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  {plan.weeks[activeWeek].days?.map((day, di) => (
                    <div key={di} className="card p-5">
                      <div className="flex items-center justify-between mb-3">
                        <h4 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>{day.day}</h4>
                        <span style={{ fontFamily: 'JetBrains Mono', fontSize: 11, color: 'var(--ink-4)', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 6, padding: '2px 8px' }}>
                          {day.totalHours}h total
                        </span>
                      </div>
                      <div className="space-y-2">
                        {day.tasks?.map((task, ti) => {
                          const ts = TYPE_STYLES[task.type] || TYPE_STYLES.practice
                          return (
                            <div key={ti} className="flex items-start gap-3 p-3 rounded-xl"
                                 style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                              <span style={{ fontSize: 18, flexShrink: 0 }}>{ts.icon}</span>
                              <div style={{ flex: 1 }}>
                                <div className="flex items-center gap-2 flex-wrap mb-1">
                                  <span style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 13, color: 'var(--ink)' }}>{task.subject}</span>
                                  <span style={{ background: ts.bg, color: ts.color, borderRadius: 4, padding: '1px 6px', fontFamily: 'Inter', fontSize: 10, fontWeight: 600 }}>{task.type}</span>
                                  <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>⏱ {task.duration}</span>
                                </div>
                                <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', marginBottom: 2 }}>{task.topic}</p>
                                <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>📌 {task.resource}</p>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}
