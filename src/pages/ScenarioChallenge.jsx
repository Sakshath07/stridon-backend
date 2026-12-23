// src/pages/ScenarioChallenge.jsx — "Mystery at Stridon Academy"
// An animated mini-adventure: hidden-object search, character dialogue
// choices, a visual ordering puzzle, and a treasure-hunt knowledge round —
// see data/adventureGame.js for scene content and why this stays a
// separate, optional companion to the 23-question assessment that actually
// feeds the ML model. Reachable anytime from the Dashboard tile, or as a
// skippable step right after signup (?flow=signup).
import { useState, useRef } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useStreak } from '../context/StreakContext'
import Navbar from '../components/Navbar'
import Confetti from '../components/Confetti'
import {
  SCENES, ADVENTURE_XP_REWARD, summarizeAdventureInterests, mergeAdventureSkills, summarizeChestKnowledge,
} from '../data/adventureGame'
import { nudgeSkillsFromScenarios, nudgeSubjectsFromKnowledgeCheck } from '../lib/confidence'
import { saveScenarioResult } from '../lib/scenarioResults'
import { SKILL_META } from '../data/skillMeta'

const INTEREST_LABELS = {
  technology: '💻 Technology', business: '📈 Business', social: '🤝 Social Impact',
  finance: '💰 Finance', arts: '🎨 Creative', science: '🔬 Science',
}
const SUBJECT_LABELS = { mathematics: 'Mathematics', science: 'Science', english: 'English', social_studies: 'Social Studies', computer: 'Computer Science' }

