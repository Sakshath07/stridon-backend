// src/components/Confetti.jsx
// Shared celebration burst — previously copy-pasted with two different
// visual styles (Dashboard.jsx used falling colored shapes, StudyPlanner.jsx
// used falling emoji), each with its own inline keyframe. One component now,
// reused for task completion, streak milestones, and achievement unlocks.
import { useMemo } from 'react'

const SHAPE_COLORS = ['#4F6EF7', '#7C3AED', '#F97316', '#22C55E', '#F59E0B', '#EF4444', '#EC4899']
const EMOJIS = ['🎉', '✨', '⭐', '🎊', '💫']

export default function Confetti({ variant = 'shapes', count = 30 }) {
  const pieces = useMemo(() => Array.from({ length: count }, (_, i) => ({
    id: i,
    left: Math.random() * 100,
    delay: Math.random() * 0.4,
    duration: 0.8 + Math.random() * 0.8,
    ...(variant === 'shapes'
      ? { color: SHAPE_COLORS[i % SHAPE_COLORS.length], round: Math.random() > 0.5 }
      : { emoji: EMOJIS[i % EMOJIS.length], size: 14 + Math.random() * 14 }),
  })), [variant, count])

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 999, overflow: 'hidden' }} aria-hidden="true">
      {pieces.map(p => variant === 'shapes' ? (
        <div key={p.id} style={{
          position: 'absolute', left: `${p.left}%`, top: '-20px', width: 8, height: 8,
          borderRadius: p.round ? '50%' : '2px', background: p.color,
          animation: `confettiFallShapes ${p.duration}s ease-in ${p.delay}s forwards`,
        }} />
      ) : (
        <span key={p.id} style={{
          position: 'absolute', left: `${p.left}%`, top: '-5%', fontSize: p.size,
          animation: `confettiFallEmoji ${p.duration}s ease-in ${p.delay}s forwards`,
        }}>{p.emoji}</span>
      ))}
      <style>{`
        @keyframes confettiFallShapes { to { transform: translateY(100vh) rotate(720deg); opacity: 0 } }
        @keyframes confettiFallEmoji  { to { transform: translateY(100vh) rotate(360deg); opacity: 0 } }
      `}</style>
    </div>
  )
}
