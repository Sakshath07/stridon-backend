// src/pages/Admin.jsx
// Internal operator dashboard: (1) who's using STRIDON, in full structured
// detail — profile, tests, integrity, streaks, tasks, adaptive engine — all
// live, and (2) every external resource the app depends on and how much
// each is actually being used.
//
// Everything here is read straight from Firestore via onSnapshot listeners
// (lib/adminData.js), not fetched from a backend endpoint. That's what
// makes it live: a student finishing a test writes to Firestore directly
// (see Tests.jsx), and the listener fires the instant that write lands —
// this page updates with no refresh, no polling. It's also what makes the
// dashboard usable with no backend process running at all; the backend is
// only needed for the one privileged write left (resetting usage counters).
//
// Access is the separate Firebase-based admin login
// (components/AdminRoute.jsx → lib/adminAuth.js), not a student account.

import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import { LIVE_DATA_SEED } from '../data/liveDataSeed'
import { resetResourceCounts } from '../lib/adminApi'
import { adminLogout, getAdminUser, watchAdminAuth } from '../lib/adminAuth'
import {
  subscribeUsers, subscribeAllTestResults, subscribeUserExtras,
  subscribeResourceUsage, subscribeCommunity, testsForUser, summarizeTests, deleteUserData,
} from '../lib/adminData'

// ── small display helpers ────────────────────────────────────────────────

function fmtDate(v) {
  const ms = v?.toMillis ? v.toMillis() : (typeof v === 'number' ? v : null)
  if (!ms) return '—'
  try { return new Date(ms).toLocaleString() } catch { return '—' }
}

