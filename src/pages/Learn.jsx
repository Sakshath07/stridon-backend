// src/pages/Learn.jsx — Chapter Tutor: rich explanation reader + docked corner doubt solver
import { useState, useEffect, useRef, useCallback } from 'react'
import { useAuth } from '../context/AuthContext'
import Navbar from '../components/Navbar'
import TiltCard from '../components/TiltCard'
import Loader from '../components/Loader'
import { getLearnSubjectsForBoard } from '../data/boardSubjects'
import { getCuratedSyllabus } from '../data/curatedSyllabus'
import { fetchSyllabus, fetchChapterExplanation } from '../lib/dynamicQuestions'
import { getChapterMetadata, buildExerciseGroundingText, getVerifiedNcertPdf, getChapterPortalLink } from '../data/chapterExercises'
import { callAIStream, callAI, isAIConfigured } from '../lib/ai'
import { renderMd } from '../lib/markdown'

export default function Learn() {
  const { userProfile } = useAuth()
  const [phase, setPhase]     = useState('subject') // subject -> chapter -> read
  const [subject, setSubject] = useState(null)
  const [chapter, setChapter] = useState(null)
  const [chapterPdfUrl, setChapterPdfUrl] = useState(null)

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
  if (phase === 'chapter') return <ChapterPicker subject={subject} userProfile={userProfile} onPick={(ch, pdfUrl) => { setChapter(ch); setChapterPdfUrl(pdfUrl || null); setPhase('read') }} onBack={() => setPhase('subject')} />
  if (phase === 'read')    return <ChapterReader subject={subject} chapter={chapter} officialPdfUrl={chapterPdfUrl} userProfile={userProfile} onBack={() => setPhase('chapter')} />
  return null
}

