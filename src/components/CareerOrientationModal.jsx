// src/components/CareerOrientationModal.jsx — full career deep-dive, opened by
// clicking any career chip across STRIDON (Stream Explanation, XAI, etc.)
import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCareer, computeCareerFit } from '../data/careerData'
import { getLiveCareerData } from '../lib/liveData'
import { readSaved, writeSaved } from '../lib/savedCareers'
import { computeUserTraitValues } from '../lib/traitProfile'
import { useTestResults } from '../context/TestResultsContext'
import ShareResultButton from './ShareResultButton'
import { getProjectsForCareer } from '../data/projectRecommendations'
import LocationOpportunities from './LocationOpportunities'

const TRAIT_AXES = [
  { key: 'analytical',  label: 'Analytical' },
  { key: 'creative',    label: 'Creative' },
  { key: 'methodical',  label: 'Methodical' },
  { key: 'logical',     label: 'Logical' },
  { key: 'leader',      label: 'Leadership' },
  { key: 'empathetic',  label: 'Empathetic' },
]

// Builds an SVG polygon "points" string for a hexagonal radar chart.
// values: array of 0..1 aligned with TRAIT_AXES order.
function radarPoints(values, cx, cy, r) {
  return values.map((v, i) => {
    const angle = (Math.PI * 2 * i) / values.length - Math.PI / 2
    const rad = r * Math.max(0.08, Math.min(1, v))
    return `${cx + rad * Math.cos(angle)},${cy + rad * Math.sin(angle)}`
  }).join(' ')
}

const TABS = [
  { id: 'overview', label: 'Overview', icon: '🧭' },
  { id: 'roadmap',  label: 'Roadmap',  icon: '🗺️' },
  { id: 'fit',      label: 'Skills & Fit', icon: '🧩' },
  { id: 'projects', label: 'Build Projects', icon: '🛠️' },
  { id: 'growth',   label: 'Salary & Growth', icon: '📈' },
]

