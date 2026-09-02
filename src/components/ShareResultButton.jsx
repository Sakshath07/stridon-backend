// src/components/ShareResultButton.jsx
// Nothing in the app could previously be shown off or shared anywhere — no
// export, download, or share existed. This renders a branded result card
// (see lib/shareCard.js) and, on mobile, hands it to the OS share sheet via
// the Web Share API (so a student can send it straight to WhatsApp/
// Instagram/a parent) — falling back to a plain image download on desktop
// browsers that don't support sharing files.
import { useRef, useState } from 'react'
import { drawShareCard, canvasToBlob } from '../lib/shareCard'

export default function ShareResultButton({ name, headline, subheadline, statLabel, statValue, filename = 'stridon-result', className = '', style }) {
  const canvasRef = useRef(null)
  const [busy, setBusy] = useState(false)

  async function handleShare() {
    setBusy(true)
    try {
      const canvas = canvasRef.current
      drawShareCard(canvas, { name, headline, subheadline, statLabel, statValue })
      const blob = await canvasToBlob(canvas)
      const file = new File([blob], `${filename}.png`, { type: 'image/png' })

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'My STRIDON result',
          text: `${name}: ${headline}`,
        }).catch(() => { /* user cancelled the share sheet — not an error */ })
      } else {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url; a.download = `${filename}.png`
        document.body.appendChild(a); a.click(); a.remove()
        setTimeout(() => URL.revokeObjectURL(url), 4000)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <canvas ref={canvasRef} style={{ display: 'none' }} aria-hidden="true" />
      <button onClick={handleShare} disabled={busy} className={className} style={style}>
        {busy ? 'Preparing…' : '📤 Share Result'}
      </button>
    </>
  )
}