// ══════════════════════════════════════════════════════════════════════════
// SUBJECT PICKER
// ══════════════════════════════════════════════════════════════════════════
function SubjectPicker({ userProfile, onPick }) {
  const SUBJECTS = getLearnSubjectsForBoard(userProfile?.board, userProfile?.languageSubjects)

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="mb-6 animate-slide-up">
          <div className="badge mb-3">📚 Chapter Tutor</div>
          <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 28, color: 'var(--ink)', marginBottom: 6 }}>Learn a Chapter</h1>
          <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)' }}>
            Pick a subject, then a chapter — get comprehensive conceptual explanations, official NCERT textbook PDFs, and an instant doubt-clearing chatbot right beside you.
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
  const initial = getCuratedSyllabus(userProfile?.board, userProfile?.class, subject.backendSubject || subject.id, userProfile?.state)
  const [state, setState] = useState({
    loading: false,
    chapters: initial.chapters || [],
    chapterResources: initial.chapterResources || {},
    dynamic: initial.dynamic || false,
    note: initial.note || '',
    error: false,
  })

  useEffect(() => {
    let cancelled = false
    fetchSyllabus(userProfile.board, userProfile.class, subject.backendSubject || subject.id, userProfile.state)
      .then(data => {
        if (cancelled) return
        if (data?.chapters?.length > 0) {
          // Merge verified canonical NCERT PDF URLs for CBSE/State Board
          const resources = { ...(data.chapterResources || {}) }
          ;(data.chapters || []).forEach(ch => {
            const verified = getVerifiedNcertPdf(userProfile.class, subject.backendSubject || subject.label, ch)
            if (verified) resources[ch] = verified
          })

          setState({
            loading: false,
            chapters: (data.chapters || []).filter(Boolean),
            chapterResources: resources,
            dynamic: !!data.dynamic,
            note: data.note || '',
            error: false,
          })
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
          <div className="badge mb-3">{subject.icon} {subject.label}</div>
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
              No chapter list is available for this subject yet.
            </p>
          </div>
        ) : (
          <div className="space-y-2 mb-6 animate-slide-up stagger-1">
            {state.chapters.map(ch => {
              const pdfUrl = state.chapterResources[ch] || getVerifiedNcertPdf(userProfile.class, subject.backendSubject || subject.label, ch)
              return (
                <button key={ch} onClick={() => onPick(ch, pdfUrl)}
                        className="w-full text-left px-5 py-4 rounded-xl transition-all duration-150 flex items-center justify-between"
                        style={{ background: 'var(--surface)', border: '1.5px solid var(--border)' }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.background = 'var(--primary-bg)' }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--surface)' }}>
                  <span style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>{ch}</span>
                  {pdfUrl && (
                    <span className="text-xs px-2 py-0.5 rounded" style={{ background: 'rgba(79, 110, 247, 0.1)', color: 'var(--primary)', fontWeight: 600 }}>
                      NCERT PDF ↗
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}

        <button onClick={onBack} className="btn-ghost w-full py-3">← Choose a Different Subject</button>
      </main>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════
// CHAPTER READER + CORNER DOUBT CHAT
// ══════════════════════════════════════════════════════════════════════════
function buildChapterTutorPrompt(userProfile, subject, chapter, explanation, convo) {
  const name = userProfile?.name?.split(' ')[0] || 'Student'
  const sections = (explanation.sections || []).map(s => `- ${s.heading}: ${s.explanation}`).join('\n')
  const keyTerms = (explanation.keyTerms || []).map(t => `- ${t.term}: ${t.definition}`).join('\n')
  const exerciseGrounding = buildExerciseGroundingText(userProfile?.class, subject.backendSubject || subject.label, chapter)

  return `You are STRIDON's expert Chapter Tutor, helping ${name} (Class ${userProfile?.class}, ${userProfile?.board}) master: "${chapter}" in ${subject.label}.

${exerciseGrounding}

CHAPTER CONTEXT (Pre-grounded concepts):
Overview: ${explanation.overview}
Key Sections:
${sections || '(none)'}
Key Terms:
${keyTerms || '(none)'}

TUTOR GUIDELINES & PROBLEM-SOLVING RULES:
1. EXERCISE SOLVING RULES:
   - When asked to "solve exercise X" (e.g., "solve exercise 1.2", "solve exercise 10.1", "solve exercise 2"):
     a. First verify if Exercise X exists in the chapter inventory above.
     b. IF THE EXERCISE DOES NOT EXIST IN THIS CHAPTER (for example, student asks for Exercise 1.2 while in "Heron's Formula" or asking for an out-of-bounds exercise):
        Politely clarify directly: "Exercise [X] is not part of ${chapter}. This chapter contains [Valid Exercises]." Then offer to solve one of the real exercises.
     c. IF THE EXERCISE EXISTS:
        Provide COMPLETE, QUESTION-BY-QUESTION STEP-BY-STEP NCERT SOLUTIONS:
        - State each Question clearly.
        - Show every calculation, formula used, and substitution step-by-step.
        - Highlight the final Answer.
        - Add a brief "Key Exam Takeaway / Tip".
2. DOUBT SOLVING:
   - Provide intuitive, crystal-clear conceptual explanations with easy-to-understand real-world examples.
   - Never say "I am an AI" or mention technical platforms. You are ${name}'s private personal tutor right beside them in the Learn section.
   - Keep formatting clean: use **bold** for keywords and clean bullet points. Never output raw LaTeX backslash commands (e.g. no \\times, \\frac, \\sqrt); write readable math (e.g. "Area = sqrt(s(s-a)(s-b)(s-c))").

CONVERSATION SO FAR:
${convo}

Tutor:`
}

function ChapterReader({ subject, chapter, officialPdfUrl, userProfile, onBack }) {
  const [state, setState] = useState({ loading: true, explanation: null, error: null })
  const [mobileChatOpen, setMobileChatOpen] = useState(false)
  const chatRef = useRef(null)

  // Verify and resolve 1:1 official NCERT PDF link
  const verifiedPdf = officialPdfUrl || getVerifiedNcertPdf(userProfile.class, subject.backendSubject || subject.label, chapter)
  const chapterMeta = getChapterMetadata(userProfile.class, subject.backendSubject || subject.label, chapter)
  const portalUrl = getChapterPortalLink(userProfile.class, subject.backendSubject || subject.label, chapter)
  const [showEmbeddedPdf, setShowEmbeddedPdf] = useState(false)
  const [activeViewerTab, setActiveViewerTab] = useState('direct') // 'direct' | 'portal' | 'google'

  useEffect(() => {
    let cancelled = false
    fetchChapterExplanation(userProfile.board, userProfile.class, subject.backendSubject || subject.id, chapter, userProfile.state)
      .then(data => { if (!cancelled) setState({ loading: false, explanation: data, error: null }) })
      .catch(err => { if (!cancelled) setState({ loading: false, explanation: null, error: err.message || 'Failed to load explanation' }) })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject.id, chapter])

  if (state.loading) return <Loader text={`Preparing comprehensive explanation for ${chapter}…`} />

  const googleViewerUrl = verifiedPdf ? `https://docs.google.com/viewer?url=${encodeURIComponent(verifiedPdf)}&embedded=true` : null

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Top Breadcrumb & Actions */}
        <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
          <button onClick={onBack} className="btn-ghost px-3 py-1.5 text-xs flex items-center gap-1.5">
            ← Back to {subject.label} Chapters
          </button>
          {verifiedPdf && (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setShowEmbeddedPdf(prev => !prev)}
                className="btn-primary text-xs px-3.5 py-1.5 flex items-center gap-1.5"
                style={{ borderRadius: 8 }}
              >
                <span>{showEmbeddedPdf ? '📖 Hide Embedded Textbook' : '📖 Read Official Textbook'}</span>
              </button>
              {portalUrl && (
                <a href={portalUrl} target="_blank" rel="noreferrer noopener"
                   className="btn-ghost text-xs px-3 py-1.5 flex items-center gap-1 font-semibold"
                   style={{ borderRadius: 8, textDecoration: 'none' }}>
                  <span>NCERT Portal ↗</span>
                </a>
              )}
              <a href={verifiedPdf} target="_blank" rel="noreferrer noopener" referrerPolicy="no-referrer"
                 className="btn-ghost text-xs px-3 py-1.5 flex items-center gap-1"
                 style={{ borderRadius: 8, textDecoration: 'none' }}>
                <span>Direct PDF ↗</span>
              </a>
            </div>
          )}
        </div>

        {/* Embedded NCERT Textbook Access Hub */}
        {showEmbeddedPdf && verifiedPdf && (
          <div className="card depth-card p-5 mb-6 animate-slide-up" style={{ border: '2px solid var(--primary)', background: 'var(--surface)' }}>
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span style={{ fontSize: 20 }}>📖</span>
                <div>
                  <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: 'var(--ink)', margin: 0 }}>
                    Official NCERT Textbook Reader: {chapter}
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="badge" style={{ background: '#16A34A', color: 'white', fontSize: 10 }}>✓ Verified Match</span>
                    {chapterMeta?.chapterNo && (
                      <span className="badge" style={{ background: 'var(--surface-2)', color: 'var(--ink-2)', fontSize: 10 }}>
                        NCERT Chapter {chapterMeta.chapterNo}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {portalUrl && (
                  <a href={portalUrl} target="_blank" rel="noreferrer noopener"
                     className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1 font-semibold"
                     style={{ borderRadius: 8, textDecoration: 'none' }}>
                    <span>🚀 Open NCERT Live Reader ↗</span>
                  </a>
                )}
                <a href={verifiedPdf} target="_blank" rel="noreferrer noopener" referrerPolicy="no-referrer"
                   className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1 font-semibold"
                   style={{ borderRadius: 8, textDecoration: 'none' }}>
                  <span>📥 Download Chapter PDF ↗</span>
                </a>
                <button onClick={() => setShowEmbeddedPdf(false)} className="btn-ghost px-2.5 py-1 text-xs" style={{ borderRadius: 8 }}>
                  ✕ Close Reader
                </button>
              </div>
            </div>

            {/* In-App Reading View Switcher */}
            <div className="flex items-center gap-2 mb-3 border-b pb-2 flex-wrap" style={{ borderColor: 'var(--border)' }}>
              <span style={{ fontSize: 12, color: 'var(--ink-3)', fontWeight: 600 }}>Preview Engine:</span>
              <button
                onClick={() => setActiveViewerTab('direct')}
                className={`text-xs px-2.5 py-1 rounded font-semibold transition-all ${activeViewerTab === 'direct' ? 'bg-primary text-white' : 'btn-ghost'}`}
              >
                Native PDF Engine
              </button>
              {portalUrl && (
                <button
                  onClick={() => setActiveViewerTab('portal')}
                  className={`text-xs px-2.5 py-1 rounded font-semibold transition-all ${activeViewerTab === 'portal' ? 'bg-primary text-white' : 'btn-ghost'}`}
                >
                  NCERT Portal Embed
                </button>
              )}
              <button
                onClick={() => setActiveViewerTab('google')}
                className={`text-xs px-2.5 py-1 rounded font-semibold transition-all ${activeViewerTab === 'google' ? 'bg-primary text-white' : 'btn-ghost'}`}
              >
                Cloud Mirror
              </button>
            </div>

            {/* Notice banner for government CORS / frame protection */}
            <div className="p-3 mb-3 rounded-lg flex items-center justify-between flex-wrap gap-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--ink-2)' }}>
                <span>💡</span>
                <span>
                  <strong>Tip:</strong> If your browser security settings or government network block embedded iframe viewing, tap <strong>"Open NCERT Live Reader ↗"</strong> or <strong>"Download Chapter PDF ↗"</strong> above for direct 100% unrestricted access.
                </span>
              </div>
            </div>

            {/* Embedded Frame */}
            <div style={{ position: 'relative', width: '100%', height: '620px', borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)', background: 'white' }}>
              {activeViewerTab === 'direct' && (
                <iframe
                  src={`${verifiedPdf}#toolbar=1&navpanes=0`}
                  title={`NCERT ${chapter} PDF`}
                  width="100%"
                  height="100%"
                  style={{ border: 'none' }}
                />
              )}
              {activeViewerTab === 'portal' && portalUrl && (
                <iframe
                  src={portalUrl}
                  title={`NCERT ${chapter} Portal`}
                  width="100%"
                  height="100%"
                  style={{ border: 'none' }}
                />
              )}
              {activeViewerTab === 'google' && googleViewerUrl && (
                <iframe
                  src={googleViewerUrl}
                  title={`NCERT ${chapter} Google Viewer`}
                  width="100%"
                  height="100%"
                  style={{ border: 'none' }}
                />
              )}
            </div>
          </div>
        )}

        {/* Responsive Dual-Pane / Docked Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ══════════════════════════════════════════════════════════════════
              LEFT PANE (7 cols on lg, 8 cols on xl): Detailed Chapter Reader
             ══════════════════════════════════════════════════════════════════ */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-5 animate-slide-up">
            {/* Chapter Header Card */}
            <div className="card depth-card p-6">
              <div className="flex items-center gap-2 mb-2">
                <span className="badge">{subject.icon} {subject.label}</span>
                <span className="badge" style={{ background: 'var(--surface-2)', color: 'var(--ink-2)' }}>
                  {userProfile.board} · {userProfile.class}
                </span>
                {chapterMeta?.chapterNo && (
                  <span className="badge" style={{ background: 'rgba(79,110,247,0.1)', color: 'var(--primary)' }}>
                    NCERT Chapter {chapterMeta.chapterNo}
                  </span>
                )}
              </div>
              <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 26, color: 'var(--ink)', marginBottom: 8 }}>
                {chapter}
              </h1>
              {verifiedPdf && (
                <div className="flex items-center gap-3 mt-3 pt-3 flex-wrap" style={{ borderTop: '1px solid var(--border)' }}>
                  <span style={{ fontSize: 13, color: '#16A34A', fontWeight: 600 }}>✓ Verified NCERT Textbook Match:</span>
                  <button onClick={() => setShowEmbeddedPdf(true)}
                          style={{ fontFamily: 'Inter', fontSize: 12.5, fontWeight: 700, color: 'var(--primary)', textDecoration: 'underline', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                    Read {chapter} Textbook Inside Stridon ↗
                  </button>
                  {portalUrl && (
                    <>
                      <span style={{ color: 'var(--border)' }}>|</span>
                      <a href={portalUrl} target="_blank" rel="noreferrer noopener"
                         style={{ fontFamily: 'Inter', fontSize: 12.5, fontWeight: 700, color: 'var(--primary)', textDecoration: 'underline' }}>
                        Open NCERT Live Reader ↗
                      </a>
                    </>
                  )}
                  <span style={{ color: 'var(--border)' }}>|</span>
                  <a href={verifiedPdf} target="_blank" rel="noreferrer noopener" referrerPolicy="no-referrer"
                     style={{ fontFamily: 'Inter', fontSize: 12.5, fontWeight: 600, color: 'var(--ink-3)', textDecoration: 'underline' }}>
                    Download Official PDF ↗
                  </a>
                </div>
              )}
            </div>

            {state.error && (
              <div className="card p-6 text-center">
                <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--error)' }}>
                  Couldn't load this chapter's explanation: {state.error}
                </p>
              </div>
            )}

            {state.explanation && (
              <>
                {/* Conceptual Overview */}
                <div className="card depth-card p-6">
                  <div className="flex items-center gap-2 mb-3">
                    <span style={{ fontSize: 18 }}>💡</span>
                    <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 17, color: 'var(--ink)' }}>
                      Conceptual Overview
                    </h2>
                  </div>
                  <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.7 }}>
                    {state.explanation.overview}
                  </p>
                </div>

                {/* Core Sections */}
                {(state.explanation.sections || []).map((s, i) => (
                  <div key={i} className="card depth-card p-6">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                            style={{ background: 'var(--primary-bg)', color: 'var(--primary)' }}>
                        {i + 1}
                      </span>
                      <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)' }}>
                        {s.heading}
                      </h3>
                    </div>
                    <p style={{ fontFamily: 'Inter', fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.7, marginTop: 6 }}>
                      {s.explanation}
                    </p>
                  </div>
                ))}

                {/* Key Terms */}
                {state.explanation.keyTerms?.length > 0 && (
                  <div className="card depth-card p-6">
                    <div className="flex items-center gap-2 mb-3">
                      <span style={{ fontSize: 18 }}>🔑</span>
                      <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)' }}>
                        Essential Key Terms & Definitions
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {state.explanation.keyTerms.map((t, i) => (
                        <div key={i} className="p-3.5 rounded-xl" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                          <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13.5, color: 'var(--primary)', marginBottom: 2 }}>
                            {t.term}
                          </p>
                          <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.5 }}>
                            {t.definition}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Real-World Understandable Examples */}
                {state.explanation.examples?.length > 0 && (
                  <div className="card depth-card p-6">
                    <div className="flex items-center gap-2 mb-3">
                      <span style={{ fontSize: 18 }}>🌟</span>
                      <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)' }}>
                        Worked Real-World Examples & Applications
                      </h3>
                    </div>
                    <div className="space-y-3">
                      {state.explanation.examples.map((ex, i) => (
                        <div key={i} className="p-4 rounded-xl" style={{ background: 'rgba(22, 163, 74, 0.05)', border: '1px solid rgba(22, 163, 74, 0.2)' }}>
                          <div className="flex items-start gap-2">
                            <span style={{ color: '#16A34A', fontWeight: 700, fontSize: 14 }}>Example {i + 1}:</span>
                            <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.65, margin: 0 }}>
                              {ex}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Chapter Exercises Breakdown Card */}
                {chapterMeta?.exercises?.length > 0 && (
                  <div className="card depth-card p-6">
                    <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <span style={{ fontSize: 18 }}>📝</span>
                        <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)' }}>
                          Official Chapter Exercises
                        </h3>
                      </div>
                      <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>
                        Ask the corner bot to solve any exercise below
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {chapterMeta.exercises.map((exName, i) => (
                        <button
                          key={i}
                          onClick={() => {
                            if (chatRef.current?.triggerPrompt) {
                              chatRef.current.triggerPrompt(`Please solve ${exName} with complete question-by-question detailed steps and clear explanations.`)
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                          style={{ background: 'var(--primary-bg)', color: 'var(--primary)', border: '1px solid rgba(79, 110, 247, 0.2)' }}
                        >
                          ⚡ Solve {exName} →
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Chapter Summary */}
                {state.explanation.summary && (
                  <div className="card depth-card p-6" style={{ borderLeft: '4px solid var(--primary)' }}>
                    <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--primary)', marginBottom: 6 }}>
                      📌 Chapter Summary & Exam Takeaways
                    </p>
                    <p style={{ fontFamily: 'Inter', fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.65 }}>
                      {state.explanation.summary}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* ══════════════════════════════════════════════════════════════════
              RIGHT PANE (5 cols on lg, 4 cols on xl): Sticky Corner Doubt Chat
             ══════════════════════════════════════════════════════════════════ */}
          <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-6 space-y-4">
            <CornerDoubtChat
              ref={chatRef}
              subject={subject}
              chapter={chapter}
              userProfile={userProfile}
              explanation={state.explanation || {}}
              chapterMeta={chapterMeta}
            />
          </div>
        </div>
      </main>
    </div>
  )
}

function CornerDoubtChat({ subject, chapter, userProfile, explanation, chapterMeta, ref }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: `Hello ${userProfile?.name?.split(' ')[0] || 'there'}! I am your dedicated tutor for **${chapter}**. Ask me any doubt, or say **"solve exercise 10.1"** (or any chapter exercise) to get step-by-step solutions right here without leaving this tab!`,
    },
  ])
  const [input, setInput]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState(null)
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const send = useCallback(async (customText) => {
    const userText = (customText || input).trim()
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

  // Expose triggerPrompt to parent component via ref
  if (ref) {
    ref.current = { triggerPrompt: (text) => send(text) }
  }

  if (!isAIConfigured()) {
    return (
      <div className="card depth-card p-5 text-center">
        <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)' }}>
          Doubt solver is offline — configure Gemini / Groq API key in settings.
        </p>
      </div>
    )
  }

  return (
    <div className="card depth-card p-4 rounded-2xl flex flex-col"
         style={{ height: 'calc(100vh - 120px)', maxHeight: 680, minHeight: 480, border: '1.5px solid var(--border)' }}>
      {/* Header */}
      <div className="pb-3 mb-2 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border)' }}>
        <div>
          <div className="flex items-center gap-2">
            <span style={{ fontSize: 15 }}>💬</span>
            <span style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 14, color: 'var(--ink)' }}>
              Instant Doubt Solver
            </span>
            <span className="w-2 h-2 rounded-full" style={{ background: '#16A34A' }} />
          </div>
          <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', margin: 0 }}>
            Knows all exercises & concepts for {chapter}
          </p>
        </div>
      </div>

      {/* Quick Action Exercise Chips */}
      {chapterMeta?.exercises?.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2 no-scrollbar">
          {chapterMeta.exercises.slice(0, 3).map((ex, i) => (
            <button
              key={i}
              onClick={() => send(`Solve ${ex} with step-by-step explanations.`)}
              disabled={loading}
              className="px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink-2)' }}
            >
              Solve {ex}
            </button>
          ))}
          <button
            onClick={() => send(`Explain the most important formulas and exam shortcuts for ${chapter}.`)}
            disabled={loading}
            className="px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink-2)' }}
          >
            Key Formulas
          </button>
        </div>
      )}

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1 mb-3" style={{ fontSize: 13 }}>
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              style={{
                maxWidth: '90%',
                padding: '9px 13px',
                borderRadius: msg.role === 'user' ? '14px 3px 14px 14px' : '3px 14px 14px 14px',
                background: msg.role === 'user' ? 'linear-gradient(135deg, #4F6EF7, #7C3AED)' : 'var(--surface-2)',
                border: msg.role === 'user' ? 'none' : '1px solid var(--border)',
                color: msg.role === 'user' ? '#FFFFFF' : 'var(--ink-2)',
                lineHeight: 1.55,
              }}
            >
              <div dangerouslySetInnerHTML={{ __html: renderMd(msg.text) }} />
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div style={{ padding: '8px 12px', borderRadius: '3px 14px 14px 14px', background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>Solving & explaining…</span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--error)', marginBottom: 6 }}>
          {error}
        </p>
      )}

      {/* Input Field */}
      <div className="flex items-center gap-2 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
          placeholder="Ask a doubt or e.g. 'solve exercise 10.1'…"
          disabled={loading}
          className="input-field flex-1"
          style={{ margin: 0, padding: '9px 12px', fontSize: 13, borderRadius: 10 }}
        />
        <button
          onClick={() => send()}
          disabled={loading || !input.trim()}
          className="btn-primary px-3.5 py-2 text-xs font-semibold"
          style={{ borderRadius: 10 }}
        >
          Ask
        </button>
      </div>
    </div>
  )
}
