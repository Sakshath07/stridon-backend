// src/lib/shareCard.js
// Draws a shareable 1200×630 result card straight to a <canvas> using the
// imperative Canvas 2D API — deliberately NOT an SVG-to-image conversion,
// which has real cross-browser gotchas (tainted canvases, web fonts not
// resolving inside a separately-decoded <img>). No new dependency either;
// this fits the same hand-rolled-visuals pattern as AuthAurora/Confetti.
const W = 1200, H = 630

function roundRect(ctx, x, y, w, h, r) {
  if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return }
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
  const words = text.split(' ')
  let line = '', lines = []
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w }
    else line = test
  }
  lines.push(line)
  lines = lines.slice(0, maxLines)
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight))
  return lines.length
}

function blob(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color); g.addColorStop(1, 'transparent')
  ctx.globalAlpha = alpha
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.globalAlpha = 1
}

// data: { name, headline, subheadline, statLabel, statValue, tagline }
export function drawShareCard(canvas, data) {
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')

  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#4F6EF7'); bg.addColorStop(1, '#7C3AED')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  blob(ctx, W * 0.12, H * 0.18, 260, '#22D3EE', 0.32)
  blob(ctx, W * 0.92, H * 0.9, 300, '#EC4899', 0.28)

  // Faint particle scatter, matching the AuthAurora look used throughout the app.
  for (let i = 0; i < 45; i++) {
    ctx.globalAlpha = 0.12 + Math.random() * 0.18
    ctx.fillStyle = 'white'
    ctx.beginPath()
    ctx.arc(Math.random() * W, Math.random() * H, Math.random() * 1.8 + 0.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1

  // Logo mark
  const logoX = 64, logoY = 56, logoSize = 56
  roundRect(ctx, logoX, logoY, logoSize, logoSize, 16)
  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  ctx.fill()
  ctx.fillStyle = 'white'
  ctx.font = '800 30px "DM Sans", Arial, sans-serif'
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText('S', logoX + logoSize / 2, logoY + logoSize / 2 + 2)

  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
  ctx.font = '700 24px "DM Sans", Arial, sans-serif'
  ctx.fillStyle = 'white'
  ctx.fillText('STRIDON', logoX + logoSize + 18, logoY + logoSize / 2 + 9)

  // Content panel
  const px = 64, py = 160, pw = W - 128, ph = H - 160 - 64
  roundRect(ctx, px, py, pw, ph, 28)
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.font = '600 20px Inter, Arial, sans-serif'
  ctx.fillText(`${data.name}'s STRIDON Match`, px + 44, py + 56)

  ctx.fillStyle = 'white'
  ctx.font = '800 50px "DM Sans", Arial, sans-serif'
  const headlineLines = wrapText(ctx, data.headline, px + 44, py + 128, pw - 88, 58)

  if (data.subheadline) {
    ctx.fillStyle = 'rgba(255,255,255,0.82)'
    ctx.font = '400 19px Inter, Arial, sans-serif'
    ctx.fillText(data.subheadline, px + 44, py + 128 + headlineLines * 58 + 30)
  }

  if (data.statLabel && data.statValue) {
    ctx.fillStyle = 'white'
    ctx.font = '800 44px "DM Sans", Arial, sans-serif'
    ctx.fillText(String(data.statValue), px + 44, py + ph - 66)
    ctx.fillStyle = 'rgba(255,255,255,0.7)'
    ctx.font = '700 13px Inter, Arial, sans-serif'
    ctx.fillText(data.statLabel.toUpperCase(), px + 44, py + ph - 38)
  }

  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.font = '500 14px Inter, Arial, sans-serif'
  ctx.fillText(data.tagline || 'Discover your path at STRIDON', W / 2, H - 28)
}

export function canvasToBlob(canvas) {
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
}
