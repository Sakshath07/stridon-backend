// src/components/LocationOpportunities.jsx — Location-Aware Career Information
// The recommendation itself never depends on location; this is purely a
// supplementary "what's relevant near me" layer. See
// data/locationOpportunities.js for coverage and its accuracy disclaimer.
import { useState } from 'react'
import { STATES } from '../data/indiaDistricts'
import { getLocationInfo, COVERED_STATES } from '../data/locationOpportunities'

export default function LocationOpportunities({ defaultState }) {
  const [state, setState] = useState(defaultState || '')
  const info = state ? getLocationInfo(state) : null
  const covered = state && COVERED_STATES.includes(state)

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
        <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13.5, color: 'var(--ink)' }}>📍 Location-Aware Opportunities</p>
        <select value={state} onChange={e => setState(e.target.value)} className="input-field" style={{ margin: 0, width: 'auto', minWidth: 160, padding: '6px 10px', fontSize: 12.5 }}>
          <option value="">Select a state…</option>
          {STATES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {!state ? (
        <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-4)' }}>Pick a state to see relevant state exams, government colleges, and scholarships.</p>
      ) : (
        <div className="space-y-3">
          {!covered && (
            <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)', fontStyle: 'italic' }}>Detailed coverage for {state} is still expanding — showing general guidance below.</p>
          )}
          <div>
            <p style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 600, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>State Exam</p>
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>{info.stateExam}</p>
          </div>
          <div>
            <p style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 600, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Notable Government Institutes</p>
            <div className="flex flex-wrap gap-1.5">
              {info.govtColleges.map(c => (
                <span key={c} style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-2)', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 999, padding: '3px 10px' }}>{c}</span>
              ))}
            </div>
          </div>
          <div>
            <p style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 600, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Scholarships</p>
            <div className="flex flex-wrap gap-1.5">
              {info.scholarships.map(s => (
                <span key={s} style={{ fontFamily: 'Inter', fontSize: 11.5, color: '#166534', background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 999, padding: '3px 10px' }}>{s}</span>
              ))}
            </div>
          </div>
          <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', marginTop: 4 }}>Illustrative starting points — exam names, eligibility, and scholarship terms change; always verify on the official state/central portal before applying.</p>
        </div>
      )}
    </div>
  )
}
