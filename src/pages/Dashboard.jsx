// src/pages/Dashboard.jsx — Real-time updates via TestResultsContext
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useStreak } from '../context/StreakContext'
import { useTestResults } from '../context/TestResultsContext'
import Navbar from '../components/Navbar'
import TaskTimer from '../components/TaskTimer'
import TiltCard from '../components/TiltCard'
import Confetti from '../components/Confetti'
import AdaptiveEngineCard from '../components/AdaptiveEngineCard'
import StreakRiskBanner from '../components/StreakRiskBanner'
import PulseCheckBanner from '../components/PulseCheckBanner'
import DailyTaskCheckModal from '../components/DailyTaskCheckModal'
import { TYPE_COLORS } from '../data/dailyTasks'
import { readStoredBackendResult } from '../lib/streamResult'
import { predictStream } from '../lib/mlPredictor'
import { subscribeConfidence } from '../lib/confidence'

const STREAM_INFO = {
  stem:       { label: 'Science (PCM/PCB)', color: '#4F6EF7', emoji: '⚗️' },
  arts:       { label: 'Arts & Humanities',  color: '#7C3AED', emoji: '🎨' },
  commerce:   { label: 'Commerce',           color: '#F97316', emoji: '📈' },
  humanities: { label: 'Humanities',         color: '#16A34A', emoji: '📚' },
}

const LEVEL_BADGES = { 1:'🌱',2:'🌿',3:'📚',4:'🎓',5:'⭐',6:'🏆',7:'👑' }

const SKILL_LABELS = {
  analytical: 'Analytical', creativity: 'Creativity', leadership: 'Leadership',
  communication: 'Communication', problem_solving: 'Problem-solving',
}

