// src/components/AdaptiveEngineCard.jsx
// Makes the Q-learning adaptive-difficulty engine (RLContext.jsx) visible.
// It's a real algorithm — epsilon-greedy Q-learning with a persisted
// Q-table — that was previously invisible beyond a one-line recommendation
// pill on the Tests page. `epsilon` (exploration rate) starts at 0.4 and
// decays toward 0.05 as the engine gathers more episodes, so `1 - epsilon`
// reads naturally as a growing "confidence" percentage.
import { useRL } from '../context/RLContext'
import TiltCard from './TiltCard'

export default function AdaptiveEngineCard() {
  const { episode, epsilon } = useRL()
  const confidence = Math.round((1 - epsilon) * 100)

  return (
    <TiltCard className="card depth-card p-5" max={6}>
      <div className="flex items-center gap-2 mb-2">
        <span style={{ fontSize: 18 }}>🧠</span>
        <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>Adaptive Engine</p>
      </div>
      <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)', marginBottom: 12, lineHeight: 1.5 }}>
        {episode > 0
          ? `STRIDON has learned from ${episode} of your study session${episode !== 1 ? 's' : ''} — tuning difficulty and pacing to fit you.`
          : "STRIDON starts learning your pace from your very first test — difficulty adapts to you, not the other way around."}
      </p>
      <div className="flex items-center justify-between mb-1.5">
        <span style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>Confidence</span>
        <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 12, color: 'var(--primary)' }}>{confidence}%</span>
      </div>
      <div style={{ height: 6, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
        <div style={{ height: '100%', borderRadius: 99, width: `${confidence}%`, background: 'linear-gradient(90deg, var(--primary), #7C3AED)', transition: 'width 1s ease' }} />
      </div>
    </TiltCard>
  )
}
