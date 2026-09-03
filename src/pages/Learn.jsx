// src/pages/Learn.jsx — Chapter Tutor: explain a chapter, then clear doubts about it
import { useState, useEffect, useRef, useCallback } from 'react'
import { useAuth } from '../context/AuthContext'
import Navbar from '../components/Navbar'
import TiltCard from '../components/TiltCard'
import Loader from '../components/Loader'
import { getSubjectsForBoard } from '../data/boardSubjects'
import { fetchSyllabus, fetchChapterExplanation } from '../lib/dynamicQuestions'
import { callAIStream, callAI, isAIConfigured } from '../lib/ai'
import { renderMd } from '../lib/markdown'

export default function Learn() {
  const { userProfile } = useAuth()
  const [phase, setPhase]     = useState('subject') // subject -> chapter -> read
  const [subject, setSubject] = useState(null)
  const [chapter, setChapter] = useState(null)

  if (!userProfile?.board || !userProfile?.class) {
    return (
      <div style={{ minHeight: '100vh' }}>
        <Navbar />
        <main className="max-w-2xl mx-auto px-4 py-16 text-center">
          <div style={{ fontSize: 44, marginBottom: 12 }}>📚</div>
          <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 22, color: 'var(--ink)', marginBottom: 8 }}>Set up your profile first</h1>
          <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)' }}>
            The Chapter Tutor is grounded in your actual board and class syllabus — add your board and class in your profile to use it.
          </p>
        </main>
      </div>
    )
  }

  if (phase === 'subject') return <SubjectPicker userProfile={userProfile} onPick={s => { setSubject(s); setPhase('chapter') }} />
  if (phase === 'chapter') return <ChapterPicker subject={subject} userProfile={userProfile} onPick={ch => { setChapter(ch); setPhase('read') }} onBack={() => setPhase('subject')} />
  if (phase === 'read')    return <ChapterReader subject={subject} chapter={chapter} userProfile={userProfile} onBack={() => setPhase('chapter')} />
  return null
}

// ══════════════════════════════════════════════════════════════════════════
// SUBJECT PICKER
// ══════════════════════════════════════════════════════════════════════════
function SubjectPicker({ userProfile, onPick }) {
  const SUBJECTS = getSubjectsForBoard(userProfile?.board, userProfile?.languageSubjects)

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-6 animate-slide-up">
          <div className="badge mb-3">📚 Chapter Tutor</div>
          <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 28, color: 'var(--ink)', marginBottom: 6 }}>Learn a Chapter</h1>
          <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)' }}>
            Pick a subject, then a chapter — get it explained, and ask as many doubts as you need.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-slide-up stagger-1">
          {SUBJECTS.map(s => (
            <TiltCard as="button" key={s.id} onClick={() => onPick(s)}
                    className="card depth-card p-5 text-left transition-colors duration-200 group"
                    style={{ cursor: 'pointer' }}>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4 text-2xl transition-transform duration-200 group-hover:scale-110" style={{ background: s.bg }}>{s.icon}</div>
              <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)', marginBottom: 4 }}>{s.label}</p>
              <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', marginBottom: 12, lineHeight: 1.4 }}>{s.desc}</p>
              <span style={{ fontFamily: 'DM Sans', fontSize: 13, fontWeight: 600, color: s.color }}>Browse chapters →</span>
            </TiltCard>
          ))}
        </div>
      </main>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════
// CHAPTER PICKER
// ══════════════════════════════════════════════════════════════════════════
function ChapterPicker({ subject, userProfile, onPick, onBack }) {
  const [state, setState] = useState({ loading: true, chapters: [], dynamic: false, note: '', error: false })

  useEffect(() => {
    let cancelled = false
    fetchSyllabus(userProfile.board, userProfile.class, subject.backendSubject || subject.id)
      .then(data => {
        if (cancelled) return
        setState({ loading: false, chapters: (data?.chapters || []).filter(Boolean), dynamic: !!data?.dynamic, note: data?.note || '', error: false })
      })
      .catch(() => { if (!cancelled) setState({ loading: false, chapters: [], dynamic: false, note: '', error: true }) })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject.id])

  if (state.loading) return <Loader text={`Loading ${subject.label} chapters…`} />

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 py-8">
        <div className="mb-6 animate-slide-up">
          <div className="badge mb-3">📖 {subject.label}</div>
          <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 26, color: 'var(--ink)', marginBottom: 6 }}>Choose a chapter to learn</h1>
          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)' }}>
            {state.dynamic
              ? `✓ Live from your ${userProfile.board} ${userProfile.class} syllabus`
              : `Reference syllabus for ${userProfile.board}${state.note ? ` — ${state.note}` : ''}`}
          </p>
        </div>

        {state.chapters.length === 0 ? (
          <div className="card p-6 text-center animate-slide-up stagger-1">
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)' }}>
              {state.error ? "Couldn't reach the syllabus service — try again in a moment." : 'No chapter list is available for this subject yet.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2 mb-6 animate-slide-up stagger-1">
            {state.chapters.map(ch => (
              <button key={ch} onClick={() => onPick(ch)}
                      className="w-full text-left px-5 py-4 rounded-xl transition-all duration-150"
                      style={{ background: 'var(--surface)', border: '1.5px solid var(--border)' }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.background = 'var(--primary-bg)' }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--surface)' }}>
                <span style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>{ch}</span>
              </button>
            ))}
          </div>
        )}

        <button onClick={onBack} className="btn-ghost w-full py-3">← Choose a Different Subject</button>
      </main>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════