export default function ScenarioChallenge() {
  const { userProfile } = useAuth()
  const { awardBonusXP } = useStreak()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const isSignupFlow = params.get('flow') === 'signup'

  const [intro, setIntro] = useState(true)
  const [sceneIndex, setSceneIndex] = useState(0) // -1 = map view, N = playing scene N
  const [viewingMap, setViewingMap] = useState(true)
  const [completedScenes, setCompletedScenes] = useState([])
  const [signalLog, setSignalLog] = useState([])
  const [chestLog, setChestLog] = useState([])
  const [celebrate, setCelebrate] = useState(false)
  const [phase, setPhase] = useState('play') // play | saving | done
  const [result, setResult] = useState(null)
  const signalLogRef = useRef([])
  const chestLogRef = useRef([])

  function enterScene(i) { setSceneIndex(i); setViewingMap(false) }

  async function onSceneComplete(sceneId, signals, chestAnswers) {
    if (signals?.length) signalLogRef.current = [...signalLogRef.current, ...signals]
    if (chestAnswers?.length) chestLogRef.current = [...chestLogRef.current, ...chestAnswers]
    setSignalLog(signalLogRef.current)
    setChestLog(chestLogRef.current)
    setCompletedScenes(prev => [...prev, sceneId])
    setCelebrate(true)
    setTimeout(() => setCelebrate(false), 1200)

    if (sceneIndex + 1 >= SCENES.length) {
      await finish()
    } else {
      setTimeout(() => setViewingMap(true), 900)
    }
  }

  async function finish() {
    setPhase('saving')
    const interestSummary = summarizeAdventureInterests(signalLogRef.current)
    const skillTargets = mergeAdventureSkills(signalLogRef.current)
    const subjectScores = summarizeChestKnowledge(chestLogRef.current)
    try {
      await nudgeSkillsFromScenarios(userProfile.uid, skillTargets)
      await nudgeSubjectsFromKnowledgeCheck(userProfile.uid, subjectScores)
      await saveScenarioResult(userProfile.uid, { interestSummary, skillTargets, subjectScores })
      await awardBonusXP(ADVENTURE_XP_REWARD)
    } catch (err) {
      console.warn('[ScenarioChallenge] save failed:', err.message)
    }
    setResult({ interestSummary, skillTargets, subjectScores })
    setPhase('done')
  }

  function goToNext() { navigate(isSignupFlow ? '/questionnaire' : '/career-twin') }
  function playAgain() {
    setIntro(true); setSceneIndex(0); setViewingMap(true); setCompletedScenes([])
    signalLogRef.current = []; chestLogRef.current = []
    setSignalLog([]); setChestLog([]); setPhase('play'); setResult(null)
  }

  // ── Intro ──────────────────────────────────────────────────────────────
  if (intro) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
        <Navbar />
        <main className="max-w-lg mx-auto px-4 py-14 text-center">
          <div style={{ fontSize: 64, marginBottom: 14 }} className="animate-float">🏛️</div>
          <div className="badge mb-3">{isSignupFlow ? '✨ One more fun step' : '🎮 Discovery Adventure'}</div>
          <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 26, color: 'var(--ink)', marginBottom: 10 }}>Mystery at Stridon Academy</h1>
          <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)', lineHeight: 1.7, marginBottom: 24 }}>
            Explore {SCENES.length} rooms of the academy — fix a broken robot, help students with real problems, crack a puzzle, and open treasure chests. About 5 minutes, no wrong answers, +{ADVENTURE_XP_REWARD} XP.
          </p>
          <div className="flex gap-3 justify-center flex-wrap">
            <button onClick={() => setIntro(false)} className="btn-primary text-sm px-6 py-3">Enter the Academy →</button>
            {isSignupFlow && <button onClick={() => navigate('/questionnaire')} className="btn-ghost text-sm px-6 py-3">Skip for now</button>}
          </div>
        </main>
      </div>
    )
  }

  // ── Results ────────────────────────────────────────────────────────────
  if (phase === 'done' || phase === 'saving') {
    const top = result?.interestSummary?.[0]
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
        <Navbar />
        <main className="max-w-lg mx-auto px-4 py-12 text-center">
          <div style={{ fontSize: 56, marginBottom: 12 }} className="animate-float">🎉</div>
          <h1 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 26, color: 'var(--ink)', marginBottom: 6 }}>You explored the whole academy!</h1>
          <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', marginBottom: 4 }}>+{ADVENTURE_XP_REWARD} XP earned</p>
          {phase === 'saving' ? (
            <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-4)', marginTop: 20 }}>Saving your signals…</p>
          ) : (
            <div className="space-y-4 mt-6 text-left">
              {top && (
                <div className="card p-5">
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)', marginBottom: 8 }}>Your dominant instinct</p>
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 20, color: 'var(--primary)' }}>{INTEREST_LABELS[top.tag] || top.tag}</p>
                  <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginTop: 6 }}>A supplementary signal — it doesn't override your stream recommendation, but adds context to it.</p>
                </div>
              )}
              <div className="card p-5">
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)', marginBottom: 10 }}>Skills this evidenced</p>
                <div className="space-y-2">
                  {Object.entries(result.skillTargets).sort((a, b) => b[1] - a[1]).map(([skill, val]) => (
                    <div key={skill} className="flex items-center justify-between">
                      <span style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-2)' }}>{SKILL_META[skill]?.icon} {SKILL_META[skill]?.label || skill}</span>
                      <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: SKILL_META[skill]?.color }}>{val}%</span>
                    </div>
                  ))}
                </div>
              </div>
              {result.subjectScores && Object.keys(result.subjectScores).length > 0 && (
                <div className="card p-5">
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: 'var(--ink)', marginBottom: 10 }}>Treasure Vault results</p>
                  <div className="space-y-2">
                    {Object.entries(result.subjectScores).map(([subj, val]) => (
                      <div key={subj} className="flex items-center justify-between">
                        <span style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-2)' }}>{SUBJECT_LABELS[subj] || subj}</span>
                        <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12.5, color: val >= 70 ? '#16A34A' : val >= 40 ? '#D97706' : '#DC2626' }}>{val}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex gap-2 justify-center flex-wrap mt-2">
                <button onClick={goToNext} className="btn-primary text-sm px-5 py-2.5">{isSignupFlow ? 'Continue to Assessment →' : 'View Career Twin →'}</button>
                <button onClick={playAgain} className="btn-ghost text-sm px-5 py-2.5">Play Again</button>
              </div>
            </div>
          )}
        </main>
      </div>
    )
  }

  // ── Map view ───────────────────────────────────────────────────────────
  if (viewingMap) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
        <Navbar />
        <main className="max-w-lg mx-auto px-4 py-10">
          <div className="flex items-center justify-between mb-2">
            <span className="badge">🏛️ Academy Map</span>
            {isSignupFlow && <Link to="/questionnaire" style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)', textDecoration: 'none' }}>Skip →</Link>}
          </div>
          <h2 style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 20, color: 'var(--ink)', marginTop: 10, marginBottom: 4 }}>
            {completedScenes.length === 0 ? 'Choose your first room' : completedScenes.length >= SCENES.length ? 'Adventure complete!' : 'Choose your next room'}
          </h2>
          <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', marginBottom: 20 }}>{completedScenes.length} of {SCENES.length} rooms explored</p>

          <div style={{ position: 'relative', paddingLeft: 8 }}>
            <div style={{ position: 'absolute', left: 27, top: 24, bottom: 24, width: 3, background: 'var(--border)', borderRadius: 99 }} />
            {SCENES.map((s, i) => {
              const done = completedScenes.includes(s.id)
              const unlocked = i === 0 || completedScenes.includes(SCENES[i - 1].id)
              return (
                <button key={s.id} disabled={!unlocked} onClick={() => enterScene(i)} style={{
                  display: 'flex', alignItems: 'center', gap: 14, width: '100%', textAlign: 'left',
                  background: 'none', border: 'none', cursor: unlocked ? 'pointer' : 'default', padding: '10px 0', position: 'relative',
                }}>
                  <div style={{
                    width: 56, height: 56, borderRadius: '50%', flexShrink: 0, position: 'relative', zIndex: 1,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26,
                    background: done ? '#F0FDF4' : unlocked ? 'linear-gradient(135deg,#4F6EF7,#7C3AED)' : 'var(--surface-2)',
                    border: `2px solid ${done ? '#16A34A' : unlocked ? 'transparent' : 'var(--border)'}`,
                    boxShadow: unlocked && !done ? '0 4px 16px rgba(79,110,247,0.35)' : 'none',
                    opacity: unlocked ? 1 : 0.5,
                  }}>{done ? '✅' : unlocked ? s.emoji || '🚪' : '🔒'}</div>
                  <div>
                    <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14.5, color: unlocked ? 'var(--ink)' : 'var(--ink-4)' }}>{s.title}</p>
                    <p style={{ fontFamily: 'Inter', fontSize: 11.5, color: 'var(--ink-4)' }}>{done ? 'Explored' : unlocked ? 'Tap to enter' : 'Locked'}</p>
                  </div>
                </button>
              )
            })}
          </div>
        </main>
      </div>
    )
  }

  // ── Active scene ───────────────────────────────────────────────────────
  const scene = SCENES[sceneIndex]
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', position: 'relative' }}>
      <Navbar />
      <main className="max-w-lg mx-auto px-4 py-10">
        {scene.type === 'hidden-object' && <HiddenObjectScene scene={scene} onComplete={(signals) => onSceneComplete(scene.id, signals)} />}
        {scene.type === 'character' && <CharacterScene scene={scene} onComplete={(signals) => onSceneComplete(scene.id, signals)} />}
        {scene.type === 'order-puzzle' && <OrderPuzzleScene scene={scene} onComplete={(signals) => onSceneComplete(scene.id, signals)} />}
        {scene.type === 'treasure-hunt' && <TreasureHuntScene scene={scene} onComplete={(signals, chests) => onSceneComplete(scene.id, signals, chests)} />}
      </main>
      {celebrate && <Confetti variant="emoji" count={24} />}
    </div>
  )
}