function fmtRelative(v) {
  const ms = v?.toMillis ? v.toMillis() : (typeof v === 'number' ? v : null)
  if (!ms) return 'never'
  const mins = Math.round((Date.now() - ms) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.round(hrs / 24)}d ago`
}

const GRADE_COLOR = g => (g === 'A+' || g === 'A') ? '#16A34A' : g === 'B' ? '#4F6EF7' : g === 'C' ? '#F59E0B' : '#EF4444'
const ENGAGEMENT_COLOR = { high: '#16A34A', medium: '#F59E0B', low: '#EF4444' }

// Mirrors the label/icon/note sets in StreamExplanation.jsx so a learning
// style or personality archetype reads the same way to an admin as it does
// to the student who was told it. Duplicated rather than imported because
// that file's copies are written for a first-person student-facing tone.
const LEARN_STYLE = {
  visual:      { name: 'Visual Learner',     icon: '👁️', note: 'diagrams, charts, and colour-coded notes' },
  auditory:    { name: 'Auditory Learner',   icon: '🎧', note: 'listening and discussion' },
  reading:     { name: 'Reading/Writing',    icon: '📖', note: 'written notes and in-depth reading' },
  kinesthetic: { name: 'Kinesthetic Learner', icon: '🛠️', note: 'hands-on experiments and problem-solving' },
}
const PERSONALITY_ARCHETYPE = {
  analytical: { name: 'Analytical Thinker', icon: '🔬', note: 'breaks problems into logical, measurable pieces' },
  creative:   { name: 'Creative Mind',      icon: '🎨', note: 'finds unconventional approaches' },
  methodical: { name: 'Methodical Worker',  icon: '📋', note: 'builds mastery through structured, step-by-step effort' },
  logical:    { name: 'Logical Reasoner',   icon: '🧩', note: 'pattern recognition and deductive reasoning' },
  leader:     { name: 'Natural Leader',     icon: '🎯', note: 'gravitates toward organising and directing others' },
  empathetic: { name: 'Empathetic Helper',  icon: '💙', note: 'strength lies in understanding and supporting people' },
}
// interestArea is the raw majority-vote bucket from 3 questionnaire
// questions; recommendedStream is the model's actual output — these can
// legitimately disagree (see PressureCheck.jsx), which is exactly why both
// are shown, separately labeled, rather than picking one to display.
const STREAM_META = {
  stem:       { name: 'Science (PCM/PCB)', color: '#4F6EF7', emoji: '⚗️' },
  arts:       { name: 'Arts',              color: '#EC4899', emoji: '🎨' },
  commerce:   { name: 'Commerce',          color: '#F97316', emoji: '📈' },
  humanities: { name: 'Humanities',        color: '#16A34A', emoji: '📚' },
}
const BIG_FIVE = [
  { key: 'openness',          label: 'Openness' },
  { key: 'conscientiousness', label: 'Conscientiousness' },
  { key: 'extraversion',      label: 'Extraversion' },
  { key: 'agreeableness',     label: 'Agreeableness' },
  { key: 'neuroticism',       label: 'Neuroticism' },
]

// Phase D's confidence "skills" axis — same keys as lib/confidence.js's
// TASK_TYPE_TO_SKILL targets, just for display here.
const SKILL_LABELS = {
  analytical: 'Analytical', creativity: 'Creativity', leadership: 'Leadership',
  communication: 'Communication', problem_solving: 'Problem-solving',
}

function integrityStyle(violations) {
  if (!violations) return { label: 'Clean', color: '#16A34A', bg: '#16A34A14', border: '#16A34A35' }
  if (violations <= 3) return { label: `${violations} flag${violations > 1 ? 's' : ''}`, color: '#B45309', bg: '#B4530912', border: '#B4530935' }
  return { label: `${violations} flags`, color: '#EF4444', bg: '#EF444414', border: '#EF444435' }
}

// Mirrors StreakContext.jsx's getLevel() thresholds — display-only here, so
// duplicated rather than imported (that context is student-session-scoped).
// Keep these two in sync if the leveling curve ever changes.
function levelInfo(xp = 0) {
  if (xp < 100)  return { level: 1, title: 'Beginner', color: '#9CA3AF' }
  if (xp < 300)  return { level: 2, title: 'Explorer', color: '#22C55E' }
  if (xp < 600)  return { level: 3, title: 'Learner',  color: '#4F6EF7' }
  if (xp < 1000) return { level: 4, title: 'Scholar',  color: '#7C3AED' }
  if (xp < 1500) return { level: 5, title: 'Achiever', color: '#F97316' }
  if (xp < 2200) return { level: 6, title: 'Expert',   color: '#EF4444' }
  return { level: 7, title: 'Master', color: '#F59E0B' }
}

function matchesQuery(haystack, q) {
  return haystack.some(v => String(v ?? '').toLowerCase().includes(q))
}

// True when a student's raw questionnaire-interest bucket disagrees with
// the model's actual recommendation — the same signal PressureCheck.jsx
// surfaces to the student. Shared by the per-student profile card and the
// cohort rollup below so "gap rate" always means the same thing in both
// places.
function hasInterestGap(u) {
  return !!(u.interestArea && u.recommendedStream && u.interestArea !== u.recommendedStream)
}

// ── shared bits ───────────────────────────────────────────────────────────

function StatCard({ label, value, sub, color = 'var(--primary)' }) {
  return (
    <div className="card p-4">
      <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 6 }}>{label}</p>
      <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 24, color }}>{value}</p>
      {sub && <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginTop: 3 }}>{sub}</p>}
    </div>
  )
}

function Section({ icon, title, right, children }) {
  return (
    <div className="card p-5" style={{ marginBottom: 16 }}>
      <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
        <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13.5, color: 'var(--ink)' }}>{icon} {title}</p>
        {right}
      </div>
      {children}
    </div>
  )
}

function Pill({ children, color = 'var(--ink-3)', bg = 'var(--surface-2)', border = 'var(--border)' }) {
  return (
    <span style={{
      display: 'inline-block', fontFamily: 'Inter', fontSize: 11, fontWeight: 600,
      color, background: bg, border: `1px solid ${border}`, borderRadius: 999, padding: '3px 9px', margin: '0 5px 5px 0',
    }}>{children}</span>
  )
}

function AdminHeader({ onSignOut }) {
  const user = getAdminUser()
  return (
    <div style={{ borderBottom: '1px solid var(--border)', background: 'var(--surface)', position: 'sticky', top: 0, zIndex: 20 }}>
      <div className="max-w-5xl mx-auto px-4 flex items-center justify-between" style={{ height: 56 }}>
        <div className="flex items-center gap-2">
          <Logo size={24} animate={false} />
          <span style={{
            fontFamily: 'Inter', fontSize: 9.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em',
            color: '#7C3AED', background: '#7C3AED14', border: '1px solid #7C3AED35', borderRadius: 6, padding: '2px 7px',
          }}>Admin</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: 'Inter', fontSize: 10.5, color: '#16A34A' }}>
            <span style={{ width: 6, height: 6, borderRadius: 999, background: '#16A34A', display: 'inline-block' }} />
            live
          </span>
        </div>
        <div className="flex items-center gap-3">
          {user?.email && <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>{user.email}</span>}
          <button
            onClick={onSignOut}
            style={{ fontFamily: 'Inter', fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 12px', cursor: 'pointer' }}
          >Sign out</button>
        </div>
      </div>
    </div>
  )
}

// ── resource usage ───────────────────────────────────────────────────────

const RESOURCE_STATUS_STYLE = {
  active:  { label: 'in use',  color: '#16A34A', bg: '#16A34A14', border: '#16A34A35' },
  idle:    { label: 'unused',  color: 'var(--ink-4)', bg: 'var(--surface-2)', border: 'var(--border)' },
  failing: { label: 'failing', color: '#EF4444', bg: '#EF444414', border: '#EF444435' },
}

function ResourceRow({ r }) {
  const style = RESOURCE_STATUS_STYLE[r.status] || RESOURCE_STATUS_STYLE.idle
  return (
    <div className="p-2.5 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', marginBottom: 6 }}>
      <div className="flex items-start justify-between gap-3">
        <div style={{ minWidth: 0 }}>
          <p style={{ fontFamily: 'Inter', fontSize: 12.5, fontWeight: 600, color: 'var(--ink)' }}>
            {r.name}<span style={{ fontWeight: 400, color: 'var(--ink-4)' }}> · {r.provider}</span>
          </p>
          <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginTop: 2, lineHeight: 1.5 }}>{r.purpose}</p>
          <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', marginTop: 3 }}>
            {r.side === 'both' ? 'browser + server' : r.side === 'client' ? 'browser' : 'server'}
            {r.env ? ` · ${r.env}` : ''} · last used {fmtRelative(r.lastUsedAt)}
            {r.fail > 0 ? ` · ${r.fail} failed` : ''}
          </p>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 18, color: r.count ? 'var(--ink)' : 'var(--ink-4)' }}>{r.count.toLocaleString()}</p>
          <p style={{ fontFamily: 'Inter', fontSize: 9.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em' }}>calls</p>
          <span style={{ display: 'inline-block', marginTop: 4, fontFamily: 'Inter', fontSize: 10, fontWeight: 600, color: style.color, background: style.bg, border: `1px solid ${style.border}`, borderRadius: 999, padding: '2px 8px' }}>{style.label}</span>
        </div>
      </div>
    </div>
  )
}

// ── cohort rollup row ────────────────────────────────────────────────────
// Phase 4 of the "ideas" build: a school/board-level view is just this same
// live data (users + allTestResults, already subscribed on this page)
// grouped differently — no new listener, no new Firestore read.

const STREAM_ORDER = ['stem', 'arts', 'commerce', 'humanities']

function CohortRow({ cohort }) {
  return (
    <div className="p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', marginBottom: 8 }}>
      <div className="flex items-start justify-between gap-3 flex-wrap" style={{ marginBottom: 8 }}>
        <div>
          <p style={{ fontFamily: 'Inter', fontSize: 12.5, fontWeight: 700, color: 'var(--ink)' }}>{cohort.board}</p>
          <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)' }}>
            {cohort.count} student{cohort.count === 1 ? '' : 's'}
            {cohort.avgScore != null ? ` · avg ${cohort.avgScore}%` : ''}
            {cohort.avgViolations > 0 ? ` · ${cohort.avgViolations} avg integrity flags` : ''}
          </p>
        </div>
        {cohort.gapRate != null && (
          <span style={{
            fontFamily: 'Inter', fontSize: 10.5, fontWeight: 600, borderRadius: 999, padding: '3px 9px',
            color: cohort.gapRate >= 30 ? '#B45309' : 'var(--ink-3)',
            background: cohort.gapRate >= 30 ? '#B4530912' : 'var(--surface)',
            border: `1px solid ${cohort.gapRate >= 30 ? '#B4530935' : 'var(--border)'}`,
          }}>{cohort.gapRate}% pressure-gap rate</span>
        )}
      </div>

      {cohort.recommendedCount > 0 && (
        <>
          <div className="flex" style={{ height: 8, borderRadius: 999, overflow: 'hidden', background: 'var(--border)' }}>
            {STREAM_ORDER.map(key => {
              const pct = (cohort.streamCounts[key] / cohort.recommendedCount) * 100
              if (!pct) return null
              return <div key={key} style={{ width: `${pct}%`, background: STREAM_META[key].color }} title={`${STREAM_META[key].name}: ${cohort.streamCounts[key]}`} />
            })}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1" style={{ marginTop: 6 }}>
            {STREAM_ORDER.filter(k => cohort.streamCounts[k] > 0).map(key => (
              <span key={key} style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-3)' }}>
                <span style={{ width: 7, height: 7, borderRadius: 999, background: STREAM_META[key].color, display: 'inline-block' }} />
                {STREAM_META[key].name} ({cohort.streamCounts[key]})
              </span>
            ))}
          </div>
        </>
      )}
      {cohort.recommendedCount === 0 && (
        <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)' }}>No completed recommendations in this cohort yet.</p>
      )}
    </div>
  )
}

// ── users directory row ──────────────────────────────────────────────────

function UserRow({ u, summary, onClick, onDelete, deleting }) {
  const integrity = integrityStyle(summary.violations)
  return (
    <div
      className="w-full text-left"
      style={{
        display: 'grid', gridTemplateColumns: '1.6fr 0.8fr 0.6fr 0.7fr 0.9fr auto', alignItems: 'center', gap: 10,
        padding: '10px 12px', borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border)',
        marginBottom: 6,
      }}
    >
      <button onClick={onClick} className="text-left" style={{ minWidth: 0, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
        <p style={{ fontFamily: 'Inter', fontSize: 12.5, fontWeight: 600, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {u.name || 'Unnamed'}
        </p>
        <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.email}</p>
      </button>
      <button onClick={onClick} style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-3)', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0 }}>
        {u.board || '—'}{u.class ? ` · ${u.class}` : ''}
      </button>
      <button onClick={onClick} style={{ fontFamily: 'Inter', fontSize: 11.5, fontWeight: 600, color: 'var(--ink-2)', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0 }}>
        {summary.count} test{summary.count === 1 ? '' : 's'}
      </button>
      <button onClick={onClick} style={{ fontFamily: 'Inter', fontSize: 11.5, fontWeight: 700, color: summary.avgScore == null ? 'var(--ink-4)' : summary.avgScore >= 70 ? '#16A34A' : summary.avgScore >= 40 ? '#F59E0B' : '#EF4444', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0 }}>
        {summary.avgScore == null ? '—' : `${summary.avgScore}%`}
      </button>
      <button onClick={onClick} className="flex items-center gap-1 flex-wrap" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, justifyContent: 'flex-start' }}>
        <span style={{ fontFamily: 'Inter', fontSize: 10, fontWeight: 600, color: integrity.color, background: integrity.bg, border: `1px solid ${integrity.border}`, borderRadius: 999, padding: '2px 7px' }}>{integrity.label}</span>
        {(u.emailVerified || u.phoneVerified) && <span title="Verified" style={{ fontSize: 12 }}>✅</span>}
        {!u.profileCompleted && <span title="Profile incomplete" style={{ fontSize: 12 }}>⚠️</span>}
      </button>
      <button
        onClick={e => { e.stopPropagation(); onDelete(u) }}
        disabled={deleting}
        title="Delete this student"
        style={{ fontFamily: 'Inter', fontSize: 11, color: '#EF4444', background: '#EF444412', border: '1px solid #EF444435', borderRadius: 8, padding: '4px 8px', cursor: deleting ? 'wait' : 'pointer', flexShrink: 0 }}
      >{deleting ? '…' : '🗑'}</button>
    </div>
  )
}

// ── detail: test results table ───────────────────────────────────────────

function TestRow({ t }) {
  const [open, setOpen] = useState(false)
  const pr = t.proctoringReport || {}
  const integrity = integrityStyle(pr.totalViolations || 0)
  return (
    <div style={{ borderBottom: '1px solid var(--border)' }}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full text-left"
        style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.6fr 0.6fr 0.9fr 0.8fr auto', alignItems: 'center', gap: 8, padding: '9px 4px', background: 'none', border: 'none', cursor: 'pointer' }}
      >
        <span style={{ fontFamily: 'Inter', fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>{t.subjectLabel || t.subjectId}</span>
        <span style={{ fontFamily: 'Inter', fontSize: 12, fontWeight: 700, color: (t.percentage ?? 0) >= 70 ? '#16A34A' : (t.percentage ?? 0) >= 40 ? '#F59E0B' : '#EF4444' }}>
          {t.percentage ?? t.score}%
        </span>
        <span style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 700, color: GRADE_COLOR(t.grade) }}>{t.grade || '—'}</span>
        <span style={{ fontFamily: 'Inter', fontSize: 11, color: ENGAGEMENT_COLOR[t.engagementLevel] || 'var(--ink-3)' }}>
          {t.engagementScore ?? '—'}{t.engagementLevel ? ` · ${t.engagementLevel}` : ''}
        </span>
        <span style={{ fontFamily: 'Inter', fontSize: 10, fontWeight: 600, color: integrity.color, background: integrity.bg, border: `1px solid ${integrity.border}`, borderRadius: 999, padding: '2px 7px', justifySelf: 'start' }}>
          {integrity.label}
        </span>
        <span style={{ fontFamily: 'Inter', fontSize: 10, color: 'var(--ink-4)', whiteSpace: 'nowrap' }}>{fmtRelative(t.createdAt)}</span>
      </button>
      {open && (
        <div className="p-2.5" style={{ background: 'var(--surface-2)', borderRadius: 8, margin: '0 4px 8px' }}>
          <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', marginBottom: 6 }}>{fmtDate(t.createdAt)} · {t.total ? `${t.score}/${t.total} correct` : ''} · avg response {t.avgResponseTime ?? '—'}s</p>
          <div className="flex flex-wrap gap-1.5">
            <Pill>tab switches: {pr.tabSwitches ?? 0}</Pill>
            <Pill>blur events: {pr.blurEvents ?? 0}</Pill>
            <Pill>copy attempts: {pr.copyAttempts ?? 0}</Pill>
            <Pill>fullscreen exits: {pr.fullscreenExits ?? 0}</Pill>
          </div>
          {pr.violationLog?.length > 0 && (
            <div style={{ marginTop: 8 }}>
              {pr.violationLog.map((v, i) => (
                <p key={i} style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-3)' }}>{v.time} — {v.detail}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── cognitive profile: highlighted learning-style + personality read-out ──
// This is everything computed from the student's questionnaire answers
// (see data/questionnaire.js's computeLearningStyle/computePersonality/
// computeInterestArea/computeOceanProfile, saved onto the user doc by
// Questionnaire.jsx) — the actual point of the assessment, and previously
// not shown anywhere on this page at all.

function HighlightCard({ icon, eyebrow, name, note, color }) {
  return (
    <div className="p-4 rounded-xl" style={{ background: `${color}12`, border: `1px solid ${color}35` }}>
      <p style={{ fontFamily: 'Inter', fontSize: 9.5, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>{eyebrow}</p>
      <div className="flex items-center gap-2" style={{ marginBottom: 4 }}>
        <span style={{ fontSize: 22 }}>{icon}</span>
        <span style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 15, color: 'var(--ink)' }}>{name}</span>
      </div>
      <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-3)', lineHeight: 1.5 }}>{note}</p>
    </div>
  )
}

function BigFiveBar({ label, value }) {
  const v = Math.max(0, Math.min(100, value ?? 0))
  return (
    <div style={{ marginBottom: 8 }}>
      <div className="flex items-center justify-between" style={{ marginBottom: 3 }}>
        <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-3)' }}>{label}</span>
        <span style={{ fontFamily: 'Inter', fontSize: 11, fontWeight: 700, color: 'var(--ink)' }}>{value ?? '—'}</span>
      </div>
      <div style={{ height: 6, borderRadius: 999, background: 'var(--surface-2)', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${v}%`, background: 'linear-gradient(90deg,#4F6EF7,#7C3AED)', borderRadius: 999 }} />
      </div>
    </div>
  )
}

