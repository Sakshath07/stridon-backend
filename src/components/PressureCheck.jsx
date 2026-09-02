// src/components/PressureCheck.jsx
// ── "Pressure-Adjusted Fit" — the differentiator feature ──────────────────
// Every stream-recommendation tool (including STRIDON's own XAI tab) answers
// "what fits you, based on your answers." None of them ask the harder
// question: how much of "your answers" is actually you, versus family/peer
// pressure baked in before you ever opened the app?
//
// This is directly motivated by real data: parental-pressure-driven stream
// mismatch is a well-documented phenomenon in Indian education research
// (see stridon-backend/ml/dataset_generator.py — PRESSURE_MISMATCH_RATE,
// added in the ML-realism pass). This widget makes that same signal visible
// to the student themselves, live, using the app's own predictor.
//
// How it works: we take the recommendation the rest of the page is already
// showing (the `baseline` prop — whichever engine actually answered), then
// re-run THAT SAME ENGINE with the student's interest answers swapped to
// whatever they say they'd pick "if nobody else's opinion counted." If the
// two predictions diverge, that gap IS the signal. No other career-guidance
// app surfaces this because none of them ask the counterfactual question.
//
// Both sides must come from one engine. This card used to always call the
// local predictStream() for its left-hand column while the page headline
// showed the Python backend's verdict — so a student recommended "Science
// (57%)" at the top of the page was told, in this card, that their
// questionnaire result was "Humanities (38%)". Same screen, same student,
// two different models quoted as if they were one. See lib/streamResult.js.

import { useState, useEffect } from 'react'
import { predictStream } from '../lib/mlPredictor'
import { predictWithInterestOverride } from '../lib/streamResult'
import { createShareLink, subscribeMyShareLinks, revokeShareLink } from '../lib/shareLinks'

const INTEREST_OPTIONS = [
  { key: 'stem',       label: 'Science / Tech',  emoji: '⚗️' },
  { key: 'arts',       label: 'Arts / Design',   emoji: '🎨' },
  { key: 'commerce',   label: 'Commerce',        emoji: '📈' },
  { key: 'humanities', label: 'Humanities',      emoji: '📚' },
]

const INFLUENCE_LEVELS = [
  { key: 'none',  label: 'Not really — this was my own call' },
  { key: 'some',  label: 'A bit — some family/friend opinion in the mix' },
  { key: 'a-lot', label: 'A lot — I felt pushed toward a particular choice' },
]

const STORE_KEY = 'stridonPressureCheck'

function readStored() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || 'null') } catch { return null }
}
function writeStored(v) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(v)) } catch { /* noop */ }
}

