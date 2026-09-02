// src/components/StarField.jsx
// Generates a subtle animated star background for auth pages

import { useMemo } from 'react'

export default function StarField({ count = 80 }) {
  const stars = useMemo(() => (
    Array.from({ length: count }, (_, i) => ({
      id: i,
      top:      `${Math.random() * 100}%`,
      left:     `${Math.random() * 100}%`,
      size:     Math.random() > 0.85 ? 3 : Math.random() > 0.5 ? 2 : 1,
      duration: `${2 + Math.random() * 4}s`,
      delay:    `${Math.random() * 5}s`,
      opacity:  Math.random() * 0.5 + 0.1,
    }))
  ), [count])

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 0 }}>
      {stars.map(s => (
        <div
          key={s.id}
          className="absolute rounded-full"
          style={{
            top: s.top,
            left: s.left,
            width: s.size,
            height: s.size,
            background: s.size > 2 ? '#22d3ee' : 'white',
            opacity: s.opacity,
            animation: `twinkle ${s.duration} ease-in-out ${s.delay} infinite`,
          }}
        />
      ))}

      {/* Gradient blobs for ambient glow */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full pointer-events-none"
           style={{ background: 'radial-gradient(circle, rgba(34,211,238,0.06) 0%, transparent 70%)', filter: 'blur(40px)' }} />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full pointer-events-none"
           style={{ background: 'radial-gradient(circle, rgba(129,140,248,0.08) 0%, transparent 70%)', filter: 'blur(40px)' }} />
    </div>
  )
}