// CHAPTER READER + DOUBT CHAT
// ══════════════════════════════════════════════════════════════════════════
function buildChapterTutorPrompt(userProfile, subject, chapter, explanation, convo) {
  const name = userProfile?.name?.split(' ')[0] || 'Student'
  const sections = (explanation.sections || []).map(s => `- ${s.heading}: ${s.explanation}`).join('\n')
  const keyTerms = (explanation.keyTerms || []).map(t => `- ${t.term}: ${t.definition}`).join('\n')

  return `You are STRIDON's Chapter Tutor, helping ${name} (Class ${userProfile?.class}, ${userProfile?.board}) understand one specific chapter: "${chapter}" in ${subject.label}.

CHAPTER CONTEXT — already explained to ${name} above this chat, use it as your grounding, don't just repeat it back
Overview: ${explanation.overview}
Key sections:
${sections || '(none)'}
Key terms:
${keyTerms || '(none)'}

HOW TO HELP
- This is focused doubt-clearing about "${chapter}" specifically — not general mentoring or a different subject.
- If ${name} asks something unrelated to this chapter, answer briefly and helpfully anyway (never refuse), but steer back to the chapter.
- Keep answers concise, clear, and exam-appropriate — a few sentences to a short paragraph for most questions. Use a concrete example when it genuinely helps.
- Use **bold** for key terms and bullet points for lists. Skip headers/tables unless the question genuinely needs a multi-part structured answer.
- Never use LaTeX syntax of any kind (no $...$, no \\(...\\), no \\[...\\], no \\times, \\div, \\frac, \\sqrt, \\boxed, \\text{}, or any other backslash command) — this renders as plain text with no math-typesetting support. Write every expression in plain readable text instead, e.g. "a = bq + r", "2^2 x 3 x 5", "the square root of 2", "HCF x LCM = a x b".
- NEVER mention AI, providers, or technical systems — you are simply ${name}'s tutor for this chapter.

CONVERSATION SO FAR
${convo}

Tutor:`
}

function ChapterReader({ subject, chapter, userProfile, onBack }) {
  const [state, setState] = useState({ loading: true, explanation: null, error: null })

  useEffect(() => {
    let cancelled = false
    fetchChapterExplanation(userProfile.board, userProfile.class, subject.backendSubject || subject.id, chapter)
      .then(data => { if (!cancelled) setState({ loading: false, explanation: data, error: null }) })
      .catch(err => { if (!cancelled) setState({ loading: false, explanation: null, error: err.message || 'Failed to load explanation' }) })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject.id, chapter])

  if (state.loading) return <Loader text={`Preparing your ${chapter} explanation… (first time can take up to a minute)`} />

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 py-8">
        <button onClick={onBack} className="btn-ghost px-4 py-2 text-sm mb-4">← {subject.label} Chapters</button>

        <div className="mb-6 animate-slide-up">
          <div className="badge mb-3">{subject.icon} {subject.label}</div>
          <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 26, color: 'var(--ink)' }}>{chapter}</h1>
        </div>

        {state.error && (
          <div className="card p-6 text-center mb-6">
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--error)' }}>Couldn't load this chapter's explanation: {state.error}</p>
          </div>
        )}

        {state.explanation && (
          <div className="space-y-4 mb-6 animate-slide-up stagger-1">
            <div className="card depth-card p-5">
              <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.6 }}>{state.explanation.overview}</p>
            </div>

            {(state.explanation.sections || []).map((s, i) => (
              <div key={i} className="card depth-card p-5">
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: 'var(--ink)', marginBottom: 6 }}>{s.heading}</p>
                <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.65 }}>{s.explanation}</p>
              </div>
            ))}

            {state.explanation.keyTerms?.length > 0 && (
              <div className="card depth-card p-5">
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)', marginBottom: 10 }}>🔑 Key Terms</p>
                <div className="space-y-2">
                  {state.explanation.keyTerms.map((t, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8 }}>
                      <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--primary)', flexShrink: 0 }}>{t.term}:</span>
                      <span style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)' }}>{t.definition}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {state.explanation.examples?.length > 0 && (
              <div className="card depth-card p-5">
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)', marginBottom: 10 }}>💡 Examples</p>
                <div className="space-y-2">
                  {state.explanation.examples.map((ex, i) => (
                    <p key={i} style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.6 }}>• {ex}</p>
                  ))}
                </div>
              </div>
            )}

            {state.explanation.summary && (
              <div className="card depth-card p-5" style={{ borderLeft: '3px solid var(--primary)' }}>
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--primary)', marginBottom: 6 }}>Summary</p>
                <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.6 }}>{state.explanation.summary}</p>
              </div>
            )}
          </div>
        )}

        {state.explanation && (
          <DoubtChat subject={subject} chapter={chapter} userProfile={userProfile} explanation={state.explanation} />
        )}
      </main>
    </div>
  )
}

