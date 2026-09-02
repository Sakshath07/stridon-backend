// src/pages/Achievements.jsx
import Navbar from '../components/Navbar'
import TiltCard from '../components/TiltCard'
import { useAchievements } from '../context/AchievementsContext'

export default function Achievements() {
  const { unlockedIds, achievements } = useAchievements()

  const categories = [...new Set(achievements.map(a => a.category))]
  const unlockedCount = achievements.filter(a => unlockedIds.includes(a.id)).length
  const pct = Math.round((unlockedCount / achievements.length) * 100)

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="mb-6 animate-slide-up">
          <div className="badge mb-3">🏆 Achievements</div>
          <h1 className="gradient-text" style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 28, marginBottom: 6 }}>
            Your Trophy Room
          </h1>
          <p style={{ fontFamily: 'Inter', fontSize: 14, color: 'var(--ink-3)' }}>
            {unlockedCount} of {achievements.length} unlocked
          </p>
        </div>

        <div className="card depth-card p-5 mb-8 animate-slide-up stagger-1">
          <div className="flex items-center justify-between mb-2">
            <span style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>Overall Progress</span>
            <span style={{ fontFamily: 'DM Sans', fontWeight: 800, fontSize: 14, color: 'var(--primary)' }}>{pct}%</span>
          </div>
          <div style={{ height: 8, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
            <div style={{ height: '100%', borderRadius: 99, width: `${pct}%`, background: 'linear-gradient(90deg, var(--primary), #7C3AED)', transition: 'width 1s ease' }} />
          </div>
        </div>

        {categories.map((cat, ci) => (
          <div key={cat} className="mb-8 animate-slide-up" style={{ animationDelay: `${0.1 + ci * 0.05}s` }}>
            <h2 style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)', marginBottom: 12 }}>{cat}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {achievements.filter(a => a.category === cat).map((a, i) => {
                const unlocked = unlockedIds.includes(a.id)
                return (
                  <TiltCard key={a.id} max={unlocked ? 8 : 3}
                    className={`card p-4 text-center ${unlocked ? 'depth-card' : ''}`}
                    style={{
                      opacity: unlocked ? 1 : 0.55,
                      animation: `scaleIn .35s ease ${i * 0.03}s both`,
                      border: unlocked ? '1.5px solid var(--primary-border)' : '1.5px solid var(--border)',
                      background: unlocked ? 'linear-gradient(135deg, var(--primary-bg), var(--surface))' : 'var(--surface-2)',
                    }}>
                    <div style={{ fontSize: 30, marginBottom: 8, filter: unlocked ? 'none' : 'grayscale(1)' }}>
                      {unlocked ? a.icon : '🔒'}
                    </div>
                    <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13, color: unlocked ? 'var(--ink)' : 'var(--ink-4)', marginBottom: 3 }}>
                      {a.title}
                    </p>
                    <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)', lineHeight: 1.4 }}>
                      {a.desc}
                    </p>
                  </TiltCard>
                )
              })}
            </div>
          </div>
        ))}
      </main>
    </div>
  )
}