function CognitiveProfileSection({ user, confidence }) {
  if (!user.questionnaireCompleted) {
    return (
      <div className="p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', marginBottom: 16 }}>
        <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>Questionnaire not completed yet — no learning-style, personality, or interest data available.</p>
      </div>
    )
  }

  const learn = LEARN_STYLE[user.learningStyle]
  const person = PERSONALITY_ARCHETYPE[user.personality]
  const rawInterest = STREAM_META[user.interestArea]
  const recommended = STREAM_META[user.recommendedStream]
  const gap = hasInterestGap(user)

  return (
    <div style={{ marginBottom: 16 }}>
      <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)', marginBottom: 8 }}>🧠 Learning Profile</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" style={{ marginBottom: 12 }}>
        {learn
          ? <HighlightCard icon={learn.icon} eyebrow="Learning style" name={learn.name} note={learn.note} color="#4F6EF7" />
          : <HighlightCard icon="❔" eyebrow="Learning style" name="Unknown" note={user.learningStyle || '—'} color="var(--ink-4)" />}
        {person
          ? <HighlightCard icon={person.icon} eyebrow="Personality" name={person.name} note={person.note} color="#7C3AED" />
          : <HighlightCard icon="❔" eyebrow="Personality" name="Unknown" note={user.personality || '—'} color="var(--ink-4)" />}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
          <p style={{ fontFamily: 'Inter', fontSize: 10.5, fontWeight: 700, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 8 }}>Big Five (OCEAN)</p>
          {user.oceanProfile
            ? BIG_FIVE.map(t => <BigFiveBar key={t.key} label={t.label} value={user.oceanProfile[t.key]} />)
            : <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)' }}>Not available.</p>}
        </div>

        <div className="p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
          <p style={{ fontFamily: 'Inter', fontSize: 10.5, fontWeight: 700, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 8 }}>
            Confidence <span style={{ fontWeight: 400, textTransform: 'none' }}>(subjects + skills)</span>
          </p>
          {confidence?.subjects && Object.keys(confidence.subjects).length > 0 &&
            Object.entries(confidence.subjects).map(([k, v]) => <BigFiveBar key={k} label={k} value={v} />)}
          {confidence?.skills && Object.keys(confidence.skills).length > 0 &&
            Object.entries(confidence.skills).map(([k, v]) => <BigFiveBar key={k} label={SKILL_LABELS[k] || k} value={v} />)}
          {(!confidence?.subjects || !Object.keys(confidence.subjects).length) && (!confidence?.skills || !Object.keys(confidence.skills).length) && (
            <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)' }}>No confidence data yet.</p>
          )}
        </div>

        <div className="p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
          <p style={{ fontFamily: 'Inter', fontSize: 10.5, fontWeight: 700, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 8 }}>Interest vs. Recommendation</p>
          <div className="flex items-center justify-between" style={{ padding: '3px 0' }}>
            <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-3)' }}>Questionnaire interest</span>
            <span style={{ fontFamily: 'Inter', fontSize: 11.5, fontWeight: 700, color: rawInterest?.color || 'var(--ink-4)' }}>
              {rawInterest ? `${rawInterest.emoji} ${rawInterest.name}` : (user.interestArea || '—')}
            </span>
          </div>
          <div className="flex items-center justify-between" style={{ padding: '3px 0' }}>
            <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-3)' }}>Model recommendation</span>
            <span style={{ fontFamily: 'Inter', fontSize: 11.5, fontWeight: 700, color: recommended?.color || 'var(--ink-4)' }}>
              {recommended
                ? `${recommended.emoji} ${recommended.name}${user.recommendedStreamConfidence != null ? ` (${user.recommendedStreamConfidence}%)` : ''}`
                : (user.recommendedStream || 'not recorded')}
            </span>
          </div>
          {!recommended && !user.recommendedStream && (
            <p style={{ fontFamily: 'Inter', fontSize: 10, color: 'var(--ink-4)', marginTop: 2 }}>
              Completed before this was tracked — will populate next time they retake the questionnaire.
            </p>
          )}
          {gap && (
            <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: '#B45309', marginTop: 6, lineHeight: 1.5 }}>
              ⚠️ These disagree — worth a look at their Pressure Check on the Stream Explanation page.
            </p>
          )}
          {(user.totalQuestionnaireTime || user.avgResponseTime) && (
            <p style={{ fontFamily: 'Inter', fontSize: 10, color: 'var(--ink-4)', marginTop: 8 }}>
              Took {user.totalQuestionnaireTime ? `${user.totalQuestionnaireTime}s` : '—'} total · avg {user.avgResponseTime ? `${user.avgResponseTime}s` : '—'}/question
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

function AcademicProfileSection({ user }) {
  const hasAny = user.school || user.state || user.district || user.favouriteSubjects?.length || user.weakSubjects?.length || user.interests?.length || user.goal
  return (
    <div style={{ marginBottom: 16 }}>
      <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)', marginBottom: 8 }}>🎓 Academic Profile</p>
      <div className="p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
        {!hasAny && <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)' }}>No profile details entered yet.</p>}

        {(user.school || user.state || user.district) && (
          <div className="flex items-center justify-between" style={{ padding: '3px 0' }}>
            <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-3)' }}>School / location</span>
            <span style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink)', textAlign: 'right' }}>
              {[user.school, user.district, user.state].filter(Boolean).join(' · ') || '—'}
            </span>
          </div>
        )}
        {user.studyHoursPerDay != null && (
          <div className="flex items-center justify-between" style={{ padding: '3px 0' }}>
            <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-3)' }}>Study hours / day</span>
            <span style={{ fontFamily: 'Inter', fontSize: 11.5, fontWeight: 600, color: 'var(--ink)' }}>{user.studyHoursPerDay}h</span>
          </div>
        )}
        {user.goal && (
          <div style={{ padding: '3px 0' }}>
            <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-3)' }}>Goal</span>
            <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink)', marginTop: 2, lineHeight: 1.5 }}>{user.goal}</p>
          </div>
        )}

        {user.favouriteSubjects?.length > 0 && (
          <div style={{ marginTop: 8 }}>
            <span style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.04em' }}>Favourite subjects</span>
            <div style={{ marginTop: 4 }}>{user.favouriteSubjects.map(s => <Pill key={s} color="#16A34A" bg="#16A34A12" border="#16A34A35">{s}</Pill>)}</div>
          </div>
        )}
        {user.weakSubjects?.length > 0 && (
          <div style={{ marginTop: 8 }}>
            <span style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.04em' }}>Weak subjects</span>
            <div style={{ marginTop: 4 }}>{user.weakSubjects.map(s => <Pill key={s} color="#EF4444" bg="#EF444412" border="#EF444435">{s}</Pill>)}</div>
          </div>
        )}
        {user.interests?.length > 0 && (
          <div style={{ marginTop: 8 }}>
            <span style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.04em' }}>Chosen interests</span>
            <div style={{ marginTop: 4 }}>{user.interests.map(s => <Pill key={s}>{s}</Pill>)}</div>
          </div>
        )}
      </div>
    </div>
  )
}

