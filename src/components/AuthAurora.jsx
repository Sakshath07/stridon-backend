// src/components/AuthAurora.jsx
// Animated, theme-aware backdrop for the auth flow (Login / Signup / Verify /
// Profile Setup). Two layers:
//   1. Slow-drifting CSS gradient blobs — cheap, GPU-composited, no JS cost.
//   2. A <canvas> constellation field — small nodes that gently drift and
//      draw a faint line to nearby neighbours, softly parallaxing toward the
//      pointer. Reads --primary / --accent from the current theme so it
//      matches light/dark automatically instead of hardcoding colours.
//
// Replaces the old StarField.jsx, which referenced a `twinkle` keyframe that
// was never defined anywhere in index.css (so it rendered static, non-
// animated dots) and wasn't actually mounted on any page.
//
// Fully inert to interaction (pointer-events: none) and respects
// prefers-reduced-motion by freezing on the first painted frame.

import { useEffect, useRef } from 'react'

function hexToRgb(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})/i.exec(hex.trim())
  if (!m) return { r: 79, g: 110, b: 247 }
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) }
}

// opacity < 1 is used on content-dense app pages (Dashboard, Tests, etc.) so
// the ambient motion reads as depth in the margins/gaps rather than fighting
// with cards and text for attention.
export default function AuthAurora({ density = 46, opacity = 1 }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = null
    let width = 0, height = 0, dpr = Math.min(window.devicePixelRatio || 1, 2)
    let nodes = []
    const pointer = { x: -9999, y: -9999, active: false }

    const styles = getComputedStyle(document.documentElement)
    const primary = hexToRgb(styles.getPropertyValue('--primary') || '#4F6EF7')
    const accent  = hexToRgb(styles.getPropertyValue('--accent')  || '#7C3AED')

    function resize() {
      width = canvas.parentElement.clientWidth
      height = canvas.parentElement.clientHeight
      canvas.width = width * dpr
      canvas.height = height * dpr
      canvas.style.width = width + 'px'
      canvas.style.height = height + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const count = Math.round((width * height) / 18000) + Math.min(density, 12)
      nodes = Array.from({ length: Math.min(count, density) }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.18,
        vy: (Math.random() - 0.5) * 0.18,
        r: Math.random() * 1.6 + 0.6,
        hueMix: Math.random(),
      }))
    }

    function step() {
      ctx.clearRect(0, 0, width, height)

      for (const n of nodes) {
        n.x += n.vx
        n.y += n.vy
        if (pointer.active) {
          const dx = n.x - pointer.x, dy = n.y - pointer.y
          const dist = Math.hypot(dx, dy)
          if (dist < 140) {
            const pull = (140 - dist) / 140 * 0.02
            n.vx += (dx / (dist || 1)) * pull
            n.vy += (dy / (dist || 1)) * pull
          }
        }
        n.vx *= 0.995; n.vy *= 0.995
        if (n.x < -20) n.x = width + 20; if (n.x > width + 20) n.x = -20
        if (n.y < -20) n.y = height + 20; if (n.y > height + 20) n.y = -20
      }

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j]
          const d = Math.hypot(a.x - b.x, a.y - b.y)
          if (d < 118) {
            const c = a.hueMix > 0.5 ? primary : accent
            ctx.strokeStyle = `rgba(${c.r},${c.g},${c.b},${(1 - d / 118) * 0.16})`
            ctx.lineWidth = 1
            ctx.beginPath()
            ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y)
            ctx.stroke()
          }
        }
      }

      for (const n of nodes) {
        const c = n.hueMix > 0.5 ? primary : accent
        ctx.fillStyle = `rgba(${c.r},${c.g},${c.b},0.55)`
        ctx.beginPath()
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2)
        ctx.fill()
      }

      if (!reduceMotion) raf = requestAnimationFrame(step)
    }

    function onMove(e) {
      const rect = canvas.getBoundingClientRect()
      const p = e.touches ? e.touches[0] : e
      pointer.x = p.clientX - rect.left
      pointer.y = p.clientY - rect.top
      pointer.active = true
    }
    function onLeave() { pointer.active = false }

    resize()
    step()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerleave', onLeave)

    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerleave', onLeave)
    }
  }, [density])

  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none" style={{ zIndex: 0, opacity }} aria-hidden="true">
      <div className="aurora-blob aurora-blob-1" />
      <div className="aurora-blob aurora-blob-2" />
      <div className="aurora-blob aurora-blob-3" />
      <canvas ref={canvasRef} className="absolute inset-0" />
      <div className="aurora-grain" />
    </div>
  )
}
