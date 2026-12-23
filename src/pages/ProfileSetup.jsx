// src/pages/ProfileSetup.jsx
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import Logo from '../components/Logo'
import SearchableSelect from '../components/SearchableSelect'
import { STATES, DISTRICTS_BY_STATE, detectBoard, loadSchoolsForDistrict } from '../data/indiaLocations'
import { upsertSchoolDirectory } from '../lib/classroom'

const CLASSES   = ['Class 9','Class 10']
const BOARDS    = ['CBSE','ICSE','State Board','IB','Cambridge (IGCSE)','Other']
// Boards that examine a compulsory second-language subject alongside English
// (see src/data/boardSubjects.js's withLanguage()) — Cambridge/IB/Other use
// a different subject structure, so the picker below stays hidden for them.
const LANGUAGE_BOARDS = ['CBSE', 'ICSE', 'State Board']
const LANGUAGES = ['Hindi','Sanskrit','Kannada','Tamil','Telugu','Malayalam','Marathi','Gujarati','Bengali','Punjabi','Urdu','Odia','Assamese','French','German','Other']
const SUBJECTS  = ['Mathematics','Physics','Chemistry','Biology','Computer Science','English','History','Geography','Economics','Political Science','Accountancy','Business Studies','Fine Arts','Physical Education']
const INTERESTS = ['Technology & Coding','Science & Research','Arts & Design','Music & Performing Arts','Writing & Literature','Sports & Fitness','Business & Finance','Teaching & Social Work','Medicine & Healthcare','Engineering & Making','Environment & Nature','Media & Communication']
const STEPS = ['Account','Profile','Assessment','Dashboard']