function DoubtChat({ subject, chapter, userProfile, explanation }) {
  const [messages, setMessages] = useState([])
  const [input, setInput]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState(null)
  const endRef = useRef(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, loading])

  const send = useCallback(async (text) => {
    const userText = (text || input).trim()
    if (!userText || loading) return
    setInput('')
    setError(null)
    const history = [...messages, { role: 'user', text: userText }]
    setMessages(history)
    setLoading(true)

    const convo = history.slice(-8).map(m => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.text}`).join('\n\n')
    const prompt = buildChapterTutorPrompt(userProfile, subject, chapter, explanation, convo)

    let replyIndex = -1
    let started = false
    try {
      await callAIStream(prompt, (fullText) => {
        if (!started) {
          started = true
          setLoading(false)
          setMessages(prev => { replyIndex = prev.length; return [...prev, { role: 'assistant', text: fullText }] })
          return
        }
        setMessages(prev => {
          const next = [...prev]
          if (next[replyIndex]) next[replyIndex] = { ...next[replyIndex], text: fullText }
          return next
        })
      }, 700)
    } catch (streamErr) {
      try {
        const { text: reply } = await callAI(prompt, null, 700, true)
        if (started && replyIndex >= 0) {
          setMessages(prev => { const next = [...prev]; next[replyIndex] = { ...next[replyIndex], text: reply }; return next })
        } else {
          setMessages(prev => [...prev, { role: 'assistant', text: reply }])
        }
      } catch (finalErr) {
        setError(finalErr.message || streamErr.message || 'Could not reach the tutor right now.')
      }
    } finally {
      setLoading(false)
    }
  }, [input, loading, messages, userProfile, subject, chapter, explanation])

  if (!isAIConfigured()) {
    return (
      <div className="card depth-card p-5" style={{ textAlign: 'center' }}>
        <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)' }}>Doubt chat isn't available right now — no AI provider is configured.</p>
      </div>
    )
  }

  return (
    <div className="card depth-card p-5 animate-slide-up stagger-2">
      <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)', marginBottom: 4 }}>💬 Ask a Doubt</p>
      <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', marginBottom: 14 }}>Ask anything about {chapter} — I'll explain it differently, give more examples, or go deeper.</p>

      {messages.length > 0 && (
        <div style={{ maxHeight: 340, overflowY: 'auto', marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 12, paddingRight: 2 }}>
          {messages.map((msg, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: msg.role === 'user' ? 'row-reverse' : 'row' }}>
              <div style={{
                maxWidth: '85%', padding: '10px 14px', borderRadius: msg.role === 'user' ? '14px 3px 14px 14px' : '3px 14px 14px 14px',
                background: msg.role === 'user' ? 'linear-gradient(135deg,#4F6EF7,#7C3AED)' : 'var(--surface-2)',
                border: msg.role === 'user' ? 'none' : '1px solid var(--border)',
                color: msg.role === 'user' ? 'white' : 'var(--ink-2)',
              }}>
                <div style={{ fontFamily: 'Inter', fontSize: 13, lineHeight: 1.6 }} dangerouslySetInnerHTML={{ __html: renderMd(msg.text) }} />
              </div>
            </div>
          ))}
          {loading && (
            <div style={{ display: 'flex' }}>
              <div style={{ padding: '10px 14px', borderRadius: '3px 14px 14px 14px', background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <span style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)' }}>Thinking…</span>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>
      )}

      {error && <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--error)', marginBottom: 10 }}>{error}</p>}

      <div className="flex items-center gap-2">
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
          placeholder="Type your doubt…"
          disabled={loading}
          className="input-field flex-1"
          style={{ margin: 0, borderRadius: 10 }}
        />
        <button onClick={() => send()} disabled={loading || !input.trim()} className="btn-primary px-5 py-2.5 text-sm">
          Ask
        </button>
      </div>
    </div>
  )
}
