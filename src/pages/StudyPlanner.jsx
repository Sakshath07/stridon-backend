// src/pages/StudyPlanner.jsx — Phase 8: AI Study Plan Generator (multi-provider + Offline Fallback)
import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { useTestResults } from '../context/TestResultsContext'
import { useRL } from '../context/RLContext'
import { useStreak } from '../context/StreakContext'
import Confetti from '../components/Confetti'
import Navbar from '../components/Navbar'
import TiltCard from '../components/TiltCard'
import { callAI, isAIConfigured } from '../lib/ai'
// Free, always-working resource links — moved to lib/resourceLinks.js so
// Daily Tasks (src/data/dailyTasks.js) uses the exact same implementation
// instead of a second one. See that file's header comment for why these are
// search links rather than a single AI-picked URL.
import { buildResourceLinks } from '../lib/resourceLinks'

const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']

// ── Fallback plan generator — works entirely offline ──────────────────────────
function generateFallbackPlan(profile, weakSubjects, avgBySubject, studyHours, rlHints = {}) {
  const subjects = weakSubjects.length > 0 ? weakSubjects : ['Mathematics','Science','English']
  const strong = (profile.favourites || []).filter(s => !subjects.includes(s)).slice(0,2)
  const allSubjects = [...subjects, ...strong]
  
  const weekGoal = weakSubjects.length > 0
    ? `Focus on strengthening ${subjects.slice(0,2).join(' and ')} while maintaining ${strong[0] || 'your strengths'}`
    : 'Build a strong foundation across all core subjects'

  const topicBank = {
    'Mathematics':     ['Number Systems & Real Numbers','Polynomials & Factorisation','Linear Equations in Two Variables','Coordinate Geometry Basics','Triangles & Congruence','Quadrilaterals & Properties','Areas of Parallelograms','Circles — Theorems & Proofs','Surface Areas & Volumes','Statistics & Probability'],
    'Science':         ['Matter in Our Surroundings','Atoms and Molecules','Structure of the Atom','Cell — Unit of Life','Tissues & Organ Systems','Motion & Speed','Force and Laws of Motion','Gravitation','Work and Energy','Sound & Waves'],
    'English':         ['Reading Comprehension Strategies','Grammar — Tenses & Modals','Essay Writing Practice','Letter & Email Writing','Poetry Analysis Techniques','Vocabulary Building','Summary & Note-making','Creative Writing Skills','Report Writing','Speech & Debate Preparation'],
    'Social Studies':  ['French Revolution & Democracy','Indian Constitution','Electoral Politics','Working of Institutions','Democratic Rights','Physical Features of India','Drainage Systems','Climate of India','Natural Vegetation & Wildlife','Population Studies'],
    'Computer Science':['Python Basics & Data Types','Control Flow — if/else/loops','Functions & Modules','Lists, Tuples & Dictionaries','String Operations','File Handling','Introduction to OOP','HTML & CSS Basics','Cyber Safety & Ethics','Database Concepts'],
    'Physics':         ['Units and Measurements','Motion in a Straight Line','Laws of Motion','Work, Energy & Power','Mechanical Properties','Thermodynamics Basics','Waves and Oscillations','Electrostatics','Current Electricity','Magnetic Effects'],
    'Chemistry':       ['Basic Concepts of Chemistry','Atomic Structure','Classification of Elements','Chemical Bonding','States of Matter','Chemical Reactions','Acids, Bases & Salts','Carbon Compounds','Metals & Non-metals','Environmental Chemistry'],
    'Biology':         ['Cell Biology & Division','Diversity in Living Organisms','Life Processes','Control and Coordination','Heredity and Evolution','Natural Resources','Ecology & Environment','Human Body Systems','Plant Kingdom','Animal Kingdom'],
  }

  const resourceMap = {
    practice:  ['Khan Academy — Practice exercises', 'NCERT Exemplar problems', 'Previous year question papers'],
    revision:  ['NCERT textbook chapter review', 'Revision notes — key formulas & concepts', 'Mind map creation'],
    reading:   ['NCERT chapter reading', 'Reference book — R.S. Aggarwal / H.C. Verma', 'Online article — Byju\'s / Vedantu'],
    'watch-video': ['Khan Academy video lesson', 'YouTube — Physics Wallah', 'NCERT video solutions'],
    'problem-solving': ['NCERT exercise problems', 'Sample paper practice', 'Word problem worksheet'],
  }

  const types = ['practice', 'revision', 'reading', 'problem-solving', 'watch-video']
  const tips = {
    visual: 'Use colour-coded diagrams and mind maps for each chapter',
    auditory: 'Record yourself explaining concepts and replay while revising',
    reading: 'Summarise each chapter in your own words after reading',
    kinesthetic: 'Solve problems by hand — writing engages muscle memory',
  }

  const days = DAYS.map((day, dayIdx) => {
    const isWeekend = dayIdx >= 5
    const dailyHours = isWeekend ? Math.max(1, studyHours * 0.5) : studyHours
    const sessionCount = Math.max(2, Math.min(4, Math.ceil(dailyHours / 0.75)))
    
    const sessions = []
    for (let i = 0; i < sessionCount; i++) {
      // Rotate through subjects, prioritising weak ones
      const subjIdx = (dayIdx * sessionCount + i) % allSubjects.length
      const subject = allSubjects[subjIdx]
      const topics = topicBank[subject] || topicBank['Mathematics']
      const topicIdx = (dayIdx + i) % topics.length

      // RL bias: if the Q-learning engine has learned this subject needs
      // harder or easier work, steer the session type instead of pure
      // round-robin rotation. suggest_break shortens the session.
      const rl = rlHints[subject]?.action
      let type
      if (rl === 'increase_difficulty') type = ['practice', 'problem-solving'][(dayIdx + i) % 2]
      else if (rl === 'decrease_difficulty' || rl === 'suggest_review') type = ['reading', 'revision'][(dayIdx + i) % 2]
      else type = types[(dayIdx + i) % types.length]

      const resources = resourceMap[type] || resourceMap.practice
      let duration = dailyHours >= 3 ? '45 min' : dailyHours >= 2 ? '40 min' : '30 min'
      if (rl === 'suggest_break') duration = '20 min'

      sessions.push({
        subject,
        topic: topics[topicIdx],
        duration,
        type,
        resource: resources[(dayIdx + i) % resources.length],
        links: buildResourceLinks(subject, topics[topicIdx]),
        tip: i === 0 ? (tips[profile.learningStyle] || tips.visual) : undefined,
        rlNote: rlHints[subject]?.note,
      })
    }

    return {
      day,
      totalHours: dailyHours,
      sessions,
    }
  })

  return { weekGoal, days }
}