export default function CareerOrientationModal({ careerName, streamColor, userProfile, onClose }) {
  const navigate = useNavigate()
  const [tab, setTab] = useState('overview')
  const [saved, setSaved] = useState(() => readSaved().includes(careerName))
  const [closing, setClosing] = useState(false)
  const [liveData, setLiveData] = useState(null)
  const [liveLoading, setLiveLoading] = useState(true)

  const career = getCareer(careerName)
  const color = streamColor || '#4F6EF7'
  const fit = computeCareerFit(userProfile, career)
  const testResults = useTestResults()

  // Radar chart data: career's ideal trait profile (static reference) vs.
  // this student's actual profile (continuous OCEAN scores, nudged by live
  // Subject Test history — see lib/traitProfile.js — so it's a real hexagon
  // that shifts as the student takes more tests, not a frozen one-hot spike).
  const careerTraitValues = TRAIT_AXES.map(a => career.personalityFit?.includes(a.key) ? 1 : 0.28)
  // Array order matches TRAIT_AXES exactly (see AXES in lib/traitProfile.js).
  const userTraitValues = computeUserTraitValues(userProfile, testResults)

  const handleClose = useCallback(() => {
    setClosing(true)
    setTimeout(onClose, 180)
  }, [onClose])

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') handleClose() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [handleClose])

  useEffect(() => { setTab('overview') }, [careerName])

  useEffect(() => {
    let cancelled = false
    setLiveLoading(true)
    getLiveCareerData(careerName).then(data => {
      if (!cancelled) { setLiveData(data); setLiveLoading(false) }
    })
    return () => { cancelled = true }
  }, [careerName])

  const toggleSave = () => {
    const list = readSaved()
    const next = saved ? list.filter(c => c !== careerName) : [...list, careerName]
    writeSaved(next)
    setSaved(!saved)
  }

  const askMentor = () => {
    navigate('/guidance', { state: { prefillQuestion: `Tell me more about becoming a ${careerName} professional — what should I focus on right now to move toward this?` } })
  }

  return (
    <div
      onMouseDown={(e) => { if (e.target === e.currentTarget) handleClose() }}
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'rgba(15,17,23,0.55)', backdropFilter: 'blur(3px)',
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
        animation: closing ? 'modalBgOut .18s ease both' : 'modalBgIn .18s ease both',
      }}
    >
      <style>{`
        @keyframes modalBgIn{from{opacity:0}to{opacity:1}}
        @keyframes modalBgOut{from{opacity:1}to{opacity:0}}
        @keyframes modalSheetIn{from{opacity:0;transform:translateY(40px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}
        @keyframes modalSheetOut{from{opacity:1;transform:translateY(0) scale(1)}to{opacity:0;transform:translateY(24px) scale(.98)}}
        .career-modal-scroll::-webkit-scrollbar{width:6px}
        .career-modal-scroll::-webkit-scrollbar-thumb{background:var(--border-2);border-radius:99px}
      `}</style>

      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="career-modal-scroll"
        style={{
          background: 'var(--bg)', width: '100%', maxWidth: 720, maxHeight: '92vh',
          borderRadius: '24px 24px 0 0', overflowY: 'auto', position: 'relative',
          boxShadow: '0 -8px 40px rgba(0,0,0,0.25)',
          animation: closing ? 'modalSheetOut .18s ease both' : 'modalSheetIn .22s cubic-bezier(.2,.8,.2,1) both',
        }}
      >
        {/* Header */}
        <div style={{ position: 'sticky', top: 0, zIndex: 2, background: 'var(--bg)', borderBottom: '1px solid var(--border)' }}>
          <div style={{ height: 4, background: `linear-gradient(90deg,${color},#7C3AED)` }} />
          <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4">
            <div className="flex items-start gap-3">
              <div style={{ fontSize: 34, lineHeight: 1 }}>{career.emoji}</div>
              <div>
                <p style={{ fontFamily: 'Inter', fontSize: 10, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 3 }}>Career Orientation</p>
                <h2 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 22, color: 'var(--ink)', lineHeight: 1.2 }}>{careerName}</h2>
                <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', marginTop: 3, maxWidth: 380 }}>{career.tagline}</p>
              </div>
            </div>
            <button onClick={handleClose} aria-label="Close" style={{
              width: 32, height: 32, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-2)',
              color: 'var(--ink-3)', fontSize: 16, cursor: 'pointer', flexShrink: 0,
            }}>✕</button>
          </div>

          {/* Fit score + save row */}
          <div className="flex items-center gap-3 px-6 pb-4 flex-wrap">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full" style={{ background: `${color}12`, border: `1px solid ${color}35` }}>
              <span style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 15, color }}>{fit.score}%</span>
              <span style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-3)' }}>match to your profile</span>
            </div>
            {fit.reasons.length > 0 && (
              <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>
                based on {fit.reasons.join(' · ')}
              </span>
            )}
            <button onClick={toggleSave} style={{
              marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6,
              fontFamily: 'Inter', fontSize: 12, fontWeight: 600,
              color: saved ? '#B45309' : 'var(--ink-3)',
              background: saved ? '#FFFBEB' : 'var(--surface-2)',
              border: `1px solid ${saved ? '#FDE68A' : 'var(--border)'}`,
              borderRadius: 999, padding: '5px 12px', cursor: 'pointer', transition: 'all .15s',
            }}>
              {saved ? '★ Shortlisted' : '☆ Shortlist'}
            </button>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 px-6 pb-3" style={{ overflowX: 'auto' }}>
            {TABS.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} style={{
                fontFamily: 'Inter', fontSize: 12, fontWeight: tab === t.id ? 600 : 400,
                color: tab === t.id ? color : 'var(--ink-3)',
                background: tab === t.id ? `${color}12` : 'transparent',
                border: `1px solid ${tab === t.id ? `${color}35` : 'var(--border)'}`,
                borderRadius: 10, padding: '6px 12px', cursor: 'pointer', whiteSpace: 'nowrap', transition: 'all .15s',
              }}>{t.icon} {t.label}</button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-5" style={{ animation: 'fadeIn .25s ease both' }}>
          {tab === 'overview' && (
            <div className="space-y-4">
              <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.8 }}>{career.overview}</p>

              {career.dayInLife?.length > 0 && (
                <div className="card p-4">
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)', marginBottom: 10 }}>🕒 A Day in the Life</p>
                  <div className="space-y-2">
                    {career.dayInLife.map((d, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <span style={{ color, fontSize: 13, marginTop: 2 }}>•</span>
                        <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.6 }}>{d}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(career.pros?.length > 0 || career.cons?.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {career.pros?.length > 0 && (
                    <div className="p-4 rounded-xl" style={{ background: '#F0FDF4', border: '1px solid #BBF7D0' }}>
                      <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: '#166534', marginBottom: 8 }}>✅ Why it's worth it</p>
                      <div className="space-y-1.5">
                        {career.pros.map((p, i) => <p key={i} style={{ fontFamily: 'Inter', fontSize: 12.5, color: '#166534', lineHeight: 1.55 }}>• {p}</p>)}
                      </div>
                    </div>
                  )}
                  {career.cons?.length > 0 && (
                    <div className="p-4 rounded-xl" style={{ background: '#FFFBEB', border: '1px solid #FDE68A' }}>
                      <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: '#92400E', marginBottom: 8 }}>⚡ Go in with eyes open</p>
                      <div className="space-y-1.5">
                        {career.cons.map((c, i) => <p key={i} style={{ fontFamily: 'Inter', fontSize: 12.5, color: '#92400E', lineHeight: 1.55 }}>• {c}</p>)}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {career.relatedCareers?.length > 0 && (
                <div>
                  <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)', marginBottom: 6 }}>Related careers worth comparing</p>
                  <div className="flex flex-wrap gap-2">
                    {career.relatedCareers.map(c => (
                      <span key={c} style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink-2)', borderRadius: 999, padding: '3px 10px', fontFamily: 'Inter', fontSize: 11.5 }}>{c}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'roadmap' && (
            <div className="space-y-4">
              {/* Big-picture flow: Class 10 → stream → this career — the
                  connective tissue students usually have to piece together
                  themselves from separate pages. The detailed roadmap below
                  fills in the middle steps. */}
              <div className="card p-4" style={{ overflowX: 'auto' }}>
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: 'var(--ink)', marginBottom: 10 }}>🧭 Your Path at a Glance</p>
                <div className="flex items-center gap-2 flex-nowrap" style={{ minWidth: 'max-content' }}>
                  {['Class 10', career.stream === 'stem' ? 'Science' : career.stream === 'commerce' ? 'Commerce' : career.stream === 'arts' ? 'Arts' : 'Your Stream', ...(career.roadmap || []).map(s => s.stage), careerName].map((node, i, arr) => (
                    <span key={i} className="flex items-center gap-2">
                      <span style={{
                        fontFamily: 'Inter', fontSize: 11, fontWeight: i === arr.length - 1 ? 700 : 500,
                        color: i === arr.length - 1 ? color : 'var(--ink-2)',
                        background: i === arr.length - 1 ? `${color}15` : 'var(--surface-2)',
                        border: `1px solid ${i === arr.length - 1 ? `${color}40` : 'var(--border)'}`,
                        borderRadius: 999, padding: '5px 11px', whiteSpace: 'nowrap',
                      }}>{node}</span>
                      {i < arr.length - 1 && <span style={{ color: 'var(--ink-4)', fontSize: 12 }}>→</span>}
                    </span>
                  ))}
                </div>
              </div>

              {career.roadmap?.length > 0 ? (
                <div style={{ position: 'relative', paddingLeft: 22 }}>
                  <div style={{ position: 'absolute', left: 6, top: 6, bottom: 6, width: 2, background: 'var(--border)' }} />
                  {career.roadmap.map((step, i) => (
                    <div key={i} style={{ position: 'relative', paddingBottom: i === career.roadmap.length - 1 ? 0 : 18 }}>
                      <div style={{ position: 'absolute', left: -22, top: 3, width: 12, height: 12, borderRadius: '50%', background: color, border: '2px solid var(--bg)', boxShadow: `0 0 0 2px ${color}55` }} />
                      <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)' }}>{step.stage}</p>
                      <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', lineHeight: 1.6, marginTop: 2 }}>{step.detail}</p>
                    </div>
                  ))}
                </div>
              ) : <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)' }}>Roadmap details coming soon for this career.</p>}

              {career.keyExams?.length > 0 && (
                <div className="card p-4">
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: 'var(--ink)', marginBottom: 8 }}>📝 Key Entrance Exams</p>
                  <div className="flex flex-wrap gap-2">
                    {career.keyExams.map(e => (
                      <span key={e} style={{ background: `${color}12`, border: `1px solid ${color}30`, color, borderRadius: 8, padding: '4px 10px', fontFamily: 'Inter', fontSize: 12, fontWeight: 500 }}>{e}</span>
                    ))}
                  </div>
                </div>
              )}

              {career.topInstitutes?.length > 0 && (
                <div className="card p-4">
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: 'var(--ink)', marginBottom: 8 }}>🏫 Institutes to Aim For</p>
                  <div className="flex flex-wrap gap-2">
                    {career.topInstitutes.map(inst => (
                      <span key={inst} style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--ink-2)', borderRadius: 8, padding: '4px 10px', fontFamily: 'Inter', fontSize: 12 }}>{inst}</span>
                    ))}
                  </div>
                </div>
              )}

              <LocationOpportunities defaultState={userProfile?.state} />
            </div>
          )}

          {tab === 'fit' && (
            <div className="space-y-4">
              <div className="card p-4">
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: 'var(--ink)', marginBottom: 10 }}>🧩 Skills This Career Needs</p>
                <div className="flex flex-wrap gap-2">
                  {(career.skillsNeeded || []).map(s => (
                    <span key={s} style={{ background: `${color}12`, border: `1px solid ${color}30`, color, borderRadius: 999, padding: '5px 12px', fontFamily: 'Inter', fontSize: 12.5, fontWeight: 500 }}>{s}</span>
                  ))}
                </div>
              </div>

              <div className="card p-4">
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: 'var(--ink)', marginBottom: 4 }}>🕸️ Trait Radar</p>
                <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginBottom: 8 }}>What this career leans on, vs. your dominant trait</p>
                <div className="flex justify-center">
                  <svg viewBox="0 0 240 220" width="240" height="220">
                    {[0.25, 0.5, 0.75, 1].map(f => (
                      <polygon key={f} points={radarPoints(TRAIT_AXES.map(() => f), 120, 108, 84)} fill="none" stroke="var(--border)" strokeWidth="1" />
                    ))}
                    {TRAIT_AXES.map((a, i) => {
                      const angle = (Math.PI * 2 * i) / TRAIT_AXES.length - Math.PI / 2
                      const x2 = 120 + 84 * Math.cos(angle), y2 = 108 + 84 * Math.sin(angle)
                      const lx = 120 + 104 * Math.cos(angle), ly = 108 + 104 * Math.sin(angle)
                      return (
                        <g key={a.key}>
                          <line x1="120" y1="108" x2={x2} y2={y2} stroke="var(--border)" strokeWidth="1" />
                          <text x={lx} y={ly} fontSize="9.5" fontFamily="Inter" fill="var(--ink-4)" textAnchor="middle" dominantBaseline="middle">{a.label}</text>
                        </g>
                      )
                    })}
                    <polygon points={radarPoints(careerTraitValues, 120, 108, 84)} fill={`${color}30`} stroke={color} strokeWidth="2" />
                    <polygon points={radarPoints(userTraitValues, 120, 108, 84)} fill="rgba(124,58,237,0.18)" stroke="#7C3AED" strokeWidth="2" strokeDasharray="4 3" />
                  </svg>
                </div>
                <div className="flex items-center justify-center gap-4 mt-1">
                  <span style={{ display:'flex', alignItems:'center', gap:5, fontFamily:'Inter', fontSize:11, color:'var(--ink-3)' }}>
                    <span style={{ width:10, height:10, borderRadius:3, background:color, display:'inline-block' }} /> Career needs
                  </span>
                  <span style={{ display:'flex', alignItems:'center', gap:5, fontFamily:'Inter', fontSize:11, color:'var(--ink-3)' }}>
                    <span style={{ width:10, height:10, borderRadius:3, background:'#7C3AED', display:'inline-block' }} /> Your profile
                  </span>
                </div>
              </div>

              <div className="card p-4">
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: 'var(--ink)', marginBottom: 10 }}>🎯 How This Matches You</p>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-2)' }}>Personality fit</span>
                    <span style={{ fontFamily: 'Inter', fontSize: 12, fontWeight: 600, color: career.personalityFit?.includes(userProfile?.personality) ? '#16A34A' : 'var(--ink-4)' }}>
                      {career.personalityFit?.includes(userProfile?.personality) ? 'Strong match ✓' : 'Not a primary match'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-2)' }}>Learning style fit</span>
                    <span style={{ fontFamily: 'Inter', fontSize: 12, fontWeight: 600, color: career.learningStyleFit?.includes(userProfile?.learningStyle) ? '#16A34A' : 'var(--ink-4)' }}>
                      {career.learningStyleFit?.includes(userProfile?.learningStyle) ? 'Strong match ✓' : 'Not a primary match'}
                    </span>
                  </div>
                </div>
                <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)', marginTop: 10, lineHeight: 1.5 }}>
                  This uses the same personality and learning-style signals as your stream recommendation — a mismatch here doesn't rule the career out, it just means you may need to lean on different strengths to thrive in it.
                </p>
              </div>
            </div>
          )}

          {tab === 'projects' && (
            <div className="space-y-3">
              <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', lineHeight: 1.6, marginBottom: 4 }}>
                Hands-on projects to actually test — and prove — your interest in {careerName}, roughly ordered from a weekend build to a serious undertaking.
              </p>
              {getProjectsForCareer(careerName, career.stream).map((p, i) => {
                const diffColor = p.difficulty === 'Beginner' ? '#16A34A' : p.difficulty === 'Intermediate' ? '#D97706' : '#DC2626'
                const diffBg = p.difficulty === 'Beginner' ? '#F0FDF4' : p.difficulty === 'Intermediate' ? '#FFFBEB' : '#FEF2F2'
                return (
                  <div key={i} className="card p-4">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13.5, color: 'var(--ink)' }}>{p.name}</p>
                      <span style={{ fontFamily: 'Inter', fontSize: 10, fontWeight: 700, color: diffColor, background: diffBg, border: `1px solid ${diffColor}30`, borderRadius: 999, padding: '2px 9px', whiteSpace: 'nowrap' }}>{p.difficulty}</span>
                    </div>
                    <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', lineHeight: 1.6, marginBottom: 8 }}>{p.description}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {p.skills.map(s => (
                        <span key={s} style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-3)', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 6, padding: '2px 7px' }}>{s}</span>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {tab === 'growth' && (
            <div className="space-y-4">
              {career.salaryRange && (
                <div className="card p-4">
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: 'var(--ink)', marginBottom: 10 }}>💰 Indicative Salary Range (India)</p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Entry', value: career.salaryRange.entry },
                      { label: 'Mid-career', value: career.salaryRange.mid },
                      { label: 'Senior', value: career.salaryRange.senior },
                    ].map(r => (
                      <div key={r.label} className="text-center p-3 rounded-xl" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                        <p style={{ fontFamily: 'Inter', fontSize: 10, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>{r.label}</p>
                        <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)' }}>{r.value}</p>
                      </div>
                    ))}
                  </div>
                  <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', marginTop: 8 }}>Approximate, illustrative figures — actual pay varies by city, employer, and specialisation.</p>
                </div>
              )}

              {!liveLoading && liveData && (liveData.examDates?.length > 0 || liveData.trending?.length > 0) && (
                <div className="card p-4">
                  <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                    <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: 'var(--ink)' }}>📡 Latest Info</p>
                    <span style={{
                      display: 'flex', alignItems: 'center', gap: 5,
                      fontFamily: 'Inter', fontSize: 10, fontWeight: 600,
                      color: liveData.isLive ? '#16A34A' : 'var(--ink-4)',
                      background: liveData.isLive ? '#16A34A14' : 'var(--surface-2)',
                      border: `1px solid ${liveData.isLive ? '#16A34A35' : 'var(--border)'}`,
                      borderRadius: 999, padding: '3px 9px',
                    }}>
                      <span style={{ width: 6, height: 6, borderRadius: '50%', background: liveData.isLive ? '#16A34A' : 'var(--ink-4)' }} />
                      {liveData.isLive ? `Live · synced ${liveData.ageDays}d ago` : `Cached · from ${liveData.lastUpdated}`}
                    </span>
                  </div>

                  {liveData.examDates?.length > 0 && (
                    <div className="space-y-2 mb-3">
                      {liveData.examDates.map((ex, i) => (
                        <div key={i} className="flex items-start justify-between gap-3 p-2.5 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                          <div>
                            <p style={{ fontFamily: 'Inter', fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>{ex.name}</p>
                            <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-3)', marginTop: 2 }}>{ex.date}</p>
                            {ex.note && <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', marginTop: 2 }}>{ex.note}</p>}
                          </div>
                          <span style={{
                            fontFamily: 'Inter', fontSize: 9.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.04em',
                            color: ex.status === 'confirmed' ? '#16A34A' : '#B45309',
                            background: ex.status === 'confirmed' ? '#16A34A14' : '#B4530914',
                            borderRadius: 6, padding: '2px 6px', whiteSpace: 'nowrap',
                          }}>{ex.status}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {liveData.trending?.length > 0 && (
                    <ul style={{ paddingLeft: 16, margin: 0 }}>
                      {liveData.trending.map((t, i) => (
                        <li key={i} style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-2)', lineHeight: 1.6 }}>{t}</li>
                      ))}
                    </ul>
                  )}

                  {liveData.source && (
                    <p style={{ fontFamily: 'Inter', fontSize: 9.5, color: 'var(--ink-4)', marginTop: 8 }}>Source: {liveData.source}</p>
                  )}
                </div>
              )}

              {career.growth?.length > 0 && (
                <div style={{ position: 'relative', paddingLeft: 22 }}>
                  <div style={{ position: 'absolute', left: 6, top: 6, bottom: 6, width: 2, background: 'var(--border)' }} />
                  {career.growth.map((g, i) => (
                    <div key={i} style={{ position: 'relative', paddingBottom: i === career.growth.length - 1 ? 0 : 16 }}>
                      <div style={{ position: 'absolute', left: -22, top: 3, width: 12, height: 12, borderRadius: '50%', background: '#7C3AED', border: '2px solid var(--bg)', boxShadow: '0 0 0 2px rgba(124,58,237,0.35)' }} />
                      <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)' }}>{g.stage}</p>
                      <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', marginTop: 2 }}>{g.role}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div style={{ position: 'sticky', bottom: 0, background: 'var(--bg)', borderTop: '1px solid var(--border)', padding: '12px 24px', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button onClick={askMentor} className="btn-primary text-sm flex-1" style={{ background: color, minWidth: 200 }}>
            💬 Ask AI Mentor about {careerName}
          </button>
          <ShareResultButton
            name={userProfile?.name?.split(' ')[0] || 'Student'}
            headline={`${careerName} — ${fit.score}% Fit`}
            subheadline={career.tagline}
            statLabel="Fit Score"
            statValue={`${fit.score}%`}
            filename={`stridon-${careerName.toLowerCase().replace(/\s+/g, '-')}-fit`}
            className="btn-ghost text-sm"
          />
          <button onClick={handleClose} className="btn-ghost text-sm">Close</button>
        </div>
      </div>
    </div>
  )
}