// ── Hidden Object scene ───────────────────────────────────────────────────
function HiddenObjectScene({ scene, onComplete }) {
  const [found, setFound] = useState([])
  const [shake, setShake] = useState(null)
  const [note, setNote] = useState(null)

  function click(item) {
    if (found.includes(item.id)) return
    if (!item.useful) {
      setShake(item.id); setTimeout(() => setShake(null), 400)
      setNote(item.note)
      return
    }
    const next = [...found, item.id]
    setFound(next)
    setNote(item.note)
    if (next.length >= scene.findCount) {
      setTimeout(() => onComplete(scene.items.filter(i => next.includes(i.id)).map(i => ({ interest: i.interest, skills: i.skills }))), 700)
    }
  }

  return (
    <div>
      <p className="badge mb-2">{scene.emoji} {scene.title}</p>
      <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', lineHeight: 1.6, marginBottom: 6 }}>{scene.intro}</p>
      <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--primary)', fontWeight: 600, marginBottom: 14 }}>Found {found.length} of {scene.findCount}</p>
      <div style={{ position: 'relative', height: 320, borderRadius: 18, background: scene.background, overflow: 'hidden', boxShadow: 'inset 0 0 40px rgba(0,0,0,0.3)' }}>
        {scene.items.map(item => (
          <button key={item.id} onClick={() => click(item)} disabled={found.includes(item.id)} style={{
            position: 'absolute', left: `${item.x}%`, top: `${item.y}%`, transform: 'translate(-50%,-50%)',
            fontSize: 30, background: 'none', border: 'none', cursor: found.includes(item.id) ? 'default' : 'pointer',
            opacity: found.includes(item.id) ? 0.15 : 1,
            animation: shake === item.id ? 'shakeX .4s ease' : 'itemFloat 3s ease-in-out infinite',
            animationDelay: `${(item.x % 5) * 0.15}s`,
            filter: found.includes(item.id) ? 'none' : 'drop-shadow(0 2px 6px rgba(0,0,0,0.4))',
          }}>{found.includes(item.id) ? '✨' : item.emoji}</button>
        ))}
      </div>
      {note && <p style={{ fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-3)', marginTop: 10, fontStyle: 'italic' }}>{note}</p>}
      <style>{`
        @keyframes itemFloat { 0%,100%{ transform:translate(-50%,-50%) translateY(0) } 50%{ transform:translate(-50%,-50%) translateY(-6px) } }
        @keyframes shakeX { 0%,100%{ transform:translate(-50%,-50%) } 25%{ transform:translate(-60%,-50%) } 75%{ transform:translate(-40%,-50%) } }
      `}</style>
    </div>
  )
}

// ── Character dialogue scene ──────────────────────────────────────────────
function CharacterScene({ scene, onComplete }) {
  const [reaction, setReaction] = useState(null)
  const [picked, setPicked] = useState(false)

  function choose(opt) {
    setPicked(true)
    setReaction(opt.reaction)
    setTimeout(() => onComplete([{ interest: opt.interest, skills: opt.skills }]), 900)
  }

  return (
    <div>
      <p className="badge mb-3">{scene.character.emoji} {scene.title}</p>
      <div className="card p-5 mb-5" style={{ borderLeft: `4px solid ${scene.character.color}` }}>
        <div className="flex items-start gap-3">
          <div style={{ fontSize: 44, animation: 'charBob 2.4s ease-in-out infinite' }}>{picked ? (reaction?.split(' ')[0] || scene.character.emoji) : scene.character.emoji}</div>
          <div>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13.5, color: scene.character.color, marginBottom: 4 }}>{scene.character.name}</p>
            <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.6 }}>"{scene.dialogue}"</p>
          </div>
        </div>
      </div>
      {!picked ? (
        <div className="space-y-2.5">
          {scene.options.map((opt, i) => (
            <button key={i} onClick={() => choose(opt)} style={{
              width: '100%', textAlign: 'left', fontFamily: 'Inter', fontSize: 13.5, color: 'var(--ink-2)',
              background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 12,
              padding: '12px 16px', cursor: 'pointer', transition: 'all .15s', lineHeight: 1.5,
            }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.background = 'var(--primary-bg)' }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--surface-2)' }}>
              {opt.label}
            </button>
          ))}
        </div>
      ) : (
        <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', textAlign: 'center' }}>{scene.character.name} feels {reaction} about your advice…</p>
      )}
      <style>{`@keyframes charBob { 0%,100%{ transform:translateY(0) } 50%{ transform:translateY(-5px) } }`}</style>
    </div>
  )
}