function buildPlanPrompt(profile, weakSubjects, avgBySubject, studyHours, goal, rlHints = {}) {
  const subjects = weakSubjects.length > 0 ? weakSubjects : ['Mathematics','Science','English']
  const perfSummary = avgBySubject.map(s => `${s.subject}: ${s.avg}%`).join(', ') || 'No tests taken yet'
  const rlSummary = Object.entries(rlHints).map(([subj, r]) => `${subj} → ${r.action}`).join(', ')
  return `You are an expert academic planner. Generate a realistic 1-week study plan for this student.

STUDENT PROFILE:
- Class: ${profile.class || 'Class 10'}, Board: ${profile.board || 'CBSE'}
- Learning Style: ${profile.learningStyle || 'visual'}
- Daily available study hours: ${studyHours} hours
- Weak subjects (PRIORITY): ${subjects.join(', ')}
- Favourite subjects: ${(profile.favourites || []).join(', ') || 'Not specified'}
- Career goal: ${goal || 'Not specified'}
- Test performance: ${perfSummary}${rlSummary ? `
- Adaptive engine guidance (from this student's actual test history — follow this per subject): ${rlSummary}. "increase_difficulty" → lean toward practice/problem-solving sessions and harder topics. "decrease_difficulty" or "suggest_review" → lean toward reading/revision sessions on foundational topics. "suggest_break" → keep that subject's sessions short (≤20 min).` : ''}

Generate a JSON study plan (respond ONLY with valid JSON, no markdown, no explanation):
{
  "weekGoal": "one motivating sentence for the week",
  "days": [
    {
      "day": "Monday",
      "totalHours": 2,
      "sessions": [
        { "subject": "Mathematics", "topic": "Quadratic Equations", "duration": "45 min", "type": "practice", "resource": "Khan Academy: Quadratic equations", "tip": "Draw the parabola to visualise" }
      ]
    }
  ]
}
Rules:
- Total daily hours MUST match ${studyHours} hours
- Prioritise weak subjects — give them 60% of total time
- Saturday and Sunday can have lighter schedules (50% of weekday hours)
- Each session has a specific topic (not just "study Mathematics")
- Include exactly 7 days (Monday through Sunday)
- type is one of: "practice", "revision", "reading", "problem-solving", "watch-video"
- resource is a specific URL or platform (Khan Academy, NCERT, YouTube, etc.)
- Keep sessions between 30-90 minutes
- Add variety — mix different subjects across the day`
}
const LOADING_STEPS = [
  'Reading your test results…',
  'Spotting your weak subjects…',
  'Matching topics to your syllabus…',
  'Curating free videos & practice links…',
  'Balancing your daily hours…',
  'Polishing your week…',
]

export default function StudyPlanner() {
  const { userProfile } = useAuth()
  const { results: testResults } = useTestResults()
  const { getRecommendation } = useRL()
  const { xp, level } = useStreak()
  const [plan, setPlan]             = useState(null)
  const [loading, setLoading]       = useState(false)
  const [loadingStep, setLoadingStep] = useState(0)
  const [error, setError]           = useState('')
  const [activeDay, setActiveDay]   = useState('Monday')
  const [customHours, setCustomHours] = useState(userProfile?.studyHoursPerDay || 2)
  const [usedFallback, setUsedFallback] = useState(false)
  // Local, purely-visual completion tracking — keyed by "Day-index".
  // Lets the plan feel alive (progress rings, confetti) without needing
  // any backend changes.
  const [completed, setCompleted]   = useState({})
  const [celebrateDay, setCelebrateDay] = useState(null)
  const loadingTimerRef = useRef(null)

  const avgBySubject = Object.entries(
    testResults.reduce((acc, r) => {
      if (!acc[r.subjectLabel]) acc[r.subjectLabel] = []
      acc[r.subjectLabel].push(r.percentage)
      return acc
    }, {})
  ).map(([s, scores]) => ({ subject: s, avg: Math.round(scores.reduce((a,b)=>a+b,0)/scores.length) }))
   .sort((a,b) => a.avg - b.avg)

  const weakSubjects = userProfile?.weakSubjects || []

  // RL-driven per-subject hints: for every subject we have a test score for,
  // ask the existing Q-learning engine (already trained from Tests.jsx
  // outcomes) whether to push harder, ease off, or hold steady. This was
  // previously computed but never surfaced outside the Tests page.
  const rlHints = Object.fromEntries(
    avgBySubject.map(s => [s.subject, getRecommendation?.(s.subject, s.avg, null)]).filter(([, v]) => v)
  )

  function buildProfile() {
    return {
      class: userProfile?.class, board: userProfile?.board,
      learningStyle: userProfile?.learningStyle,
      favourites: userProfile?.favouriteSubjects,
    }
  }

  useEffect(() => {
    if (loading) {
      setLoadingStep(0)
      loadingTimerRef.current = setInterval(() => {
        setLoadingStep(s => Math.min(s + 1, LOADING_STEPS.length - 1))
      }, 850)
    } else {
      clearInterval(loadingTimerRef.current)
    }
    return () => clearInterval(loadingTimerRef.current)
  }, [loading])

  async function generate() {
    setLoading(true); setError(''); setUsedFallback(false); setCompleted({})
    const profile = buildProfile()

    // Try every configured AI provider (Groq → Gemini) before
    // falling back to the offline plan generator below.
    if (isAIConfigured()) {
      try {
        // skipRetry=true: on rate limit, immediately use local fallback instead of waiting 65s
        // jsonMode=true — guarantees a syntactically valid JSON object back,
        // so we don't have to rely on the manual code-fence stripping below.
        const { text } = await callAI(
          buildPlanPrompt(profile, weakSubjects, avgBySubject, customHours, userProfile?.goal, rlHints),
          null, 2048, true, false, true
        )
        // Robust JSON extraction
        let clean = text
        // Remove markdown code blocks
        clean = clean.replace(/```json\s*/gi, '').replace(/```\s*/g, '')
        // Find the JSON object
        const jsonStart = clean.indexOf('{')
        const jsonEnd = clean.lastIndexOf('}')
        if (jsonStart !== -1 && jsonEnd !== -1) {
          clean = clean.slice(jsonStart, jsonEnd + 1)
        }
        const parsed = JSON.parse(clean)
        // Attach real, always-valid resource links client-side — never trust
        // the AI's own "resource" text as a clickable URL.
        if (Array.isArray(parsed.days)) {
          parsed.days.forEach(day => {
            if (Array.isArray(day.sessions)) {
              day.sessions.forEach(session => {
                session.links = buildResourceLinks(session.subject || '', session.topic || '')
              })
            }
          })
        }
        setPlan(parsed)
        setLoading(false)
        return
      } catch (err) {
        // This only happens if EVERY configured provider failed.
        console.warn('[StudyPlanner] All configured providers failed, using offline fallback:', err.message)
        if (err.message === 'NO_API_KEY') {
          // Fall through to fallback
        } else if (err.message === 'INVALID_KEY') {
          setError('invalid_key')
          setLoading(false)
          return
        } else if (err.message === 'NO_BILLING') {
          setError('no_billing')
          setLoading(false)
          return
        }
        // For all other errors, use fallback
      }
    }

    // Fallback: generate plan locally
    try {
      const fallbackPlan = generateFallbackPlan(profile, weakSubjects, avgBySubject, customHours, rlHints)
      setPlan(fallbackPlan)
      setUsedFallback(true)
    } catch (err) {
      setError('Failed to generate plan. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const TYPE_COLORS = {
    practice: { color:'#4F6EF7', bg:'#EEF2FF' },
    revision:  { color:'#7C3AED', bg:'#F5F3FF' },
    reading:   { color:'#EC4899', bg:'#FDF2F8' },
    'problem-solving': { color:'#F97316', bg:'#FFF7ED' },
    'watch-video':     { color:'#EF4444', bg:'#FEF2F2' },
  }
  const today = DAYS[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1]

  function toggleSession(dayName, idx, dayData) {
    const key = `${dayName}-${idx}`
    setCompleted(prev => {
      const next = { ...prev, [key]: !prev[key] }
      // Did completing this session just finish the whole day?
      const total = dayData.sessions?.length || 0
      const doneCount = (dayData.sessions || []).filter((_, i) => next[`${dayName}-${i}`]).length
      if (total > 0 && doneCount === total && !prev[key]) {
        setCelebrateDay(dayName)
        setTimeout(() => setCelebrateDay(null), 1600)
      }
      return next
    })
  }

  // Whole-week progress, for the ring in the goal banner
  const weekStats = (() => {
    if (!plan?.days) return { done: 0, total: 0 }
    let done = 0, total = 0
    plan.days.forEach(d => {
      const n = d.sessions?.length || 0
      total += n
      done += (d.sessions || []).filter((_, i) => completed[`${d.day}-${i}`]).length
    })
    return { done, total }
  })()
  const weekPct = weekStats.total ? Math.round((weekStats.done / weekStats.total) * 100) : 0

  return (
    <div style={{ minHeight:'100vh', background:'var(--bg)', position:'relative', overflow:'hidden' }}>
      <Navbar />

      {/* Confetti burst when a day is fully completed */}
      {celebrateDay && <Confetti variant="emoji" count={28} />}

      <main className="max-w-5xl mx-auto px-4 py-8" style={{ position:'relative' }}>
        <div className="mb-6 animate-slide-up">
          <div className="badge mb-3">🧠 Smart Study Planner</div>
          <h1 style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:28, lineHeight:1.15, marginBottom:6 }}>
            <span style={{ color:'var(--ink)' }}>Personalised </span>
            <span style={{ background:'linear-gradient(135deg,#4F6EF7,#7C3AED)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', backgroundSize:'200% auto', animation:'shimText 4s linear infinite' }}>
              Study Planner
            </span>
          </h1>
          <p style={{ fontFamily:'Inter', fontSize:14, color:'var(--ink-3)' }}>
            AI-generated week-by-week schedule calibrated to your weak subjects, study hours, and learning style — with free resources one tap away.
          </p>
        </div>

        {!plan ? (
          <div className="animate-slide-up stagger-1" style={{
            position:'relative', overflow:'hidden', maxWidth:520, margin:'0 auto',
            borderRadius:24, padding:'2px',
            background:'linear-gradient(135deg,#4F6EF7,#7C3AED,#EC4899)',
            backgroundSize:'200% 200%', animation:'plannerBorderShift 6s ease infinite',
            boxShadow:'0 12px 40px rgba(79,110,247,0.18)',
          }}>
            <div style={{ background:'var(--surface)', borderRadius:22, padding:'36px 32px', position:'relative', overflow:'hidden', textAlign:'center' }}>
              {/* Ambient floating gradient blobs for a bit of "wow" on first load */}
              <div style={{
                position:'absolute', top:-60, right:-60, width:180, height:180, borderRadius:'50%',
                background:'radial-gradient(circle,rgba(79,110,247,.16),transparent 70%)',
                animation:'plannerBlob 7s ease-in-out infinite',
              }} />
              <div style={{
                position:'absolute', bottom:-50, left:-50, width:150, height:150, borderRadius:'50%',
                background:'radial-gradient(circle,rgba(236,72,153,.14),transparent 70%)',
                animation:'plannerBlob 9s ease-in-out infinite reverse',
              }} />

              {!loading ? (
                <>
                  <div style={{
                    width:72, height:72, borderRadius:20, margin:'0 auto 18px', position:'relative',
                    background:'linear-gradient(135deg,#4F6EF7,#7C3AED)',
                    display:'flex', alignItems:'center', justifyContent:'center',
                    fontSize:34, boxShadow:'0 10px 28px rgba(79,110,247,0.35)',
                  }} className="animate-float">📅</div>

                  <h3 style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:22, color:'var(--ink)', marginBottom:8, position:'relative' }}>
                    Generate Your Week Plan
                  </h3>
                  <p style={{ fontFamily:'Inter', fontSize:13, color:'var(--ink-3)', marginBottom:22, lineHeight:1.7, position:'relative' }}>
                    {isAIConfigured()
                      ? 'Your configured AI provider will build a day-by-day schedule prioritising your weak subjects and matching your learning style.'
                      : 'Our smart algorithm will build a day-by-day schedule prioritising your weak subjects and matching your learning style.'}
                  </p>

                  {weakSubjects.length > 0 && (
                    <div style={{ position:'relative', marginBottom:24 }}>
                      <p style={{ fontFamily:'Inter', fontSize:11, fontWeight:700, color:'var(--ink-4)', textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:10 }}>Priority Subjects</p>
                      <div className="flex flex-wrap gap-2 justify-center">
                        {weakSubjects.map((s, i) => {
                          const palette = ['#F97316','#EC4899','#7C3AED','#4F6EF7','#16A34A']
                          const c = palette[i % palette.length]
                          return (
                            <span key={s} style={{
                              background:`${c}14`, border:`1px solid ${c}40`, color:c,
                              borderRadius:999, padding:'5px 14px', fontFamily:'Inter', fontSize:12.5, fontWeight:700,
                              display:'inline-flex', alignItems:'center', gap:5,
                            }} title={rlHints[s]?.note}>
                              <span style={{ width:6, height:6, borderRadius:'50%', background:c, display:'inline-block' }} />
                              {s}
                              {rlHints[s]?.icon && <span style={{ fontSize:11 }}>{rlHints[s].icon}</span>}
                            </span>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  <div className="mb-7 text-left" style={{ position:'relative' }}>
                    <div className="flex items-center justify-between mb-3">
                      <label style={{ fontFamily:'Inter', fontSize:12, fontWeight:700, color:'var(--ink-3)', textTransform:'uppercase', letterSpacing:'0.05em' }}>
                        Study Hours / Day
                      </label>
                      <span style={{
                        fontFamily:'DM Sans', fontWeight:800, fontSize:15, color:'white',
                        background:'linear-gradient(135deg,#4F6EF7,#7C3AED)', borderRadius:10,
                        padding:'3px 12px', boxShadow:'0 3px 10px rgba(79,110,247,0.3)',
                      }}>{customHours} hrs</span>
                    </div>
                    <input type="range" min="1" max="10" step="0.5" value={customHours}
                           onChange={e => setCustomHours(Number(e.target.value))}
                           className="w-full"
                           style={{
                             accentColor:'#7C3AED', height:6, borderRadius:99,
                             background:`linear-gradient(90deg,#4F6EF7 ${((customHours-1)/9)*100}%,var(--border) ${((customHours-1)/9)*100}%)`,
                           }} />
                    <div className="flex justify-between mt-2" style={{ fontFamily:'Inter', fontSize:11, color:'var(--ink-4)' }}>
                      <span>1 hr</span><span>5 hrs</span><span>10 hrs</span>
                    </div>
                  </div>

                  {error === 'invalid_key' && (
                    <div className="alert-error mb-4 text-left" style={{ position:'relative' }}>
                      <span>🔑</span>
                      <div>
                        <p style={{ fontWeight:600, fontSize:13 }}>API key rejected on every configured provider</p>
                        <p style={{ fontSize:12, marginTop:2 }}>Check VITE_GROQ_API_KEY / VITE_GEMINI_API_KEY in your .env — at least one needs to be valid.</p>
                      </div>
                    </div>
                  )}
                  {error === 'no_billing' && (
                    <div className="alert-error mb-4 text-left" style={{ position:'relative' }}>
                      <span>💳</span>
                      <div>
                        <p style={{ fontWeight:600, fontSize:13 }}>Provider requires billing to continue</p>
                        <p style={{ fontSize:12, marginTop:2 }}>Groq and Gemini's standard free tiers don't need billing — double-check VITE_GROQ_API_KEY / VITE_GEMINI_API_KEY in your .env are valid, current keys.</p>
                      </div>
                    </div>
                  )}
                  {error && error !== 'invalid_key' && error !== 'no_billing' && <div className="alert-error mb-4 text-left" style={{ position:'relative' }}><span>⚠</span> {error}</div>}

                  <button onClick={generate} disabled={loading}
                          className="w-full text-sm"
                          style={{
                            position:'relative', border:'none', cursor:'pointer',
                            fontFamily:'Inter', fontWeight:700, color:'white',
                            background:'linear-gradient(135deg,#4F6EF7,#7C3AED)',
                            borderRadius:14, padding:'15px 0',
                            boxShadow:'0 8px 24px rgba(79,110,247,0.35)',
                            transition:'transform .15s ease, box-shadow .15s ease',
                            display:'flex', alignItems:'center', justifyContent:'center', gap:8,
                          }}
                          onMouseEnter={e => { e.currentTarget.style.transform='translateY(-2px)'; e.currentTarget.style.boxShadow='0 12px 30px rgba(79,110,247,0.45)' }}
                          onMouseLeave={e => { e.currentTarget.style.transform='translateY(0)'; e.currentTarget.style.boxShadow='0 8px 24px rgba(79,110,247,0.35)' }}>
                    <span>📅</span> Generate Week Plan
                  </button>
                </>
              ) : (
                <div style={{ position:'relative', padding:'20px 0' }}>
                  <div style={{
                    width:64, height:64, borderRadius:18, margin:'0 auto 18px',
                    background:'linear-gradient(135deg,#4F6EF7,#7C3AED)',
                    display:'flex', alignItems:'center', justifyContent:'center',
                    fontSize:30, boxShadow:'0 10px 28px rgba(79,110,247,0.35)',
                  }} className="animate-float">🧠</div>
                  <p key={loadingStep} style={{
                    fontFamily:'Inter', fontSize:14, fontWeight:600, color:'var(--ink-2)', marginBottom:18,
                    animation:'mFadeSwap .4s ease',
                  }}>
                    {LOADING_STEPS[loadingStep]}
                  </p>
                  <div style={{ height:6, borderRadius:99, background:'var(--border)', overflow:'hidden', maxWidth:280, margin:'0 auto' }}>
                    <div style={{
                      height:'100%', borderRadius:99,
                      background:'linear-gradient(90deg,#4F6EF7,#7C3AED)',
                      width:`${((loadingStep + 1) / LOADING_STEPS.length) * 100}%`,
                      transition:'width .6s ease',
                    }} />
                  </div>
                  <div className="flex justify-center gap-1 mt-4">
                    {LOADING_STEPS.map((_, i) => (
                      <span key={i} style={{
                        width:6, height:6, borderRadius:'50%',
                        background: i <= loadingStep ? 'var(--primary)' : 'var(--border)',
                        transition:'background .3s ease',
                      }} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="animate-fade-in">
            {/* Week goal banner + progress ring */}
            <TiltCard className="card depth-card p-5 mb-5" max={5} style={{ background:'linear-gradient(135deg,var(--primary-bg),rgba(124,58,237,.06))', borderColor:'var(--primary-border)' }}>
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div style={{ flex:1, minWidth:200 }}>
                  <p style={{ fontFamily:'Inter', fontSize:11, fontWeight:600, color:'var(--primary)', textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:4 }}>This Week's Goal</p>
                  <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:16, color:'var(--ink)' }}>"{plan.weekGoal}"</p>
                  {usedFallback && (
                    <p style={{ fontFamily:'Inter', fontSize:11, color:'var(--ink-4)', marginTop:4 }}>
                      ⚡ Generated offline — <button onClick={() => { setPlan(null); setUsedFallback(false) }} style={{ color:'var(--primary)', background:'none', border:'none', cursor:'pointer', fontFamily:'Inter', fontSize:11, textDecoration:'underline' }}>try with AI</button>
                    </p>
                  )}
                </div>

                {/* Circular week-completion ring */}
                <div style={{ display:'flex', alignItems:'center', gap:14 }}>
                  <div style={{ position:'relative', width:52, height:52 }}>
                    <svg width="52" height="52" viewBox="0 0 52 52" style={{ transform:'rotate(-90deg)' }}>
                      <circle cx="26" cy="26" r="22" fill="none" stroke="var(--border)" strokeWidth="5" />
                      <circle cx="26" cy="26" r="22" fill="none" stroke="var(--primary)" strokeWidth="5"
                              strokeDasharray={2 * Math.PI * 22}
                              strokeDashoffset={2 * Math.PI * 22 * (1 - weekPct / 100)}
                              strokeLinecap="round"
                              style={{ transition:'stroke-dashoffset .6s ease' }} />
                    </svg>
                    <span style={{
                      position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center',
                      fontFamily:'DM Sans', fontWeight:800, fontSize:12, color:'var(--primary)',
                    }}>{weekPct}%</span>
                  </div>
                  <button onClick={() => { setPlan(null); setUsedFallback(false) }} className="btn-ghost text-xs px-3 py-2">🔄 Regenerate</button>
                </div>
              </div>
            </TiltCard>

            {/* Day tabs */}
            <div className="flex gap-1 mb-5 overflow-x-auto pb-1">
              {DAYS.map(day => {
                const dayData = plan.days?.find(d => d.day === day)
                const isToday = day === today
                const total = dayData?.sessions?.length || 0
                const done = dayData ? (dayData.sessions || []).filter((_, i) => completed[`${day}-${i}`]).length : 0
                const dayDone = total > 0 && done === total
                return (
                  <button key={day} onClick={() => setActiveDay(day)}
                          style={{
                            fontFamily:'Inter', fontSize:12, fontWeight:activeDay===day?600:400,
                            color:activeDay===day?'var(--primary)':isToday?'#F97316':'var(--ink-3)',
                            background:activeDay===day?'var(--primary-bg)':isToday?'rgba(249,115,22,.06)':'var(--surface-2)',
                            border:activeDay===day?'1px solid var(--primary-border)':isToday?'1px solid rgba(249,115,22,.3)':'1px solid var(--border)',
                            borderRadius:10, padding:'6px 12px', cursor:'pointer', transition:'all .15s', flexShrink:0,
                            position:'relative',
                          }}>
                    {dayDone && <span style={{ position:'absolute', top:-4, right:-4, fontSize:11 }}>✅</span>}
                    {day.slice(0,3)}{isToday?' ●':''}
                    {dayData && <span style={{ display:'block', fontSize:10, color:'var(--ink-4)', marginTop:1 }}>{dayData.totalHours}h</span>}
                  </button>
                )
              })}
            </div>

            {/* Active day sessions */}
            {(() => {
              const dayData = plan.days?.find(d => d.day === activeDay)
              if (!dayData) return <p style={{ fontFamily:'Inter', fontSize:14, color:'var(--ink-4)', textAlign:'center', padding:40 }}>No data for {activeDay}</p>
              const totalS = dayData.sessions?.length || 0
              const doneS  = (dayData.sessions || []).filter((_, i) => completed[`${activeDay}-${i}`]).length
              return (
                <div key={activeDay} className="space-y-3" style={{ animation:'dayFade .3s ease' }}>
                  <div className="flex items-center justify-between mb-2">
                    <h3 style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:18, color:'var(--ink)' }}>{activeDay}</h3>
                    <span style={{ fontFamily:'Inter', fontSize:13, color:'var(--ink-3)' }}>
                      {dayData.totalHours} hrs · {doneS}/{totalS} done
                    </span>
                  </div>
                  {dayData.sessions?.map((session, i) => {
                    const tc = TYPE_COLORS[session.type] || TYPE_COLORS.practice
                    const key = `${activeDay}-${i}`
                    const isDone = !!completed[key]
                    return (
                      <TiltCard key={i} className="card depth-card p-5" max={4} style={{
                        animation:`fadeUp .35s ease ${i*.06}s both`,
                        opacity: isDone ? 0.7 : 1,
                        transition:'opacity .3s ease, border-color .3s ease',
                        borderColor: isDone ? '#22C55E55' : undefined,
                      }}>
                        <div className="flex items-start justify-between gap-3">
                          <button onClick={() => toggleSession(activeDay, i, dayData)} title={isDone ? 'Mark as not done' : 'Mark as done'}
                                  style={{
                                    width:24, height:24, borderRadius:8, flexShrink:0, marginTop:2, cursor:'pointer',
                                    border: isDone ? 'none' : '2px solid var(--border)',
                                    background: isDone ? '#22C55E' : 'transparent',
                                    display:'flex', alignItems:'center', justifyContent:'center',
                                    transition:'all .2s ease', transform: isDone ? 'scale(1.05)' : 'scale(1)',
                                  }}>
                            {isDone && <span style={{ color:'white', fontSize:13, fontWeight:700 }}>✓</span>}
                          </button>
                          <div style={{ flex:1 }}>
                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                              <span style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:15, color:'var(--ink)', textDecoration: isDone ? 'line-through' : 'none' }}>{session.subject}</span>
                              <span style={{ background:tc.bg, color:tc.color, borderRadius:999, padding:'2px 8px', fontFamily:'Inter', fontSize:11, fontWeight:600, textTransform:'capitalize' }}>{session.type?.replace('-',' ')}</span>
                              <span style={{ fontFamily:'Inter', fontSize:12, color:'var(--ink-4)' }}>⏱ {session.duration}</span>
                            </div>
                            <p style={{ fontFamily:'Inter', fontSize:14, color:'var(--ink-2)', marginBottom:6, textDecoration: isDone ? 'line-through' : 'none' }}>{session.topic}</p>
                            {session.tip && <p style={{ fontFamily:'Inter', fontSize:12, color:'var(--ink-4)', fontStyle:'italic' }}>💡 {session.tip}</p>}
                            {session.rlNote && <p style={{ fontFamily:'Inter', fontSize:11, color:'#7C3AED', marginTop:3 }}>🧠 Adaptive: {session.rlNote}</p>}
                          </div>
                        </div>
                        {(session.links?.length > 0 || session.resource) && (
                          <div className="mt-3 pt-3" style={{ borderTop:'1px solid var(--border)', marginLeft:36 }}>
                            {session.links?.length > 0 ? (
                              <div className="flex flex-wrap gap-2">
                                {session.links.map((l, li) => (
                                  <a key={li} href={l.url} target="_blank" rel="noreferrer"
                                     style={{
                                       display:'inline-flex', alignItems:'center', gap:5,
                                       fontFamily:'Inter', fontSize:12, fontWeight:600,
                                       color:l.color, background:`${l.color}14`,
                                       border:`1px solid ${l.color}40`, borderRadius:999,
                                       padding:'5px 12px', textDecoration:'none', transition:'all .15s',
                                     }}
                                     onMouseEnter={e => e.currentTarget.style.background=`${l.color}28`}
                                     onMouseLeave={e => e.currentTarget.style.background=`${l.color}14`}>
                                    <span>{l.icon}</span>{l.label}
                                  </a>
                                ))}
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span style={{ fontFamily:'Inter', fontSize:11, color:'var(--ink-4)' }}>Resource:</span>
                                <span style={{ fontFamily:'Inter', fontSize:12, color:'var(--primary)', fontWeight:500 }}>{session.resource}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </TiltCard>
                    )
                  })}
                </div>
              )
            })()}
          </div>
        )}
      </main>
      <style>{`
        @keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        @keyframes dayFade{from{opacity:0;transform:translateX(8px)}to{opacity:1;transform:translateX(0)}}
        @keyframes mFadeSwap{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
        @keyframes plannerBlob{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(-8px,10px) scale(1.15)}}
        @keyframes shimText{0%{background-position:-200% center}100%{background-position:200% center}}
        @keyframes plannerBorderShift{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
      `}</style>
    </div>
  )
}
