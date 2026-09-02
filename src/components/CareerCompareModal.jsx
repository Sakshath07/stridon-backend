// src/components/CareerCompareModal.jsx — side-by-side comparison of 2-3 careers
import { useEffect, useCallback } from 'react'
import { getCareer, computeCareerFit } from '../data/careerData'

const PALETTE = ['#4F6EF7', '#7C3AED', '#EC4899']

// Salary figures are free-text ("6–12 LPA (post-MBBS)") — too irregular to
// chart precisely without risking a misleading bar, so this only extracts a
// rough relative tier (₹/₹₹/₹₹₹) rather than pretending to exact numbers.
function salaryTier(text) {
  const m = /(\d+)/.exec(text || '')
  const n = m ? Number(m[1]) : 0
  if (n >= 20) return 3
  if (n >= 8) return 2
  return 1
}

function Bar({ value, max, color, label }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0
  return (
    <div style={{ width: '100%' }}>
      <div style={{ height: 8, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
        <div style={{ height: '100%', borderRadius: 99, width: `${pct}%`, background: color, transition: 'width .8s ease' }} />
      </div>
      <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12, color, marginTop: 4 }}>{label}</p>
    </div>
  )
}

export default function CareerCompareModal({ careerNames, userProfile, onClose }) {
  const handleClose = useCallback(() => onClose(), [onClose])

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') handleClose() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [handleClose])

  const careers = careerNames.map((name, i) => ({
    name, c: getCareer(name), fit: computeCareerFit(userProfile, getCareer(name)), color: PALETTE[i % PALETTE.length],
  }))
  const maxRoadmap = Math.max(...careers.map(c => c.c.roadmap?.length || 0), 1)

  const textRows = [
    { label: 'Key skills',      render: (c) => (c.c.skillsNeeded || []).slice(0, 3).join(', ') || '—' },
    { label: 'Top institutes',  render: (c) => (c.c.topInstitutes || []).slice(0, 2).join(', ') || '—' },
  ]

  return (
    <div
      onMouseDown={(e) => { if (e.target === e.currentTarget) handleClose() }}
      style={{ position: 'fixed', inset: 0, zIndex: 110, background: 'rgba(15,17,23,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, animation: 'modalBgIn .18s ease both' }}
    >
      <div onMouseDown={(e) => e.stopPropagation()} style={{
        background: 'var(--bg)', width: '100%', maxWidth: 840, maxHeight: '88vh', overflowY: 'auto',
        borderRadius: 20, border: '1px solid var(--border)', boxShadow: '0 12px 48px rgba(0,0,0,0.28)',
        animation: 'modalSheetIn .22s cubic-bezier(.2,.8,.2,1) both',
      }}>
        <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, background: 'var(--bg)', zIndex: 1 }}>
          <div>
            <p style={{ fontFamily: 'Inter', fontSize: 10, fontWeight: 700, color: '#7C3AED', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Compare Careers</p>
            <h2 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 19, color: 'var(--ink)' }}>{careers.map(c => c.name).join(' vs ')}</h2>
          </div>
          <button onClick={handleClose} aria-label="Close" style={{ width: 32, height: 32, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--ink-3)', fontSize: 16, cursor: 'pointer' }}>✕</button>
        </div>

        <div className="px-6 py-5">
          {/* Header row: emoji + name per career */}
          <div className="grid gap-3 mb-5" style={{ gridTemplateColumns: `repeat(${careers.length}, 1fr)` }}>
            {careers.map(({ name, c, color }) => (
              <div key={name} className="text-center">
                <div style={{ fontSize: 28 }}>{c.emoji}</div>
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color }}>{name}</p>
              </div>
            ))}
          </div>

          {/* Match to your profile — real animated bars, directly comparable */}
          <div className="card p-4 mb-4">
            <p style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 700, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 12 }}>Match to your profile</p>
            <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${careers.length}, 1fr)` }}>
              {careers.map(({ name, fit, color }) => (
                <Bar key={name} value={fit.score} max={100} color={color} label={`${fit.score}%`} />
              ))}
            </div>
          </div>

          {/* Salary — free-text, so shown as a rough relative tier not a precise bar */}
          <div className="card p-4 mb-4">
            <p style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 700, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>Salary range (entry → senior)</p>
            <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', marginBottom: 12 }}>₹ tier is a rough relative comparison, not an exact figure — see numbers below.</p>
            <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${careers.length}, 1fr)` }}>
              {careers.map(({ name, c, color }) => (
                <div key={name} className="text-center">
                  <p style={{ fontSize: 13, color, marginBottom: 6, letterSpacing: 1 }}>
                    {'₹'.repeat(salaryTier(c.salaryRange?.entry))}<span style={{ opacity: 0.25 }}>{'₹'.repeat(3 - salaryTier(c.salaryRange?.entry))}</span>
                    {' → '}
                    {'₹'.repeat(salaryTier(c.salaryRange?.senior))}<span style={{ opacity: 0.25 }}>{'₹'.repeat(3 - salaryTier(c.salaryRange?.senior))}</span>
                  </p>
                  <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-3)' }}>{c.salaryRange?.entry || '—'}</p>
                  <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)' }}>→ {c.salaryRange?.senior || '—'}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Education path length — real bar, clean numeric data */}
          <div className="card p-4 mb-4">
            <p style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 700, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 12 }}>Education path length</p>
            <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${careers.length}, 1fr)` }}>
              {careers.map(({ name, c, color }) => (
                <Bar key={name} value={c.roadmap?.length || 0} max={maxRoadmap} color={color} label={`${c.roadmap?.length || 0} stages`} />
              ))}
            </div>
          </div>

          {textRows.map(row => (
            <div key={row.label} className="grid gap-4 mb-2 px-1" style={{ gridTemplateColumns: `140px repeat(${careers.length}, 1fr)` }}>
              <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', fontWeight: 600, alignSelf: 'center' }}>{row.label}</p>
              {careers.map(c => (
                <p key={c.name} style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-2)', textAlign: 'center' }}>{row.render(c)}</p>
              ))}
            </div>
          ))}

          <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', marginTop: 14 }}>Salary figures are approximate and illustrative — actual pay varies by city, employer, and specialisation.</p>
        </div>
      </div>
    </div>
  )
}