// Two-axis confidence (Phase D of the "syllabus + adaptive tests" build) —
// subjects update from the Daily Task Check, skills seed at questionnaire
// completion and nudge from it too. See lib/confidence.js.
function ConfidenceCard({ confidence }) {
  const subjectEntries = Object.entries(confidence?.subjects || {})
  const skillEntries = Object.entries(confidence?.skills || {})
  if (!subjectEntries.length && !skillEntries.length) return null

  const Bar = ([key, value], label) => (
    <div key={key} style={{ marginBottom: 8 }}>
      <div className="flex items-center justify-between" style={{ marginBottom: 2 }}>
        <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-3)' }}>{label}</span>
        <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 11, color: 'var(--ink)' }}>{value}%</span>
      </div>
      <div style={{ height: 5, borderRadius: 999, background: 'var(--surface-2)', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${value}%`, background: 'linear-gradient(90deg,#4F6EF7,#7C3AED)', borderRadius: 999 }} />
      </div>
    </div>
  )

  return (
    <div className="card depth-card p-5">
      <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)', marginBottom: 12 }}>📊 Confidence</p>
      {subjectEntries.length > 0 && (
        <>
          <p style={{ fontFamily: 'Inter', fontSize: 9.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 6 }}>Subjects</p>
          {subjectEntries.slice(0, 4).map(e => Bar(e, e[0]))}
        </>
      )}
      {skillEntries.length > 0 && (
        <>
          <p style={{ fontFamily: 'Inter', fontSize: 9.5, color: 'var(--ink-4)', textTransform: 'uppercase', letterSpacing: '.05em', marginTop: 10, marginBottom: 6 }}>Skills</p>
          {skillEntries.map(e => Bar(e, SKILL_LABELS[e[0]] || e[0]))}
        </>
      )}
    </div>
  )
}

// Same same-day-dismiss pattern already used by streakReminder.js and
// pulseCheck.js — the Daily Task Check should offer itself once per day,
// not re-prompt on every Dashboard visit after it's been taken.
const DAILY_CHECK_KEY = 'stridonDailyCheckDate'
function isDailyCheckDoneToday() {
  try { return localStorage.getItem(DAILY_CHECK_KEY) === new Date().toISOString().slice(0, 10) } catch { return false }
}
function markDailyCheckDoneToday() {
  try { localStorage.setItem(DAILY_CHECK_KEY, new Date().toISOString().slice(0, 10)) } catch { /* no-op */ }
}

export default function Dashboard() {
  const { user, userProfile } = useAuth()
  const { streakData, dailyTasks, completeTask, xp, level, loading: streakLoading } = useStreak()
  const { results: recentTests, loading: testLoading, avgScore, saveError } = useTestResults()

  const [activeTask, setActiveTask]   = useState(null) // task being timed
  const [showDailyCheck, setShowDailyCheck] = useState(false)
  const [dailyCheckDoneToday, setDailyCheckDoneToday] = useState(isDailyCheckDoneToday)
  const [confidence, setConfidence] = useState(null)

  useEffect(() => {
    if (!user?.uid) return
    return subscribeConfidence(user.uid, setConfidence, () => {})
  }, [user?.uid])
  const [confetti, setConfetti]       = useState(false)

  const name      = userProfile?.name?.split(' ')[0] || 'Student'
  // Must be the model's actual recommendation, not userProfile.interestArea —
  // that field is the raw majority vote of the three interest questions, and
  // it routinely disagrees with what the predictor concluded from the whole
  // profile. Reading it here meant this card could say "Humanities" while the
  // Stream Explanation page said "Science" for the same student on the same
  // day. Same resolution order as StreamExplanation/Guidance: the backend
  // result if the questionnaire reached it, else the local predictor.
  const streamResult = readStoredBackendResult() || predictStream(userProfile, recentTests)
  const stream    = STREAM_INFO[streamResult?.recommended] || STREAM_INFO.stem
  const questDone = userProfile?.questionnaireCompleted
  const profDone  = userProfile?.profileCompleted
  const hour      = new Date().getHours()
  const greeting  = hour < 5 ? 'Night owl 🦉' : hour < 12 ? 'Good morning ☀️' : hour < 17 ? 'Good afternoon 🌤️' : 'Good evening 🌙'

  const completedCount = dailyTasks.filter(t => t.completed).length
  const taskProgress   = dailyTasks.length > 0 ? (completedCount / dailyTasks.length) * 100 : 0

  const xpPrev    = [0,0,100,300,600,1000,1500,2200][level.level] || 0
  const xpPercent = Math.min(100, Math.round(((xp - xpPrev) / Math.max(1, level.next - xpPrev)) * 100))

  async function handleTaskComplete(task, meta) {
    setActiveTask(null)
    await completeTask(task.id, meta)
    setConfetti(true)
    setTimeout(() => setConfetti(false), 2000)
  }

  function handleDailyCheckDone() {
    setShowDailyCheck(false)
    markDailyCheckDoneToday()
    setDailyCheckDoneToday(true)
  }

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />

      {/* Task timer modal */}
      {activeTask && (
        <TaskTimer
          task={activeTask}
          onComplete={meta => handleTaskComplete(activeTask, meta)}
          onClose={() => setActiveTask(null)}
        />
      )}

      {/* Daily Task Check — grounded in the topic of today's completed tasks */}
      {showDailyCheck && (
        <DailyTaskCheckModal
          uid={user?.uid}
          board={userProfile?.board}
          classLevel={userProfile?.class}
          completedTasks={dailyTasks.filter(t => t.completed)}
          onClose={() => setShowDailyCheck(false)}
          onDone={handleDailyCheckDone}
        />
      )}

      {/* Confetti */}
      {confetti && <Confetti variant="shapes" />}

      <main className="max-w-6xl mx-auto px-4 py-8">

        {/* Rules not deployed banner */}
        {saveError === 'permission-denied' && (
          <div className="mb-4 p-4 rounded-xl animate-fade-in" style={{ background: '#FEF2F2', border: '2px solid #FECACA' }}>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: '#DC2626', marginBottom: 6 }}>
              🚨 Firebase Rules Not Deployed — Test Scores Cannot Be Saved
            </p>
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: '#B91C1C', marginBottom: 10, lineHeight: 1.6 }}>
              The default Firestore rules block all writes. You must deploy the custom rules once to enable saving test results.
            </p>
            <div style={{ background: 'rgba(0,0,0,0.06)', borderRadius: 8, padding: '10px 14px', fontFamily: 'JetBrains Mono', fontSize: 12, color: '#7F1D1D', marginBottom: 8 }}>
              <p style={{ marginBottom: 4 }}>1. Open a terminal in the stridon project folder</p>
              <p style={{ marginBottom: 4 }}>2. Run: <strong>firebase login</strong> (if not already logged in)</p>
              <p style={{ marginBottom: 4 }}>3. Run: <strong>firebase init firestore</strong> (select your project)</p>
              <p>4. Run: <strong>firebase deploy --only firestore</strong></p>
            </div>
            <p style={{ fontFamily: 'Inter', fontSize: 12, color: '#B91C1C' }}>
              After deploying, refresh the page and take a test. See README.md for full instructions.
            </p>
          </div>
        )}

        {/* HERO */}
        <div className="mb-6 animate-slide-up">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-4)', marginBottom: 4 }}>{greeting}</p>
              <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 32, color: 'var(--ink)', marginBottom: 4 }}>
                Hey, <span style={{ background: 'linear-gradient(135deg,var(--primary),#7C3AED)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>{name}!</span>
              </h1>
              {questDone && (
                <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)' }}>
                  {LEVEL_BADGES[level.level]} Level {level.level} {level.title} · {xp} XP
                </p>
              )}
            </div>

            {/* XP card */}
            {questDone && (
              <TiltCard className="card depth-card px-5 py-4" max={6} style={{ minWidth: 200 }}>
                <div className="flex items-center justify-between mb-2">
                  <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)' }}>{LEVEL_BADGES[level.level]} {level.title}</span>
                  <span style={{ fontFamily: 'JetBrains Mono', fontSize: 11, color: level.color, fontWeight: 700 }}>Lv.{level.level}</span>
                </div>
                <div style={{ height: 6, borderRadius: 99, background: 'var(--border)', marginBottom: 4, overflow: 'hidden' }}>
                  <div style={{ height: '100%', borderRadius: 99, width: `${xpPercent}%`, background: `linear-gradient(90deg,${level.color},var(--primary))`, transition: 'width 1s ease' }} />
                </div>
                <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>{xp}/{level.next} XP · {level.next-xp} to next</p>
              </TiltCard>
            )}
          </div>
        </div>

        {/* Streak-at-risk nudge — only once there's actually a streak to lose and it's late enough to matter */}
        {questDone && streakData?.streak > 0 && taskProgress < 100 && hour >= 18 && (
          <StreakRiskBanner streak={streakData.streak} remaining={dailyTasks.filter(t => !t.completed).length} />
        )}

        {/* Drift re-check nudge — only once the real questionnaire is done */}
        {questDone && <PulseCheckBanner userProfile={userProfile} />}

        {/* ONBOARDING */}
        {!questDone && (
          <div className="card p-6 mb-6 animate-slide-up" style={{ borderLeft: '3px solid var(--primary)' }}>
            <h3 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)', marginBottom: 16 }}>🚀 Complete setup to unlock everything</h3>
            <div className="space-y-3">
              {[
                { label: 'Create your account', done: true },
                { label: 'Complete profile setup', done: profDone, path: '/profile-setup' },
                { label: 'Take the behavioural assessment', done: questDone, path: '/questionnaire' },
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                       style={{ background: item.done ? 'var(--success-bg)' : 'var(--surface-2)', border: `1px solid ${item.done ? 'var(--success-border)' : 'var(--border)'}`, color: item.done ? 'var(--success)' : 'var(--ink-4)', fontFamily: 'DM Sans' }}>
                    {item.done ? '✓' : i+1}
                  </div>
                  <span style={{ fontFamily: 'Inter', fontSize: 14, flex: 1, color: item.done ? 'var(--ink-4)' : 'var(--ink-2)', textDecoration: item.done ? 'line-through' : 'none' }}>{item.label}</span>
                  {!item.done && item.path && <Link to={item.path} className="btn-primary px-3 py-1.5 text-xs" style={{ minWidth: 'auto' }}>Start →</Link>}
                </div>
              ))}
            </div>
          </div>
        )}

        {questDone && (
          <>
            {/* STATS ROW */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6 animate-slide-up stagger-1">
              {[
                { icon: '🔥', value: streakData?.streak || 0, label: 'Day Streak', sub: `Best: ${streakData?.longestStreak||0}`, color: '#F97316', grad: 'linear-gradient(90deg,#F97316,#EF4444)' },
                { icon: '⚡', value: xp,                     label: 'Total XP',   sub: `Level ${level.level}`,                   color: 'var(--primary)', grad: 'linear-gradient(90deg,var(--primary),#7C3AED)' },
                { icon: '📊', value: avgScore !== null ? `${avgScore}%` : '—', label: 'Avg Score', sub: `${recentTests.length} tests`, color: '#16A34A', grad: 'linear-gradient(90deg,#22C55E,#16A34A)' },
                { icon: '🎯', value: recentTests.length,     label: 'Tests Taken', sub: 'total',                                  color: '#8B5CF6', grad: 'linear-gradient(90deg,#8B5CF6,#EC4899)' },
              ].map((s, i) => (
                <TiltCard key={i} className="card depth-card p-4 text-center relative overflow-hidden">
                  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: s.grad }} />
                  <div style={{ fontSize: 26, marginBottom: 4 }}>{s.icon}</div>
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 24, color: s.color, lineHeight: 1 }}>{s.value}</p>
                  <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', marginTop: 2 }}>{s.label}</p>
                  <p style={{ fontFamily: 'Inter', fontSize: 10, color: 'var(--ink-4)', marginTop: 1 }}>{s.sub}</p>
                </TiltCard>
              ))}
            </div>

            {/* MAIN GRID */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">

              {/* DAILY TASKS */}
              <div id="daily-tasks-card" className="lg:col-span-2 card depth-card p-6 animate-slide-up stagger-2" style={{ scrollMarginTop: 90 }}>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 17, color: 'var(--ink)' }}>📋 Today's Tasks</h2>
                    <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', marginTop: 2 }}>
                      {completedCount}/{dailyTasks.length} done · Click task to start timed session
                    </p>
                  </div>
                  {/* Task ring */}
                  <div style={{ position: 'relative', width: 52, height: 52, flexShrink: 0 }}>
                    <svg width="52" height="52" viewBox="0 0 52 52">
                      <circle cx="26" cy="26" r="21" fill="none" stroke="var(--border)" strokeWidth="5" />
                      <circle cx="26" cy="26" r="21" fill="none" stroke={taskProgress===100?'#16A34A':'var(--primary)'} strokeWidth="5"
                              strokeDasharray={`${taskProgress*1.319} 131.9`} strokeLinecap="round"
                              strokeDashoffset="33" transform="rotate(-90 26 26)"
                              style={{ transition: 'stroke-dasharray 0.6s ease' }} />
                    </svg>
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 12, color: taskProgress===100?'#16A34A':'var(--primary)' }}>{Math.round(taskProgress)}%</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  {streakLoading ? (
                    <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)', textAlign: 'center', padding: 16 }}>Loading…</p>
                  ) : dailyTasks.length === 0 ? (
                    <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)', textAlign: 'center', padding: 16 }}>Complete profile setup to get personalised tasks!</p>
                  ) : dailyTasks.map(task => {
                    const tc = TYPE_COLORS[task.type] || TYPE_COLORS.practice
                    return (
                      <div key={task.id}
                           className="flex items-center gap-3 p-3 rounded-xl transition-all duration-200"
                           style={{ background: task.completed ? 'var(--success-bg)' : 'var(--surface-2)', border: `1px solid ${task.completed ? 'var(--success-border)' : 'var(--border)'}`, opacity: task.completed ? 0.65 : 1, cursor: task.completed ? 'default' : 'pointer' }}
                           onClick={() => !task.completed && setActiveTask(task)}>
                        <div style={{ width: 24, height: 24, borderRadius: '50%', flexShrink: 0, background: task.completed ? 'var(--success)' : 'var(--surface)', border: `2px solid ${task.completed ? 'var(--success)' : 'var(--border)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: 'white' }}>
                          {task.completed && '✓'}
                        </div>
                        <span style={{ fontSize: 18, flexShrink: 0 }}>{task.icon}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontFamily: 'Inter', fontSize: 13, fontWeight: 500, color: 'var(--ink-2)', textDecoration: task.completed ? 'line-through' : 'none', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{task.title}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span style={{ fontFamily: 'Inter', fontSize: 10, color: 'var(--ink-4)' }}>⏱ {task.duration}</span>
                            <span style={{ fontFamily: 'Inter', fontSize: 10, background: tc.bg, color: tc.color, padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>{task.type}</span>
                            {task.priority === 'high' && <span style={{ fontFamily: 'Inter', fontSize: 10, color: '#EF4444', fontWeight: 600 }}>⚡ Priority</span>}
                          </div>
                        </div>
                        <div style={{ flexShrink: 0, textAlign: 'right' }}>
                          <p style={{ fontFamily: 'JetBrains Mono', fontSize: 11, color: task.completed ? 'var(--success)' : 'var(--ink-4)', fontWeight: 700 }}>+{task.xp} XP</p>
                          {!task.completed && <p style={{ fontFamily: 'Inter', fontSize: 10, color: 'var(--ink-4)', marginTop: 1 }}>Click to start</p>}
                        </div>
                      </div>
                    )
                  })}
                </div>

                {taskProgress === 100 && (
                  <div className="mt-4 p-3 rounded-xl text-center animate-fade-in" style={{ background: 'var(--success-bg)', border: '1px solid var(--success-border)' }}>
                    <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: '#15803D' }}>🎉 All tasks done for today! Streak extended!</p>
                    {!dailyCheckDoneToday && (
                      <button onClick={() => setShowDailyCheck(true)} className="btn-primary text-xs mt-3" style={{ padding: '7px 16px' }}>
                        ✅ Quick check on what you studied →
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN */}
              <div className="flex flex-col gap-4 animate-slide-up stagger-3">
                {/* AI Profile */}
                <TiltCard className="card depth-card p-5" max={6} style={{ borderTop: `3px solid ${stream.color}` }}>
                  <p style={{ fontFamily: 'Inter', fontSize: 10, fontWeight: 600, color: stream.color, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 10 }}>Recommended Stream</p>
                  <div style={{ fontSize: 30, marginBottom: 6 }}>{stream.emoji}</div>
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: 'var(--ink)', marginBottom: 4 }}>{stream.label}</p>
                  <Link to="/profile" style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--primary)', textDecoration: 'none', fontWeight: 500 }}>View full profile →</Link>
                </TiltCard>

                <ConfidenceCard confidence={confidence} />

                {/* 7-day calendar */}
                <div className="card depth-card p-5">
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)', marginBottom: 12 }}>🔥 Weekly Activity</p>
                  <div className="flex gap-1.5 justify-between">
                    {Array.from({ length: 7 }).map((_, i) => {
                      const d = new Date(); d.setDate(d.getDate() - (6-i))
                      const key  = d.toISOString().slice(0,10)
                      const done = streakData?.completedDays?.includes(key)
                      const isToday = i === 6
                      const day  = ['S','M','T','W','T','F','S'][d.getDay()]
                      return (
                        <div key={i} className="flex flex-col items-center gap-1">
                          <div style={{ width: 28, height: 28, borderRadius: 7, background: done ? '#F97316' : isToday ? 'var(--primary-bg)' : 'var(--surface-2)', border: `2px solid ${done ? '#F97316' : isToday ? 'var(--primary-border)' : 'var(--border)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>
                            {done ? '🔥' : ''}
                          </div>
                          <span style={{ fontFamily: 'Inter', fontSize: 10, color: isToday ? 'var(--primary)' : 'var(--ink-4)', fontWeight: isToday ? 700 : 400 }}>{day}</span>
                        </div>
                      )
                    })}
                  </div>
                  <div className="flex items-center justify-between mt-3 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
                    <span style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>Best streak</span>
                    <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: '#F97316' }}>🏆 {streakData?.longestStreak||0} days</span>
                  </div>
                </div>

                <AdaptiveEngineCard />
              </div>
            </div>

            {/* RECENT TESTS — live via TestResultsContext */}
            <div className="card depth-card p-6 mb-6 animate-slide-up stagger-4">
              <div className="flex items-center justify-between mb-4">
                <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 17, color: 'var(--ink)' }}>📊 Recent Tests</h2>
                <Link to="/tests" style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--primary)', textDecoration: 'none', fontWeight: 500 }}>Take a test →</Link>
              </div>

              {testLoading ? (
                <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)', textAlign: 'center', padding: 16 }}>Loading…</p>
              ) : recentTests.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px 0' }}>
                  <div style={{ fontSize: 40, marginBottom: 8 }}>🎯</div>
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 15, color: 'var(--ink-2)', marginBottom: 4 }}>No tests yet!</p>
                  <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)', marginBottom: 16 }}>Take your first subject test to start tracking progress.</p>
                  <Link to="/tests" className="btn-primary text-sm px-5 py-2.5 inline-flex">Start First Test →</Link>
                </div>
              ) : (
                <div className="space-y-2">
                  {recentTests.slice(0, 5).map((test) => {
                    const gc = test.grade==='A+'||test.grade==='A'?'#16A34A':test.grade==='B'?'#4F6EF7':test.grade==='C'?'#F59E0B':'#EF4444'
                    const ec = test.engagementLevel==='high'?'#16A34A':test.engagementLevel==='medium'?'#F59E0B':'#EF4444'
                    return (
                      <div key={test.id} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-base flex-shrink-0" style={{ background: 'var(--primary-bg)', color: 'var(--primary)', fontFamily: 'DM Sans' }}>
                          {test.subjectLabel?.charAt(0)||'?'}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>{test.subjectLabel}</p>
                          <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>
                            {test.score}/{test.total} correct · {Math.round(test.avgResponseTime||0)}s avg · <span style={{ textTransform: 'capitalize' }}>{test.adaptiveMode || 'balanced'} mode</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span style={{ fontFamily: 'JetBrains Mono', fontSize: 11, color: ec, background: `${ec}15`, padding: '2px 7px', borderRadius: 6, fontWeight: 700, textTransform: 'capitalize' }}>
                            {test.engagementLevel||'—'}
                          </span>
                          <span style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 20, color: gc, minWidth: 30, textAlign: 'center' }}>{test.grade}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* QUICK ACTIONS */}
            <div className="animate-slide-up" style={{ animationDelay: '0.25s' }}>
              <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 17, color: 'var(--ink)', marginBottom: 12 }}>Explore</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Take Test',    desc: 'Adaptive MCQs + tracking',  path: '/tests',              color: '#4F6EF7', bg: 'var(--primary-bg)',       icon: '◈' },
                  { label: 'AI Insights', desc: 'Stream & career breakdown',    path: '/stream-explanation', color: '#EC4899', bg: 'rgba(236,72,153,0.08)', icon: '✨' },
                  { label: 'AI Mentor',   desc: 'Career chatbot + voice',    path: '/guidance',           color: '#F97316', bg: 'rgba(249,115,22,0.08)', icon: '🤖' },
                  { label: 'Study Plan',  desc: 'AI weekly schedule',        path: '/plan',                color: '#16A34A', bg: 'rgba(22,163,74,0.08)',  icon: '📅' },
                  { label: 'Achievements', desc: 'Badges & milestones',      path: '/achievements',       color: '#F59E0B', bg: 'rgba(245,158,11,0.08)', icon: '🏆' },
                ].map((a, i) => (
                  <TiltCard key={i} as={Link} to={a.path} className="card depth-card p-4" style={{ textDecoration: 'none' }}>
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3 text-base" style={{ background: a.bg, color: a.color }}>{a.icon}</div>
                    <p style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 13, color: 'var(--ink)', marginBottom: 2 }}>{a.label}</p>
                    <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>{a.desc}</p>
                  </TiltCard>
                ))}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
