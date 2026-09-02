// src/components/TiltCard.jsx
// Thin polymorphic wrapper around useTilt3D so it's usable inside .map()
// generated card grids (a raw hook call can't live inside a loop, but each
// <TiltCard> JSX instance gets its own component instance, so each one
// tracks its own hover state independently). Renders as a plain <div> by
// default, or pass `as={Link}` etc. to keep whatever element the card
// actually needs (routing, semantics) while gaining the tilt/glare effect.
import { useTilt3D } from '../lib/useTilt3D'

export default function TiltCard({ as: As = 'div', className = '', style, max, scale, glare, children, ...rest }) {
  const tilt = useTilt3D({ max, scale, glare })
  return (
    <As
      ref={tilt.ref}
      onMouseMove={tilt.onMouseMove}
      onMouseLeave={tilt.onMouseLeave}
      className={`tilt-surface ${className}`}
      style={{ ...tilt.style, ...style }}
      {...rest}
    >
      {children}
    </As>
  )
}