// ── Visual ordering puzzle ────────────────────────────────────────────────
function OrderPuzzleScene({ scene, onComplete }) {
  const shuffled = useRef([...scene.tileSizes].sort(() => Math.random() - 0.5)).current
  const [placed, setPlaced] = useState([])
  const [wrongPulse, setWrongPulse] = useState(null)
  const sortedAsc = [...scene.tileSizes].sort((a, b) => a - b)

  function click(size, idx) {
    const key = `${size}-${idx}`
    if (placed.includes(key)) return
    const expected = sortedAsc[placed.length]
    if (size !== expected) {
      setWrongPulse(key); setTimeout(() => setWrongPulse(null), 400)
      return
    }
    const next = [...placed, key]
    setPlaced(next)
    if (next.length >= scene.tileSizes.length) {
      setTimeout(() => onComplete([{ interest: scene.interest, skills: scene.skills }]), 700)
    }
  }

  return (
    <div className="text-center">
      <p className="badge mb-3">{scene.emoji} {scene.title}</p>
      <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', lineHeight: 1.6, marginBottom: 20 }}>{scene.intro}</p>
      <div className="card p-8 flex items-end justify-center gap-4" style={{ minHeight: 160 }}>
        {shuffled.map((size, idx) => {
          const key = `${size}-${idx}`
          const done = placed.includes(key)
          return (
            <button key={key} onClick={() => click(size, idx)} disabled={done} style={{
              fontSize: size, background: 'none', border: 'none', cursor: done ? 'default' : 'pointer',
              opacity: done ? 0.25 : 1, transition: 'transform .15s',
              animation: wrongPulse === key ? 'shakeX .4s ease' : 'spin 6s linear infinite',
              animationPlayState: done ? 'paused' : 'running',
            }}>{scene.tileEmoji}</button>
          )
        })}
      </div>
      <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', marginTop: 10 }}>{placed.length} of {scene.tileSizes.length} placed</p>
      <style>{`
        @keyframes spin { from{ transform:rotate(0deg) } to{ transform:rotate(360deg) } }
        @keyframes shakeX { 0%,100%{ transform:translateX(0) } 25%{ transform:translateX(-6px) } 75%{ transform:translateX(6px) } }
      `}</style>
    </div>
  )
}

