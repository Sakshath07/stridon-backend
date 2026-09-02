// src/lib/useTilt3D.js
// Pointer-tracking 3D tilt for cards — real perspective/rotateX/rotateY
// transforms plus a cursor-following glare, applied via a hook (not a
// wrapping component) so it can be spread onto whatever element a page
// already renders — a <div className="card">, a <Link className="card">,
// a <button> — without changing DOM structure or layout. That matters here
// because several pages (Tests, StreamExplanation, StudyPlanner) have
// nontrivial grid/flex layouts and business logic around these cards; this
// only ever adds a ref + two event handlers + a style patch, never restructures.
//
// Usage: const tilt = useTilt3D()
//        <div ref={tilt.ref} onMouseMove={tilt.onMouseMove} onMouseLeave={tilt.onMouseLeave}
//             className="card tilt-surface" style={tilt.style}>...
import { useCallback, useMemo, useRef } from 'react'

const REDUCE_MOTION =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function useTilt3D({ max = 8, scale = 1.015, glare = true } = {}) {
  const ref = useRef(null)

  const onMouseMove = useCallback((e) => {
    if (REDUCE_MOTION || !ref.current) return
    const el = ref.current
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    const rx = (0.5 - py) * max * 2
    const ry = (px - 0.5) * max * 2
    el.style.transition = 'transform 0.08s linear'
    el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) scale3d(${scale},${scale},${scale})`
    if (glare) {
      el.style.setProperty('--glare-x', `${px * 100}%`)
      el.style.setProperty('--glare-y', `${py * 100}%`)
      el.style.setProperty('--glare-o', '1')
    }
  }, [max, scale, glare])

  const onMouseLeave = useCallback(() => {
    if (!ref.current) return
    const el = ref.current
    el.style.transition = 'transform 0.5s cubic-bezier(0.16,1,0.3,1)'
    el.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)'
    el.style.setProperty('--glare-o', '0')
  }, [])

  // Spread directly onto an element's style prop alongside any existing styles.
  const style = useMemo(() => ({ transformStyle: 'preserve-3d' }), [])

  return { ref, onMouseMove, onMouseLeave, style }
}
