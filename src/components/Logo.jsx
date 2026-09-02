// src/components/Logo.jsx
// STRIDON's brand mark — the S-ribbon/compass/graduation-cap illustration,
// background-removed and cropped from the full lockup (public/logo-mark.png
// via .crop-logo.mjs, run once). Used everywhere the old flat gradient-
// square-with-"S" placeholder used to appear. Deliberately no background
// box around it — the mark is already a full-color illustration, so a
// colored square behind it would just look redundant/cluttered. The
// wordmark stays as real DOM text (not baked into the image) so it keeps
// scaling crisply and adapting to light/dark theme via var(--ink).
export default function Logo({ size = 40, animate = true, glow = true, className = '' }) {
  return (
    <img
      src="/logo-mark.png"
      alt="STRIDON"
      width={size}
      height={size}
      className={`${animate ? 'animate-float' : ''} ${className}`}
      style={{
        width: size, height: size, objectFit: 'contain', flexShrink: 0,
        filter: glow ? 'drop-shadow(0 2px 8px rgba(79,110,247,0.45))' : 'none',
      }}
    />
  )
}