// ── Treasure hunt (chest-wrapped knowledge check) ─────────────────────────
function TreasureHuntScene({ scene, onComplete }) {
  const [opened, setOpened] = useState({}) // id -> { correct }
  const [active, setActive] = useState(null)
  const chestLog = useRef([])

  function openChest(chest) { setActive(chest) }

  function answer(chest, idx) {
    const correct = idx === chest.correctIndex
    setOpened(o => ({ ...o, [chest.id]: { correct } }))
    chestLog.current = [...chestLog.current, { subject: chest.subject, correct }]
    setTimeout(() => {
      setActive(null)
      if (Object.keys(opened).length + 1 >= scene.chests.length) {
        onComplete([], chestLog.current)
      }
    }, 1100)
  }

  return (
    <div>
      <p className="badge mb-2">{scene.emoji} {scene.title}</p>
      <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', lineHeight: 1.6, marginBottom: 6 }}>{scene.intro}</p>
      <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--primary)', fontWeight: 600, marginBottom: 14 }}>{Object.keys(opened).length} of {scene.chests.length} chests opened</p>

      {!active ? (
        <div className="grid grid-cols-3 gap-3">
          {scene.chests.map(chest => {
            const done = opened[chest.id]
            return (
              <button key={chest.id} onClick={() => !done && openChest(chest)} disabled={!!done} className="card p-4 text-center" style={{
                cursor: done ? 'default' : 'pointer', background: done ? (done.correct ? '#F0FDF4' : '#FFFBEB') : 'var(--surface)',
              }}>
                <div style={{ fontSize: 30, marginBottom: 4 }}>{done ? (done.correct ? '🏆' : '📭') : '🔒'}</div>
                <p style={{ fontFamily: 'Inter', fontSize: 10.5, color: 'var(--ink-4)' }}>{SUBJECT_LABELS[chest.subject]}</p>
              </button>
            )
          })}
        </div>
      ) : (
        <div className="card depth-card p-6" style={{ borderTop: '3px solid #7C3AED', animation: 'fadeUp .3s ease both' }}>
          <p style={{ fontFamily: 'Inter', fontSize: 10.5, fontWeight: 700, color: '#7C3AED', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>{active.emoji} {SUBJECT_LABELS[active.subject]} riddle</p>
          <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)', lineHeight: 1.5, marginBottom: 18 }}>{active.question}</p>
          <div className="space-y-2.5">
            {active.options.map((opt, i) => {
              const answered = opened[active.id]
              const isCorrectOpt = i === active.correctIndex
              let bg = 'var(--surface-2)', border = 'var(--border)', color = 'var(--ink-2)'
              if (answered && isCorrectOpt) { bg = '#F0FDF4'; border = '#BBF7D0'; color = '#166534' }
              return (
                <button key={i} onClick={() => !answered && answer(active, i)} disabled={!!answered} style={{
                  width: '100%', textAlign: 'left', fontFamily: 'Inter', fontSize: 13.5, color,
                  background: bg, border: `1px solid ${border}`, borderRadius: 12, padding: '12px 16px',
                  cursor: answered ? 'default' : 'pointer', lineHeight: 1.5,
                }}>{opt} {answered && isCorrectOpt && '✓'}</button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
