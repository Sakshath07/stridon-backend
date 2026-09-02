// src/components/AchievementToast.jsx
// Global celebration popup for newly-unlocked achievements — mounted once
// at the app shell (App.jsx) so it fires no matter which page triggered the
// unlock. Queues multiple simultaneous unlocks and shows them one at a time.
import { useEffect, useState } from 'react'
import { useAchievements } from '../context/AchievementsContext'
import Confetti from './Confetti'

export default function AchievementToast() {
  const { newlyUnlocked, clearNewlyUnlocked, achievements } = useAchievements()
  const [queue, setQueue] = useState([])
  const [current, setCurrent] = useState(null)

  useEffect(() => {
    if (newlyUnlocked.length === 0) return
    setQueue(prev => [...prev, ...newlyUnlocked])
    clearNewlyUnlocked()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newlyUnlocked])

  useEffect(() => {
    if (current || queue.length === 0) return
    setCurrent(queue[0])
    setQueue(prev => prev.slice(1))
  }, [queue, current])

  useEffect(() => {
    if (!current) return
    const t = setTimeout(() => setCurrent(null), 5000)
    return () => clearTimeout(t)
  }, [current])

  if (!current) return null
  const a = achievements.find(x => x.id === current)
  if (!a) return null

  return (
    <>
      <Confetti variant="shapes" count={40} />
      <div onClick={() => setCurrent(null)} className="animate-card-bounce"
           style={{ position: 'fixed', top: 20, left: '50%', transform: 'translateX(-50%)', zIndex: 1000, cursor: 'pointer', maxWidth: 380, width: 'calc(100% - 32px)' }}>
        <div className="card depth-card p-4" style={{
          display: 'flex', gap: 12, alignItems: 'center',
          border: '1.5px solid var(--primary-border)',
          background: 'linear-gradient(135deg, var(--primary-bg), var(--surface))',
        }}>
          <div style={{ fontSize: 34, flexShrink: 0 }} className="animate-check-pop">{a.icon}</div>
          <div style={{ minWidth: 0 }}>
            <p style={{ fontFamily: 'Inter', fontSize: 10, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Achievement Unlocked</p>
            <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>{a.title}</p>
            <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>{a.desc}</p>
          </div>
        </div>
      </div>
    </>
  )
}