// Phase 5 of the "ideas" build: a read-only link a student can hand a
// parent/counsellor, showing exactly this comparison card and nothing else
// — see lib/shareLinks.js for what's actually stored and why. Kept as its
// own component so the share/manage state doesn't tangle with the
// comparison logic above it.
function ShareLinkPanel({ uid, snapshot }) {
  const [links, setLinks] = useState([])
  const [creating, setCreating] = useState(false)
  const [copiedToken, setCopiedToken] = useState(null)
  const [showManage, setShowManage] = useState(false)

  useEffect(() => {
    if (!uid) return
    return subscribeMyShareLinks(uid, setLinks, () => {})
  }, [uid])

  const activeLinks = links.filter(l => !l.revoked)

  async function handleCreate() {
    if (creating) return
    setCreating(true)
    try {
      const token = await createShareLink(uid, snapshot)
      const url = `${window.location.origin}/shared/pressure/${token}`
      await navigator.clipboard?.writeText(url).catch(() => {})
      setCopiedToken(token)
      setShowManage(true)
      setTimeout(() => setCopiedToken(c => (c === token ? null : c)), 3000)
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="p-3" style={{ borderTop: '1px solid var(--border)' }}>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <button
          onClick={handleCreate} disabled={creating}
          style={{
            fontFamily: 'Inter', fontSize: 12, fontWeight: 600, color: '#7C3AED',
            background: '#7C3AED12', border: '1px solid #7C3AED35', borderRadius: 8,
            padding: '7px 12px', cursor: creating ? 'wait' : 'pointer',
          }}
        >{creating ? 'Creating link…' : '🔗 Share with someone'}</button>
        {activeLinks.length > 0 && (
          <button
            onClick={() => setShowManage(s => !s)}
            style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-3)', background: 'none', border: 'none', cursor: 'pointer' }}
          >{showManage ? 'Hide' : `${activeLinks.length} active link${activeLinks.length > 1 ? 's' : ''}`}</button>
        )}
      </div>

      {copiedToken && (
        <p style={{ fontFamily: 'Inter', fontSize: 11, color: '#16A34A', marginTop: 8 }}>Link copied — it stays live for 30 days, and you can revoke it any time below.</p>
      )}

      {showManage && (
        <div style={{ marginTop: 10 }}>
          {activeLinks.length === 0 && <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)' }}>No active links.</p>}
          {activeLinks.map(l => (
            <div key={l.token} className="flex items-center justify-between gap-2" style={{ padding: '5px 0' }}>
              <span style={{ fontFamily: 'monospace', fontSize: 10.5, color: 'var(--ink-4)' }}>…{l.token.slice(-8)}</span>
              <button
                onClick={() => revokeShareLink(l.token)}
                style={{ fontFamily: 'Inter', fontSize: 10.5, color: '#EF4444', background: '#EF444412', border: '1px solid #EF444435', borderRadius: 6, padding: '3px 8px', cursor: 'pointer' }}
              >Revoke</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function PressureCheck({ userProfile, testResults, streamMeta, baseline }) {
  const [influence, setInfluence] = useState(null)
  const [selfPick, setSelfPick] = useState(null)
  const [goalInfluence, setGoalInfluence] = useState(null)
  const [adjusted, setAdjusted] = useState(null)
  const [engine, setEngine] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const stored = readStored()
    if (stored) {
      setInfluence(stored.influence || null)
      setSelfPick(stored.selfPick || null)
      setGoalInfluence(stored.goalInfluence || null)
    }
  }, [])

  useEffect(() => {
    writeStored({ influence, selfPick, goalInfluence })
  }, [influence, selfPick, goalInfluence])

  // The left-hand column is the page's actual recommendation, never a
  // separately-computed one. predictStream() is only the last-resort default
  // for a caller that didn't pass a baseline at all.
  const actual = baseline || predictStream(userProfile, testResults)
  const askSelfPick = influence && influence !== 'none'
  const baselineKey = actual.recommended

  useEffect(() => {
    if (!askSelfPick || !selfPick) { setAdjusted(null); setEngine(null); return }
    let cancelled = false
    setBusy(true)
    predictWithInterestOverride(userProfile, testResults, selfPick, actual)
      .then(({ result, engine: usedEngine }) => {
        if (cancelled) return
        setAdjusted(result)
        setEngine(usedEngine)
      })
      .finally(() => { if (!cancelled) setBusy(false) })
    return () => { cancelled = true }
    // Keyed off baselineKey rather than the `actual` object so this doesn't
    // re-fire (and re-hit the backend) on every parent render.
  }, [askSelfPick, selfPick, userProfile, testResults, baselineKey])

  const showComparison = askSelfPick && selfPick && adjusted
  const diverges = adjusted && adjusted.recommended !== actual.recommended

  return (
    <div className="card p-5">
      <div className="flex items-start gap-2 mb-1">
        <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>🪞 Pressure-Adjusted Fit</p>
        <span style={{ fontFamily: 'Inter', fontSize: 9.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.04em', color: '#7C3AED', background: '#7C3AED14', border: '1px solid #7C3AED35', borderRadius: 6, padding: '2px 7px' }}>New</span>
      </div>
      <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', lineHeight: 1.6, marginBottom: 16 }}>
        Your stream recommendation is built from your questionnaire answers — but questionnaire answers can carry
        someone else's opinion without you noticing. This checks for that gap.
      </p>

      <div style={{ marginBottom: 16 }}>
        <p style={{ fontFamily: 'Inter', fontSize: 11.5, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 8 }}>
          Honestly — how much did family or friends shape your interest area answers?
        </p>
        <div className="flex flex-col gap-2">
          {INFLUENCE_LEVELS.map(opt => (
            <button
              key={opt.key}
              onClick={() => setInfluence(opt.key)}
              style={{
                textAlign: 'left', padding: '8px 12px', borderRadius: 10, cursor: 'pointer',
                fontFamily: 'Inter', fontSize: 12, fontWeight: 500,
                background: influence === opt.key ? '#7C3AED14' : 'var(--surface-2)',
                border: influence === opt.key ? '1px solid #7C3AED60' : '1px solid var(--border)',
                color: influence === opt.key ? '#7C3AED' : 'var(--ink-2)',
              }}
            >{opt.label}</button>
          ))}
        </div>
      </div>

      {askSelfPick && (
        <div style={{ marginBottom: 16 }}>
          <p style={{ fontFamily: 'Inter', fontSize: 11.5, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 8 }}>
            If nobody else's opinion counted at all — which would you actually pick?
          </p>
          <div className="grid grid-cols-2 gap-2">
            {INTEREST_OPTIONS.map(opt => (
              <button
                key={opt.key}
                onClick={() => setSelfPick(opt.key)}
                style={{
                  padding: '10px 12px', borderRadius: 10, cursor: 'pointer', textAlign: 'left',
                  fontFamily: 'Inter', fontSize: 12.5, fontWeight: 600,
                  background: selfPick === opt.key ? '#7C3AED14' : 'var(--surface-2)',
                  border: selfPick === opt.key ? '1px solid #7C3AED60' : '1px solid var(--border)',
                  color: selfPick === opt.key ? '#7C3AED' : 'var(--ink-2)',
                }}
              >{opt.emoji} {opt.label}</button>
            ))}
          </div>
        </div>
      )}

      {askSelfPick && selfPick && busy && (
        <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', background: 'var(--surface-2)', borderRadius: 10, padding: '10px 12px' }}>
          Re-running your recommendation without that influence…
        </p>
      )}

      {askSelfPick && selfPick && !busy && engine === 'unavailable' && (
        <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#B45309', background: '#B4530912', borderRadius: 10, padding: '10px 12px', lineHeight: 1.6 }}>
          Can't run this check right now — your recommendation came from the trained AI model, and it isn't reachable
          at the moment. Rather than compare it against a different, simpler predictor (which would show you a "gap"
          that's really just two models disagreeing), this waits until the model is back.
        </p>
      )}

      {showComparison && (
        <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)' }}>
          <div className="grid grid-cols-2">
            <div className="p-3" style={{ background: 'var(--surface-2)', borderRight: '1px solid var(--border)' }}>
              <p style={{ fontFamily: 'Inter', fontSize: 9.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>Your questionnaire result</p>
              <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 15, color: streamMeta[actual.recommended]?.color }}>
                {streamMeta[actual.recommended]?.emoji} {streamMeta[actual.recommended]?.name}
              </p>
              <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', marginTop: 2 }}>{actual.confidence}% confidence</p>
            </div>
            <div className="p-3">
              <p style={{ fontFamily: 'Inter', fontSize: 9.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>Pressure-removed result</p>
              <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 15, color: streamMeta[adjusted.recommended]?.color }}>
                {streamMeta[adjusted.recommended]?.emoji} {streamMeta[adjusted.recommended]?.name}
              </p>
              <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', marginTop: 2 }}>{adjusted.confidence}% confidence</p>
            </div>
          </div>

          <div className="p-3" style={{ background: diverges ? '#B4530912' : '#16A34A12', borderTop: '1px solid var(--border)' }}>
            {diverges ? (
              <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#B45309', lineHeight: 1.6 }}>
                <strong>There's a gap.</strong> Your questionnaire points to {streamMeta[actual.recommended]?.name}, but
                what you'd genuinely pick points to {streamMeta[adjusted.recommended]?.name}. This doesn't mean either
                answer is "wrong" — it means it's worth sitting with this before committing. Talk it through with
                someone you trust, using this gap as the starting point rather than a verdict.
              </p>
            ) : (
              <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#16A34A', lineHeight: 1.6 }}>
                <strong>Good sign.</strong> Even with outside opinion factored out, you land on the same stream. That's
                a real signal this recommendation reflects what you actually want, not just what was suggested to you.
              </p>
            )}
          </div>

          <div className="p-2" style={{ borderTop: '1px solid var(--border)' }}>
            <p style={{ fontFamily: 'Inter', fontSize: 10, color: 'var(--ink-4)', textAlign: 'center' }}>
              Both columns computed by the same engine — {engine === 'backend'
                ? 'the trained ML model (Random Forest + SHAP)'
                : 'the on-device predictor'}.
            </p>
          </div>

          {userProfile?.uid && (
            <ShareLinkPanel
              uid={userProfile.uid}
              snapshot={{
                firstName: (userProfile?.name || 'A student').split(' ')[0],
                actualStream: actual.recommended,
                actualConfidence: actual.confidence,
                adjustedStream: adjusted.recommended,
                adjustedConfidence: adjusted.confidence,
                diverges,
                influence,
              }}
            />
          )}
        </div>
      )}

      {!askSelfPick && influence === 'none' && (
        <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#16A34A', background: '#16A34A12', borderRadius: 10, padding: '10px 12px' }}>
          Good sign — if this was genuinely your own call, your questionnaire result is likely a clean read on your actual fit.
        </p>
      )}
    </div>
  )
}