export default function ProfileSetup() {
  const { updateUserProfile, user, userProfile } = useAuth()
  const { isDark, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [step, setStep]       = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')

  const [academic, setAcademic] = useState({ class: '', board: '', school: '', state: '', district: '', languageSubjects: [], favouriteSubjects: [], weakSubjects: [] })
  const [customLanguage, setCustomLanguage] = useState('') // free-text value when "Other" is toggled on
  // { board, source } once a board has been resolved — either auto-detected
  // from the school name, or picked in the "couldn't detect" fallback below.
  // null means "no board yet" — nothing is pre-selected or guessed.
  const [boardResult, setBoardResult] = useState(null)
  const [overridingBoard, setOverridingBoard] = useState(false) // "Change" was tapped on a detected board
  const [interests, setInterests]         = useState([])
  const [studyHoursPerDay, setStudyHours] = useState(2)
  const [goal, setGoal]                   = useState('')

  // Schools for the chosen district, fetched on demand — the full national
  // list is 292K schools, so only the picked district's file is ever loaded.
  const [schools, setSchools] = useState([])
  const [schoolsLoading, setSchoolsLoading] = useState(false)
  const requestRef = useRef(0)

  useEffect(() => {
    const { state, district } = academic
    if (!state || !district) { setSchools([]); setSchoolsLoading(false); return }
    const req = ++requestRef.current
    setSchoolsLoading(true)
    loadSchoolsForDistrict(state, district).then(list => {
      // Ignore a slow response for a district the student has moved on from.
      if (req !== requestRef.current) return
      setSchools(list)
      setSchoolsLoading(false)
    })
  }, [academic.state, academic.district])

  function resolveBoard(school) {
    const detected = detectBoard(school)
    setAcademic(p => ({ ...p, board: detected ? detected.board : '' }))
    setBoardResult(detected)
    setOverridingBoard(false)
  }

  function onStateChange(state) {
    setAcademic(p => ({ ...p, state, district: '', school: '', board: '' }))
    setBoardResult(null)
  }
  function onDistrictChange(district) {
    setAcademic(p => ({ ...p, district, school: '', board: '' }))
    setBoardResult(null)
  }
  function onSchoolChange(school) {
    setAcademic(p => ({ ...p, school }))
    resolveBoard(school)
  }
  function onSchoolOptionSelect(opt) {
    // Store the plain school name, not the "Name — Village" disambiguator
    // shown in the list, so the saved profile stays clean.
    const name = opt.name || opt.label
    setAcademic(p => ({ ...p, school: name }))
    resolveBoard(name)
  }
  function manuallySetBoard(board) {
    setAcademic(p => ({ ...p, board }))
    setBoardResult(board ? { board, source: 'set manually' } : null)
    setOverridingBoard(false)
  }

  function toggleSub(type, s) {
    setAcademic(prev => {
      const list = prev[type]
      return { ...prev, [type]: list.includes(s) ? list.filter(x => x !== s) : list.length < 5 ? [...list, s] : list }
    })
  }
  function toggleInt(item) {
    setInterests(prev => prev.includes(item) ? prev.filter(x => x !== item) : prev.length < 6 ? [...prev, item] : prev)
  }
  function toggleLanguage(lang) {
    setAcademic(prev => {
      const list = prev.languageSubjects
      if (list.includes(lang)) return { ...prev, languageSubjects: list.filter(x => x !== lang) }
      // Most boards examine one language subject; Karnataka-style State
      // Boards examine two (e.g. Kannada as first language, Hindi as third) —
      // capped at 2 rather than hardcoding a rule for every one of India's
      // 28+ states, since no single public source lists them all.
      return list.length < 2 ? { ...prev, languageSubjects: [...list, lang] } : prev
    })
  }

  function next() {
    setError('')
    if (!academic.class)   { setError('Please select your class.'); return }
    if (!academic.board)   { setError('Please select your board.'); return }
    if (LANGUAGE_BOARDS.includes(academic.board)) {
      if (academic.languageSubjects.length === 0) { setError('Please select your language subject(s).'); return }
      if (academic.languageSubjects.includes('Other') && !customLanguage.trim()) { setError('Please type your language subject.'); return }
    }
    if (academic.favouriteSubjects.length === 0) { setError('Select at least one favourite subject.'); return }
    setStep(2)
  }

  async function finish() {
    setError('')
    if (interests.length < 2) { setError('Please select at least 2 interests.'); return }
    if (!goal.trim())         { setError('Please write your career goal.'); return }
    setLoading(true)
    try {
      // Resolve the "Other" placeholder to whatever the student actually typed.
      const languageSubjects = academic.languageSubjects.map(l => l === 'Other' ? customLanguage.trim() : l)
      await updateUserProfile({ ...academic, languageSubjects, interests, studyHoursPerDay, goal: goal.trim(), profileCompleted: true })
      // Minimal, low-sensitivity pointer doc so a teacher at this school can
      // discover and invite the student — see lib/classroom.js's header.
      // Never blocks profile completion on failure.
      try {
        await upsertSchoolDirectory(user.uid, { name: userProfile?.name || '', school: academic.school, class: academic.class, board: academic.board })
      } catch (dirErr) {
        console.warn('[ProfileSetup] school directory write failed:', dirErr.message)
      }
      // A playful, skippable discovery game before the real assessment —
      // see ScenarioChallenge.jsx's header for why this stays a separate,
      // additive step rather than replacing the 23-question form the ML
      // model actually depends on.
      navigate('/scenario-challenge?flow=signup')
    } catch (err) {
      console.error('Profile save error:', err)
      setError('Failed to save. Check your Firebase Firestore is set up and try again.')
    } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* Top bar */}
      <div style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)', padding: '14px 24px' }}>
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo size={32} />
            <span style={{ fontFamily: 'DM Sans', fontWeight: 700, color: 'var(--ink)', fontSize: 15 }}>STRIDON</span>
          </div>
          <div className="flex items-center gap-3">
            <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>Step {step} of 2 — Profile Setup</span>
            <button onClick={toggleTheme} className="theme-toggle" title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}>
              {isDark ? '☀️' : '🌙'}
            </button>
          </div>
        </div>
      </div>

      {/* Step progress */}
      <div style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-2xl mx-auto px-6 py-3 flex items-center gap-2">
          {STEPS.map((s, i) => (
            <div key={i} className="flex items-center gap-2 flex-1">
              <div className="flex flex-col items-center gap-1 w-full">
                <div className="w-full h-1 rounded-full transition-all duration-500"
                     style={{ background: i < 1 ? 'var(--success)' : i === 1 ? 'var(--primary)' : 'var(--border)' }} />
                <span style={{ fontFamily: 'Inter', fontSize: 10, color: i < 1 ? 'var(--success)' : i === 1 ? 'var(--primary)' : 'var(--ink-4)', fontWeight: i <= 1 ? 600 : 400 }}>
                  {i < 1 ? '✓ ' : ''}{s}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-2xl mx-auto px-4 py-10">
        <div className="mb-8">
          <h1 className="gradient-text" style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 26, marginBottom: 6 }}>
            {step === 1 ? 'Academic Background' : 'Your Interests & Goal'}
          </h1>
          <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)' }}>
            {step === 1 ? 'This helps us personalise your tests and recommendations.' : 'Select what genuinely excites you — no wrong answers.'}
          </p>
        </div>

        {/* ── STEP 1 ── */}
        {step === 1 && (
          <div className="animate-fade-in space-y-6">
            <div className="card p-6 space-y-5 hover-lift">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="field-label">Current Class *</label>
                  <select value={academic.class} onChange={e => setAcademic(p => ({ ...p, class: e.target.value }))} className="input-field">
                    <option value="">Select class</option>
                    {CLASSES.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="field-label">State</label>
                  <SearchableSelect
                    value={academic.state}
                    onChange={onStateChange}
                    options={STATES}
                    placeholder="Start typing your state…"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="field-label">District <span style={{ textTransform: 'none', fontWeight: 400, color: 'var(--ink-4)' }}>(pick your state first)</span></label>
                  <SearchableSelect
                    value={academic.district}
                    onChange={onDistrictChange}
                    options={academic.state ? (DISTRICTS_BY_STATE[academic.state] || []) : []}
                    placeholder={academic.state ? 'Start typing your district…' : 'Select a state first'}
                    disabled={!academic.state}
                    freeTextLabel="My district isn't listed — use"
                  />
                </div>
                <div>
                  <label className="field-label">School <span style={{ textTransform: 'none', fontWeight: 400, color: 'var(--ink-4)' }}>
                    {schoolsLoading ? '(loading your district…)'
                      : schools.length ? `(${schools.length.toLocaleString('en-IN')} in ${academic.district})`
                      : '(pick your district first)'}
                  </span></label>
                  <SearchableSelect
                    value={academic.school}
                    onChange={onSchoolChange}
                    onOptionSelect={onSchoolOptionSelect}
                    options={schools}
                    renderOption={(opt) => (
                      <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <span>{opt.name}</span>
                        {opt.village && <span style={{ color: 'var(--ink-4)', fontSize: 11, flexShrink: 0 }}>{opt.village}</span>}
                      </span>
                    )}
                    placeholder={
                      schoolsLoading ? 'Loading schools…'
                        : academic.district ? 'Start typing your school’s name…'
                        : 'Select a district first (or type freely)'
                    }
                    freeTextLabel="Use as typed —"
                  />
                </div>
              </div>

              {/* ── Board: never a free pick — resolved from the school above ── */}
              <div>
                <label className="field-label">Board *</label>
                {academic.board && !overridingBoard ? (
                  <div className="animate-fade-in flex items-center justify-between gap-3"
                       style={{ background: 'var(--success-bg)', border: '1px solid var(--success-border)', borderRadius: 10, padding: '9px 12px' }}>
                    <span style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.4 }}>
                      <span style={{ color: 'var(--success)', marginRight: 6 }}>✓</span>
                      <strong>{academic.board}</strong>
                      {boardResult?.source && <span style={{ color: 'var(--ink-4)' }}> — from {boardResult.source}</span>}
                    </span>
                    <button type="button" onClick={() => setOverridingBoard(true)}
                            style={{ background: 'none', border: 'none', color: 'var(--primary)', fontFamily: 'Inter', fontSize: 11.5, fontWeight: 600, cursor: 'pointer', flexShrink: 0 }}>
                      Not right? Change
                    </button>
                  </div>
                ) : academic.school.trim() && !overridingBoard ? (
                  <div className="animate-fade-in">
                    <select value="" onChange={e => manuallySetBoard(e.target.value)} className="input-field">
                      <option value="" disabled>We couldn't auto-detect this school's board — select it</option>
                      {BOARDS.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                    <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', marginTop: 4 }}>
                      Not every school in India is in our database yet — this one just needs a one-time manual pick.
                    </p>
                  </div>
                ) : overridingBoard ? (
                  <div className="animate-fade-in">
                    <select value={academic.board} onChange={e => manuallySetBoard(e.target.value)} className="input-field">
                      <option value="">Select board</option>
                      {BOARDS.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </div>
                ) : (
                  <div style={{ background: 'var(--surface-2)', border: '1px dashed var(--border)', borderRadius: 10, padding: '9px 12px' }}>
                    <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>
                      Will fill in automatically once you enter your school above
                    </span>
                  </div>
                )}
              </div>

              <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)' }}>
                School lists cover every government and private school with a class 9–12 section in all 748 districts, from the Ministry of Education's UDISE+ registry. Kendriya Vidyalaya, Navodaya Vidyalaya, DPS, Army/Sainik School and DAV branches auto-detect their board anywhere in India.
              </p>

              {/* ── Language subject(s): real board subject alongside English, board-dependent ── */}
              {LANGUAGE_BOARDS.includes(academic.board) && (
                <div className="animate-fade-in">
                  <label className="field-label mb-2 block">
                    Language Subject(s) <span style={{ color: 'var(--primary)', textTransform: 'none', fontWeight: 400 }}>(most boards: pick 1 · some State Boards: pick 2) *</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {LANGUAGES.map(lang => (
                      <button key={lang} type="button" onClick={() => toggleLanguage(lang)}
                              className={`chip ${academic.languageSubjects.includes(lang) ? 'active' : ''}`}>
                        {academic.languageSubjects.includes(lang) && <span className="mr-1">✓</span>}{lang}
                      </button>
                    ))}
                  </div>
                  {academic.languageSubjects.includes('Other') && (
                    <input type="text" className="input-field mt-2" placeholder="Type your language subject…"
                           value={customLanguage} onChange={e => setCustomLanguage(e.target.value)} />
                  )}
                  <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', marginTop: 4 }}>
                    Your board exam's language subject(s) — these become Subject Tests. Most boards examine one; some State Boards (e.g. Karnataka: Kannada + Hindi) examine two.
                  </p>
                </div>
              )}
            </div>

            <div className="card p-6 hover-lift">
              <label className="field-label mb-3 block">Favourite Subjects <span style={{ color: 'var(--primary)', textTransform: 'none', fontWeight: 400 }}>(pick up to 5) *</span></label>
              <div className="flex flex-wrap gap-2">
                {SUBJECTS.map((s, i) => (
                  <button key={s} type="button" onClick={() => toggleSub('favouriteSubjects', s)}
                          className={`chip animate-scale-in ${academic.favouriteSubjects.includes(s) ? 'active' : ''}`}
                          style={{ animationDelay: `${i * 0.02}s` }}>
                    {academic.favouriteSubjects.includes(s) && <span className="mr-1">✓</span>}{s}
                  </button>
                ))}
              </div>
            </div>

            <div className="card p-6 hover-lift">
              <label className="field-label mb-3 block">Subjects you find difficult <span style={{ color: 'var(--warning)', textTransform: 'none', fontWeight: 400 }}>(up to 5, optional)</span></label>
              <div className="flex flex-wrap gap-2">
                {SUBJECTS.map((s, i) => (
                  <button key={s} type="button" onClick={() => toggleSub('weakSubjects', s)}
                          className={`chip animate-scale-in ${academic.weakSubjects.includes(s) ? 'active-orange' : ''}`}
                          style={{ animationDelay: `${i * 0.02}s` }}>
                    {academic.weakSubjects.includes(s) && <span className="mr-1">✓</span>}{s}
                  </button>
                ))}
              </div>
            </div>

            {error && <div className="alert-error animate-shake"><span>⚠</span> {error}</div>}

            <button type="button" onClick={next} className="btn-primary btn-shine w-full py-3">Continue →</button>
          </div>
        )}

        {/* ── STEP 2 ── */}
        {step === 2 && (
          <div className="animate-fade-in space-y-6">
            <div className="card p-6 hover-lift">
              <label className="field-label mb-3 block">Your top interests <span style={{ color: 'var(--primary)', textTransform: 'none', fontWeight: 400 }}>(choose 2–6) *</span></label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {INTERESTS.map((item, i) => (
                  <button key={item} type="button" onClick={() => toggleInt(item)}
                          className={`chip text-left py-2.5 animate-scale-in ${interests.includes(item) ? 'active' : ''}`}
                          style={{ animationDelay: `${i * 0.03}s` }}>
                    {interests.includes(item) && <span className="mr-1">✓</span>}{item}
                  </button>
                ))}
              </div>
            </div>

            <div className="card p-6 hover-lift">
              <label className="field-label mb-3 block">
                Daily study hours: <span style={{ color: 'var(--primary)', fontWeight: 700, textTransform: 'none' }}>{studyHoursPerDay} hrs</span>
              </label>
              <input type="range" min="1" max="10" step="0.5" value={studyHoursPerDay}
                     onChange={e => setStudyHours(Number(e.target.value))}
                     className="w-full h-2 rounded-full appearance-none cursor-pointer"
                     style={{ accentColor: 'var(--primary)' }} />
              <div className="flex justify-between mt-2" style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>
                <span>1 hr</span><span>5 hrs</span><span>10 hrs</span>
              </div>
            </div>

            <div className="card p-6 hover-lift">
              <label className="field-label mb-2 block">Your dream career in one sentence *</label>
              <input type="text" placeholder="e.g. I want to become a software engineer at Google"
                     value={goal} onChange={e => { setGoal(e.target.value); setError('') }} className="input-field" />
            </div>

            {error && <div className="alert-error animate-shake"><span>⚠</span> {error}</div>}

            <div className="flex gap-3">
              <button type="button" onClick={() => { setError(''); setStep(1) }} className="btn-ghost flex-1 py-3">← Back</button>
              <button type="button" onClick={finish} disabled={loading} className="btn-primary btn-shine flex-1 py-3">
                {loading ? 'Saving…' : 'Save & Continue →'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