// ── detail modal ─────────────────────────────────────────────────────────

function UserDetailModal({ user, allTestResults, onClose, onDelete, deleting }) {
  const [extras, setExtras] = useState(null)
  const [testFilter, setTestFilter] = useState('')

  useEffect(() => {
    setExtras(null)
    return subscribeUserExtras(user.uid, setExtras, () => {})
  }, [user.uid])

  const tests = useMemo(() => testsForUser(allTestResults, user.uid), [allTestResults, user.uid])
  const summary = useMemo(() => summarizeTests(tests), [tests])
  const filteredTests = useMemo(() => {
    const q = testFilter.trim().toLowerCase()
    if (!q) return tests
    return tests.filter(t => matchesQuery([t.subjectLabel, t.subjectId, t.grade], q))
  }, [tests, testFilter])

  const streak = extras?.streak
  const lvl = levelInfo(streak?.totalXP || 0)
  const rl = extras?.rlState
  const learnedStates = rl?.qTable ? Object.keys(rl.qTable).length : 0
  const tasks = extras?.dailyTasks?.tasks || []
  const tasksDone = tasks.filter(t => t.completed).length

  const pulses = extras?.pulses || []
  const latestPulse = pulses.length
    ? [...pulses].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))[0]
    : null

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 50, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '24px 16px', overflowY: 'auto' }}
    >
      <div onClick={e => e.stopPropagation()} className="card p-6" style={{ maxWidth: 760, width: '100%' }}>
        <div className="flex items-start justify-between" style={{ marginBottom: 14 }}>
          <div>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 18, color: 'var(--ink)' }}>{user.name || 'Unnamed'}</p>
            <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>{user.email} · uid {user.uid}</p>
            <div style={{ marginTop: 8 }}>
              {user.emailVerified && <Pill color="#16A34A" bg="#16A34A12" border="#16A34A35">email verified</Pill>}
              {user.phoneVerified && <Pill color="#16A34A" bg="#16A34A12" border="#16A34A35">phone verified</Pill>}
              {!user.profileCompleted && <Pill color="#B45309" bg="#B4530912" border="#B4530935">profile incomplete</Pill>}
              {!user.questionnaireCompleted && <Pill color="#B45309" bg="#B4530912" border="#B4530935">questionnaire pending</Pill>}
              {user.recommendedStream && <Pill color="#7C3AED" bg="#7C3AED12" border="#7C3AED35">→ {user.recommendedStream}</Pill>}
              {user.board && <Pill>{user.board}{user.class ? ` · ${user.class}` : ''}</Pill>}
              {user.city && <Pill>{user.city}</Pill>}
            </div>
          </div>
          <div className="flex items-center gap-3" style={{ flexShrink: 0 }}>
            <button
              onClick={() => onDelete(user)} disabled={deleting}
              style={{ fontFamily: 'Inter', fontSize: 12, fontWeight: 600, color: '#EF4444', background: '#EF444412', border: '1px solid #EF444435', borderRadius: 8, padding: '5px 10px', cursor: deleting ? 'wait' : 'pointer' }}
            >{deleting ? 'Deleting…' : '🗑 Delete student'}</button>
            <button onClick={onClose} style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', background: 'none', border: 'none', cursor: 'pointer' }}>✕ Close</button>
          </div>
        </div>

        <CognitiveProfileSection user={user} confidence={extras?.confidence} />
        <AcademicProfileSection user={user} />

        {/* ── live summary strip ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" style={{ marginBottom: 16 }}>
          <StatCard label="Tests taken" value={summary.count} sub={summary.lastAt ? `last ${fmtRelative(summary.lastAt)}` : 'none yet'} />
          <StatCard label="Avg score" value={summary.avgScore == null ? '—' : `${summary.avgScore}%`} color={summary.avgScore == null ? 'var(--ink-4)' : summary.avgScore >= 70 ? '#16A34A' : summary.avgScore >= 40 ? '#F59E0B' : '#EF4444'} />
          <StatCard label="Integrity flags" value={summary.violations} sub="across all tests" color={summary.violations ? '#B45309' : '#16A34A'} />
          <StatCard label="Streak" value={streak ? `${streak.streak || 0}d` : '—'} sub={streak ? `${streak.totalXP || 0} XP · Lv.${lvl.level} ${lvl.title}` : 'no streak data'} color={lvl.color} />
        </div>

        {/* ── test results ── */}
        <div style={{ marginBottom: 16 }}>
          <div className="flex items-center justify-between" style={{ marginBottom: 8 }}>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)' }}>📊 Test Results</p>
            {tests.length > 3 && (
              <input
                value={testFilter} onChange={e => setTestFilter(e.target.value)}
                placeholder="Filter by subject or grade…"
                className="input-field" style={{ maxWidth: 200, padding: '5px 9px', fontSize: 11.5 }}
              />
            )}
          </div>
          <div className="rounded-lg" style={{ border: '1px solid var(--border)', maxHeight: 320, overflowY: 'auto' }}>
            {tests.length === 0 && (
              <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', padding: 12 }}>No tests taken yet.</p>
            )}
            {tests.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.6fr 0.6fr 0.9fr 0.8fr auto', gap: 8, padding: '6px 4px', borderBottom: '1px solid var(--border)' }}>
                {['Subject', 'Score', 'Grade', 'Engagement', 'Integrity', 'When'].map(h => (
                  <span key={h} style={{ fontFamily: 'Inter', fontSize: 9.5, fontWeight: 700, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.04em' }}>{h}</span>
                ))}
              </div>
            )}
            {filteredTests.map(t => <TestRow key={t.id} t={t} />)}
            {tests.length > 0 && filteredTests.length === 0 && (
              <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', padding: 12 }}>No tests match "{testFilter}".</p>
            )}
          </div>
        </div>

        {/* ── today's tasks + adaptive engine + drift check-ins ── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" style={{ marginBottom: 8 }}>
          <div>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)', marginBottom: 8 }}>
              ✅ Today's Tasks {tasks.length > 0 && <span style={{ fontWeight: 400, color: 'var(--ink-4)', fontSize: 11.5 }}>({tasksDone}/{tasks.length})</span>}
            </p>
            <div className="p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              {tasks.length === 0 && <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)' }}>No tasks assigned today.</p>}
              {tasks.map(t => (
                <div key={t.id} className="flex items-center justify-between" style={{ padding: '3px 0' }}>
                  <span style={{ fontFamily: 'Inter', fontSize: 11.5, color: t.completed ? 'var(--ink-3)' : 'var(--ink-2)', textDecoration: t.completed ? 'line-through' : 'none' }}>
                    {t.icon} {t.title}
                    {t.completed && t.distracted && <span title={`${t.violations || 0} distraction(s) noted`} style={{ marginLeft: 5, fontSize: 10 }}>⚠️</span>}
                  </span>
                  <span style={{ fontFamily: 'Inter', fontSize: 10.5, color: t.completed ? '#16A34A' : 'var(--ink-4)' }}>{t.completed ? '✓' : `${t.xp}xp`}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)', marginBottom: 8 }}>🧠 Adaptive Engine</p>
            <div className="p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              {!rl && <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)' }}>No adaptive-difficulty data yet.</p>}
              {rl && (
                <>
                  <div className="flex items-center justify-between" style={{ padding: '3px 0' }}>
                    <span style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-3)' }}>States learned</span>
                    <span style={{ fontFamily: 'Inter', fontSize: 11.5, fontWeight: 600, color: 'var(--ink)' }}>{learnedStates}</span>
                  </div>
                  <div className="flex items-center justify-between" style={{ padding: '3px 0' }}>
                    <span style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-3)' }}>Exploration (ε)</span>
                    <span style={{ fontFamily: 'Inter', fontSize: 11.5, fontWeight: 600, color: 'var(--ink)' }}>{(rl.epsilon ?? 0).toFixed(2)}</span>
                  </div>
                  <div className="flex items-center justify-between" style={{ padding: '3px 0' }}>
                    <span style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-3)' }}>Updated</span>
                    <span style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)' }}>{fmtRelative(rl.updatedAt)}</span>
                  </div>
                </>
              )}
            </div>
          </div>
          <div>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)', marginBottom: 8 }}>
              🌡️ Drift Check-ins {pulses.length > 0 && <span style={{ fontWeight: 400, color: 'var(--ink-4)', fontSize: 11.5 }}>({pulses.length})</span>}
            </p>
            <div className="p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              {!latestPulse && <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)' }}>No check-ins yet — due 30 days after the questionnaire.</p>}
              {latestPulse && (
                <>
                  <div className="flex items-center justify-between" style={{ padding: '3px 0' }}>
                    <span style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-3)' }}>Last check-in</span>
                    <span style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)' }}>{fmtRelative(latestPulse.createdAt)}</span>
                  </div>
                  <div className="flex items-center justify-between" style={{ padding: '3px 0' }}>
                    <span style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-3)' }}>Implied interest</span>
                    <span style={{ fontFamily: 'Inter', fontSize: 11.5, fontWeight: 600, color: 'var(--ink)' }}>{latestPulse.impliedInterestArea || '—'}</span>
                  </div>
                  {latestPulse.drifted && (
                    <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: '#B45309', marginTop: 6, lineHeight: 1.5 }}>
                      ⚠️ Disagreed with their stored recommendation at the time.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── teacher / parent detail modals ──────────────────────────────────────
// Same fixed-overlay shape as UserDetailModal above, built from `community`
// (already-subscribed teachers/parents/classes/links/invites/materials/
// meetings — see lib/adminData.js's subscribeCommunity) and `users` (the
// existing student directory), so opening one of these costs no extra reads.

function ModalShell({ onClose, children }) {
  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 50, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '24px 16px', overflowY: 'auto' }}
    >
      <div onClick={e => e.stopPropagation()} className="card p-6" style={{ maxWidth: 640, width: '100%' }}>
        {children}
      </div>
    </div>
  )
}

function TeacherDetailModal({ teacher, community, users, onClose }) {
  const classes = (community?.classes || []).filter(c => c.teacherId === teacher.uid)
  const materials = (community?.classMaterials || []).filter(m => m.teacherId === teacher.uid)
  const meetings = (community?.meetings || []).filter(m => m.teacherId === teacher.uid)
  const invites = (community?.classInvites || []).filter(i => i.teacherId === teacher.uid)
  const studentsByClass = classes.map(c => ({
    ...c, students: (users || []).filter(u => u.classId === c.id),
  }))

  return (
    <ModalShell onClose={onClose}>
      <div className="flex items-start justify-between" style={{ marginBottom: 14 }}>
        <div>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 18, color: 'var(--ink)' }}>🧑‍🏫 {teacher.name || 'Unnamed'}</p>
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>{teacher.email} · uid {teacher.uid}</p>
          <div style={{ marginTop: 8 }}>
            {teacher.school && <Pill>{teacher.school}</Pill>}
            <Pill color="#7C3AED" bg="#7C3AED12" border="#7C3AED35">{classes.length} class{classes.length === 1 ? '' : 'es'}</Pill>
            <Pill>{fmtDate(teacher.createdAt)} joined</Pill>
          </div>
        </div>
        <button onClick={onClose} style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', background: 'none', border: 'none', cursor: 'pointer' }}>✕ Close</button>
      </div>

      <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)', marginBottom: 8 }}>Classes & Rosters</p>
      {studentsByClass.length === 0 ? (
        <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-4)', marginBottom: 14 }}>No classes created yet.</p>
      ) : studentsByClass.map(c => (
        <div key={c.id} className="p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', marginBottom: 8 }}>
          <div className="flex items-center justify-between" style={{ marginBottom: c.students.length ? 6 : 0 }}>
            <span style={{ fontFamily: 'Inter', fontSize: 12.5, fontWeight: 700, color: 'var(--ink)' }}>{c.name}</span>
            <span style={{ fontFamily: 'JetBrains Mono', fontSize: 10.5, color: 'var(--ink-4)' }}>{c.id}</span>
          </div>
          {c.students.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {c.students.map(s => (
                <span key={s.uid} style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-2)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 999, padding: '2px 8px' }}>
                  {s.name}{s.recommendedStream ? ` · ${STREAM_META[s.recommendedStream]?.name || s.recommendedStream}` : ''}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" style={{ marginTop: 14 }}>
        <div className="p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
          <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>Materials shared</p>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 18, color: 'var(--ink)' }}>{materials.length}</p>
        </div>
        <div className="p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
          <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>Meetings scheduled</p>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 18, color: 'var(--ink)' }}>{meetings.length}</p>
        </div>
        <div className="p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
          <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>Invites sent</p>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 18, color: 'var(--ink)' }}>{invites.length}</p>
          <p style={{ fontFamily: 'Inter', fontSize: 10, color: 'var(--ink-4)', marginTop: 2 }}>
            {invites.filter(i => i.status === 'accepted').length} accepted · {invites.filter(i => i.status === 'pending').length} pending
          </p>
        </div>
      </div>
    </ModalShell>
  )
}

function ParentDetailModal({ parent, community, users, onClose }) {
  const links = (community?.parentLinks || []).filter(l => l.parentId === parent.uid)
  const children = links.map(l => (users || []).find(u => u.uid === l.studentUid)).filter(Boolean)

  return (
    <ModalShell onClose={onClose}>
      <div className="flex items-start justify-between" style={{ marginBottom: 14 }}>
        <div>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 18, color: 'var(--ink)' }}>👨‍👩‍👧 {parent.name || 'Unnamed'}</p>
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>{parent.email} · uid {parent.uid}</p>
          <div style={{ marginTop: 8 }}>
            <Pill color="#16A34A" bg="#16A34A12" border="#16A34A35">{children.length} child{children.length === 1 ? '' : 'ren'} linked</Pill>
            <Pill>{fmtDate(parent.createdAt)} joined</Pill>
          </div>
        </div>
        <button onClick={onClose} style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', background: 'none', border: 'none', cursor: 'pointer' }}>✕ Close</button>
      </div>

      <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)', marginBottom: 8 }}>Linked Children</p>
      {children.length === 0 ? (
        <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-4)' }}>{links.length > 0 ? 'Linked student record not found (may have been deleted).' : 'No children linked yet.'}</p>
      ) : children.map(c => (
        <div key={c.uid} className="p-3 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', marginBottom: 8 }}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <p style={{ fontFamily: 'Inter', fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>{c.name}</p>
              <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>{c.class || '—'} · {c.board || '—'}{c.school ? ` · ${c.school}` : ''}</p>
            </div>
            {c.recommendedStream && (
              <Pill color={STREAM_META[c.recommendedStream]?.color} bg={`${STREAM_META[c.recommendedStream]?.color}14`} border={`${STREAM_META[c.recommendedStream]?.color}35`}>
                {STREAM_META[c.recommendedStream]?.name || c.recommendedStream} · {c.recommendedStreamConfidence != null ? `${c.recommendedStreamConfidence}%` : '—'}
              </Pill>
            )}
          </div>
        </div>
      ))}
    </ModalShell>
  )
}

// ── page ──────────────────────────────────────────────────────────────────

export default function Admin() {
  const navigate = useNavigate()

  const [users, setUsers] = useState(null)
  const [usersError, setUsersError] = useState(null)
  const [allTestResults, setAllTestResults] = useState([])
  const [search, setSearch] = useState('')
  const [selectedUid, setSelectedUid] = useState(null)

  const [usage, setUsage] = useState(null)
  const [usageError, setUsageError] = useState(null)
  const [resetting, setResetting] = useState(false)
  const [resetError, setResetError] = useState(null)

  const [deletingUid, setDeletingUid] = useState(null)
  const [deleteUserError, setDeleteUserError] = useState(null)

  const [community, setCommunity] = useState(null)
  const [teacherSearch, setTeacherSearch] = useState('')
  const [parentSearch, setParentSearch] = useState('')
  const [selectedTeacherUid, setSelectedTeacherUid] = useState(null)
  const [selectedParentUid, setSelectedParentUid] = useState(null)

  useEffect(() => {
    // If the admin's own session dies mid-visit (token revoked, signed out
    // elsewhere), bounce to login instead of sitting on a dashboard whose
    // listeners are about to start failing with permission-denied.
    return watchAdminAuth(u => { if (!u) navigate('/admin/login', { replace: true }) })
  }, [navigate])

  useEffect(() => subscribeUsers(setUsers, e => setUsersError(e.message)), [])
  useEffect(() => subscribeAllTestResults(setAllTestResults, () => {}), [])
  useEffect(() => subscribeResourceUsage(setUsage, e => setUsageError(e.message)), [])
  useEffect(() => subscribeCommunity(setCommunity, () => {}), [])

  function handleSignOut() {
    adminLogout()
    navigate('/admin/login', { replace: true })
  }

  async function handleDeleteUser(u) {
    if (deletingUid) return
    const ok = window.confirm(
      `Permanently delete ${u.name || 'this student'} (${u.email})?\n\n` +
      `This removes their profile, tests, streaks, daily tasks, and questionnaire ` +
      `results from Firebase. Their sign-in account isn't affected — if they sign ` +
      `in again a fresh blank profile will be created. This cannot be undone.`
    )
    if (!ok) return
    setDeletingUid(u.uid); setDeleteUserError(null)
    try {
      await deleteUserData(u.uid)
      if (selectedUid === u.uid) setSelectedUid(null)
    } catch (e) {
      setDeleteUserError(e.message)
    } finally {
      setDeletingUid(null)
    }
  }

  async function handleReset() {
    if (resetting) return
    if (!window.confirm('Zero every resource usage counter? This cannot be undone.')) return
    setResetting(true); setResetError(null)
    try {
      await resetResourceCounts()
    } catch (e) {
      setResetError(e.message)
    } finally {
      setResetting(false)
    }
  }

  const testsByUid = useMemo(() => {
    const map = new Map()
    for (const t of allTestResults) {
      if (!map.has(t.uid)) map.set(t.uid, [])
      map.get(t.uid).push(t)
    }
    return map
  }, [allTestResults])

  const cohorts = useMemo(() => {
    if (!users) return []
    const groups = new Map()
    users.forEach(u => {
      const key = u.board || 'No board set'
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(u)
    })

    return [...groups.entries()].map(([board, members]) => {
      const streamCounts = { stem: 0, arts: 0, commerce: 0, humanities: 0 }
      let recommendedCount = 0
      let gapEligible = 0
      let gapCount = 0
      let scoreSum = 0, scoreCount = 0
      let violSum = 0

      members.forEach(u => {
        if (u.recommendedStream && streamCounts[u.recommendedStream] !== undefined) {
          streamCounts[u.recommendedStream]++
          recommendedCount++
        }
        if (u.interestArea && u.recommendedStream) {
          gapEligible++
          if (hasInterestGap(u)) gapCount++
        }
        const s = summarizeTests(testsByUid.get(u.uid) || [])
        if (s.avgScore != null) { scoreSum += s.avgScore; scoreCount++ }
        violSum += s.violations
      })

      return {
        board, count: members.length, streamCounts, recommendedCount,
        gapRate: gapEligible ? Math.round((gapCount / gapEligible) * 100) : null,
        avgScore: scoreCount ? Math.round(scoreSum / scoreCount) : null,
        avgViolations: members.length ? +(violSum / members.length).toFixed(1) : 0,
      }
    }).sort((a, b) => b.count - a.count)
  }, [users, testsByUid])

  const filtered = useMemo(() => {
    if (!users) return []
    const q = search.trim().toLowerCase()
    if (!q) return users
    return users.filter(u => matchesQuery(
      [u.name, u.email, u.board, u.city, u.class, u.recommendedStream, u.uid], q
    ))
  }, [users, search])

  const filteredTeachers = useMemo(() => {
    if (!community) return []
    const q = teacherSearch.trim().toLowerCase()
    if (!q) return community.teachers
    return community.teachers.filter(t => matchesQuery([t.name, t.email, t.school, t.uid], q))
  }, [community, teacherSearch])

  const filteredParents = useMemo(() => {
    if (!community) return []
    const q = parentSearch.trim().toLowerCase()
    if (!q) return community.parents
    return community.parents.filter(p => matchesQuery([p.name, p.email, p.uid], q))
  }, [community, parentSearch])

  const selectedTeacher = selectedTeacherUid ? community?.teachers.find(t => t.uid === selectedTeacherUid) : null
  const selectedParent  = selectedParentUid  ? community?.parents.find(p => p.uid === selectedParentUid)   : null

  const byCategory = useMemo(() => {
    if (!usage) return []
    const groups = new Map()
    usage.resources.forEach(r => {
      if (!groups.has(r.category)) groups.set(r.category, [])
      groups.get(r.category).push(r)
    })
    return [...groups.entries()]
      .map(([category, items]) => ({ category, items, calls: items.reduce((s, r) => s + r.count, 0) }))
      .sort((a, b) => b.calls - a.calls)
  }, [usage])

  const verifiedCount = (users || []).filter(u => u.emailVerified || u.phoneVerified).length
  const overallAvg = allTestResults.length
    ? Math.round(allTestResults.reduce((s, t) => s + (t.percentage || 0), 0) / allTestResults.length)
    : null
  const liveDataCareers = Object.keys(LIVE_DATA_SEED).length
  const liveSources = [...new Set(Object.values(LIVE_DATA_SEED).map(d => d.source))]

  const selectedUser = selectedUid ? users?.find(u => u.uid === selectedUid) : null

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <AdminHeader onSignOut={handleSignOut} />
      <div className="max-w-5xl mx-auto px-4 py-8">
        <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 22, color: 'var(--ink)', marginBottom: 4 }}>🛠️ STRIDON Admin</p>
        <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', marginBottom: 20 }}>
          Who's using STRIDON, in structured live detail, and which resources it's actually consuming to serve them.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" style={{ marginBottom: 16 }}>
          <StatCard label="Total users" value={users ? users.length : '…'} />
          <StatCard label="Verified accounts" value={users ? `${verifiedCount}/${users.length}` : '…'} sub="email or phone OTP" color="#16A34A" />
          <StatCard label="Tests taken" value={allTestResults.length} sub={overallAvg != null ? `avg ${overallAvg}%` : 'none yet'} />
          <StatCard label="Resources in use" value={usage ? `${usage.activeCount}/${usage.resourceCount}` : '…'} sub={usage ? `${usage.totalCalls.toLocaleString()} calls` : '…'} color="#7C3AED" />
        </div>

        {/* ── Users directory ── */}
        <Section
          icon="👥"
          title={`Students${users ? ` (${users.length})` : ''}`}
          right={
            <input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search name, email, board, uid…"
              className="input-field" style={{ maxWidth: 240, padding: '6px 10px', fontSize: 12.5 }}
            />
          }
        >
          {usersError && <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#EF4444', lineHeight: 1.6 }}>Couldn't load users: {usersError}</p>}
          {!usersError && !users && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)' }}>Loading users…</p>}
          {users && (
            <div style={{ maxHeight: 460, overflowY: 'auto' }}>
              {filtered.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 0.8fr 0.6fr 0.7fr 0.9fr auto', gap: 10, padding: '0 12px 6px' }}>
                  {['Student', 'Board · Class', 'Tests', 'Avg', 'Integrity', ''].map(h => (
                    <span key={h} style={{ fontFamily: 'Inter', fontSize: 9.5, fontWeight: 700, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.04em' }}>{h}</span>
                  ))}
                </div>
              )}
              {deleteUserError && (
                <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: '#EF4444', padding: '0 12px 8px', lineHeight: 1.5 }}>
                  Couldn't delete student: {deleteUserError}
                </p>
              )}
              {filtered.length === 0 && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-4)' }}>No students match "{search}".</p>}
              {filtered.map(u => (
                <UserRow
                  key={u.uid} u={u}
                  summary={summarizeTests(testsByUid.get(u.uid) || [])}
                  onClick={() => setSelectedUid(u.uid)}
                  onDelete={handleDeleteUser}
                  deleting={deletingUid === u.uid}
                />
              ))}
            </div>
          )}
        </Section>

        {/* ── Cohorts ── */}
        <Section icon="🏫" title={`Cohorts${cohorts.length ? ` (${cohorts.length})` : ''}`}>
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginBottom: 10, lineHeight: 1.6 }}>
            Students grouped by board — stream distribution, average score, and the pressure-gap rate (how often a
            student's raw interest answers disagreed with what the model recommended) for each group.
          </p>
          {!users && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)' }}>Loading…</p>}
          {users && cohorts.length === 0 && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-4)' }}>No students yet.</p>}
          {cohorts.map(c => <CohortRow key={c.board} cohort={c} />)}
        </Section>

        {/* ── Community: teachers, parents, classrooms ── */}
        <Section icon="🏛️" title="Community">
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginBottom: 14, lineHeight: 1.6 }}>
            Every teacher/parent account, class, invite, shared material, and scheduled meeting — live.
          </p>
          {!community ? (
            <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)' }}>Loading…</p>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" style={{ marginBottom: 14 }}>
                <StatCard label="Teachers" value={community.teachers.length} />
                <StatCard label="Parents" value={community.parents.length} />
                <StatCard label="Classes" value={community.classes.length} sub={`${community.classMaterials.length} materials shared`} color="#7C3AED" />
                <StatCard label="Parent-Student Links" value={community.parentLinks.length} color="#16A34A" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="card p-4">
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: 'var(--ink)', marginBottom: 8 }}>📨 Class Invites</p>
                  {['pending', 'accepted', 'declined'].map(status => {
                    const n = community.classInvites.filter(i => i.status === status).length
                    return (
                      <div key={status} className="flex justify-between" style={{ padding: '3px 0' }}>
                        <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', textTransform: 'capitalize' }}>{status}</span>
                        <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-2)', fontWeight: 600 }}>{n}</span>
                      </div>
                    )
                  })}
                </div>
                <div className="card p-4">
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: 'var(--ink)', marginBottom: 8 }}>🗓️ Upcoming Meetings</p>
                  {community.meetings.filter(m => new Date(m.scheduledAt) > new Date()).length === 0 ? (
                    <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)' }}>None scheduled.</p>
                  ) : community.meetings.filter(m => new Date(m.scheduledAt) > new Date()).slice(0, 5).map(m => (
                    <div key={m.id} className="flex justify-between" style={{ padding: '3px 0' }}>
                      <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>{m.title}</span>
                      <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>{new Date(m.scheduledAt).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </Section>

        {/* ── Teachers directory ── */}
        <Section
          icon="🧑‍🏫"
          title={`Teachers${community ? ` (${community.teachers.length})` : ''}`}
          right={
            <input
              value={teacherSearch} onChange={e => setTeacherSearch(e.target.value)}
              placeholder="Search name, email, school…"
              className="input-field" style={{ maxWidth: 240, padding: '6px 10px', fontSize: 12.5 }}
            />
          }
        >
          {!community && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)' }}>Loading…</p>}
          {community && filteredTeachers.length === 0 && (
            <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-4)' }}>{teacherSearch ? `No teachers match "${teacherSearch}".` : 'No teachers registered yet.'}</p>
          )}
          {community && filteredTeachers.map(t => {
            const classes = community.classes.filter(c => c.teacherId === t.uid)
            const studentCount = (users || []).filter(u => classes.some(c => c.id === u.classId)).length
            return (
              <button key={t.uid} onClick={() => setSelectedTeacherUid(t.uid)} className="w-full text-left" style={{
                display: 'grid', gridTemplateColumns: '1.6fr 1fr 0.6fr 0.6fr', alignItems: 'center', gap: 10,
                padding: '10px 12px', borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border)',
                marginBottom: 6, cursor: 'pointer',
              }}>
                <div>
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)' }}>{t.name || 'Unnamed'}</p>
                  <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>{t.email}</p>
                </div>
                <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>{t.school || '—'}</span>
                <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>{classes.length} class{classes.length === 1 ? '' : 'es'}</span>
                <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>{studentCount} student{studentCount === 1 ? '' : 's'}</span>
              </button>
            )
          })}
        </Section>

        {/* ── Parents directory ── */}
        <Section
          icon="👨‍👩‍👧"
          title={`Parents${community ? ` (${community.parents.length})` : ''}`}
          right={
            <input
              value={parentSearch} onChange={e => setParentSearch(e.target.value)}
              placeholder="Search name, email…"
              className="input-field" style={{ maxWidth: 240, padding: '6px 10px', fontSize: 12.5 }}
            />
          }
        >
          {!community && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)' }}>Loading…</p>}
          {community && filteredParents.length === 0 && (
            <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-4)' }}>{parentSearch ? `No parents match "${parentSearch}".` : 'No parents registered yet.'}</p>
          )}
          {community && filteredParents.map(p => {
            const links = community.parentLinks.filter(l => l.parentId === p.uid)
            return (
              <button key={p.uid} onClick={() => setSelectedParentUid(p.uid)} className="w-full text-left" style={{
                display: 'grid', gridTemplateColumns: '1.6fr 1fr 0.6fr', alignItems: 'center', gap: 10,
                padding: '10px 12px', borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border)',
                marginBottom: 6, cursor: 'pointer',
              }}>
                <div>
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)' }}>{p.name || 'Unnamed'}</p>
                  <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>{p.email}</p>
                </div>
                <span />
                <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>{links.length} child{links.length === 1 ? '' : 'ren'} linked</span>
              </button>
            )
          })}
        </Section>

        {/* ── Resource usage ── */}
        <Section
          icon="📊"
          title={`Resource Usage${usage ? ` (${usage.resourceCount})` : ''}`}
          right={
            <button
              onClick={handleReset} disabled={resetting}
              style={{ fontFamily: 'Inter', fontSize: 11.5, color: '#B45309', background: '#B4530912', border: '1px solid #B4530935', borderRadius: 8, padding: '4px 10px', cursor: resetting ? 'wait' : 'pointer' }}
            >{resetting ? 'Resetting…' : 'Reset counts'}</button>
          }
        >
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginBottom: 12, lineHeight: 1.6 }}>
            Every external service STRIDON depends on, live from Firestore — counts update the instant the backend
            records a call, with no refresh needed.
          </p>
          {resetError && <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: '#EF4444', marginBottom: 10 }}>Reset needs the backend running: {resetError}</p>}
          {usageError && <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#EF4444', lineHeight: 1.6 }}>Couldn't load resource usage: {usageError}</p>}
          {!usageError && !usage && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)' }}>Loading resources…</p>}
          {usage && byCategory.map(group => (
            <div key={group.category} style={{ marginBottom: 14 }}>
              <p style={{ fontFamily: 'Inter', fontSize: 10.5, fontWeight: 700, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 6 }}>
                {group.category} · {group.calls.toLocaleString()} calls
              </p>
              {group.items.map(r => <ResourceRow key={r.key} r={r} />)}
            </div>
          ))}
        </Section>

        <Section icon="🌐" title={`Live Career Data (${liveSources.length} sources)`}>
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginBottom: 10 }}>
            Real, sourced exam-date and trend data covering {liveDataCareers} careers, cached in Firestore with a 45-day staleness window.
          </p>
          {liveSources.map(src => <Pill key={src} color="#16A34A" bg="#16A34A12" border="#16A34A35">{src}</Pill>)}
        </Section>

        <Section icon="📚" title="Syllabus & Question Sources">
          <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginBottom: 10 }}>
            Tests are grounded in each student's actual board syllabus instead of one fixed question bank for everyone.
          </p>
          <div className="space-y-2">
            <div className="p-2.5 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <p style={{ fontFamily: 'Inter', fontSize: 12.5, fontWeight: 600, color: 'var(--ink)' }}>Board syllabus fetcher</p>
              <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginTop: 2 }}>
                Live-fetches CBSE (cbseacademic.nic.in) and ICSE (cisce.org) curriculum pages per subject, cached 30 days; falls back to a curated real NCERT/CBSE chapter list when a live fetch can't be parsed.
              </p>
            </div>
            <div className="p-2.5 rounded-lg" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <p style={{ fontFamily: 'Inter', fontSize: 12.5, fontWeight: 600, color: 'var(--ink)' }}>Gemini question generator (server-side)</p>
              <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginTop: 2 }}>
                Writes original MCQs grounded in the fetched syllabus chapters — never reproduces real exam-paper questions. Cached 7 days per board/class/subject/chapter, regenerable on demand.
              </p>
            </div>
          </div>
        </Section>
      </div>

      {selectedUser && (
        <UserDetailModal
          user={selectedUser} allTestResults={allTestResults} onClose={() => setSelectedUid(null)}
          onDelete={handleDeleteUser} deleting={deletingUid === selectedUser.uid}
        />
      )}
      {selectedTeacher && (
        <TeacherDetailModal teacher={selectedTeacher} community={community} users={users} onClose={() => setSelectedTeacherUid(null)} />
      )}
      {selectedParent && (
        <ParentDetailModal parent={selectedParent} community={community} users={users} onClose={() => setSelectedParentUid(null)} />
      )}
    </div>
  )
}
