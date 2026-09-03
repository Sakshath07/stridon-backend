// src/lib/markdown.js — shared LLM-reply renderer
// Line-based (not one big regex pass) so headers, tables, and lists — the
// three things LLM replies actually use — render properly instead of the
// literal "### " / "| Item | Value |" text that would otherwise leak
// through. Shared between the Mentor (Guidance.jsx) and the Chapter Tutor's
// doubt-chat (Learn.jsx) — both stream markdown-formatted LLM replies and
// need the exact same rendering.
function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function renderInline(s) {
  return s
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+?)\*/g, '<em>$1</em>')
}

export function renderMd(text) {
  if (!text) return ''
  const lines = escapeHtml(text).split('\n')
  const html = []
  let listBuffer = null // { type: 'ul'|'ol', items: [] }

  function flushList() {
    if (!listBuffer) return
    const style = listBuffer.type === 'ul' ? 'list-style:disc' : 'list-style:decimal'
    html.push(`<${listBuffer.type} style="margin:8px 0;padding-left:22px">` +
      listBuffer.items.map(it => `<li style="margin-bottom:5px;${style}">${renderInline(it)}</li>`).join('') +
      `</${listBuffer.type}>`)
    listBuffer = null
  }

  let i = 0
  while (i < lines.length) {
    const trimmed = lines[i].trim()

    // Markdown table: a "| a | b |" row followed by a "|---|---|" separator
    if (/^\|.*\|$/.test(trimmed) && lines[i + 1] && /^\|?[\s:-]+\|[\s:|-]*$/.test(lines[i + 1].trim())) {
      flushList()
      const headerCells = trimmed.slice(1, -1).split('|').map(c => c.trim())
      const rows = []
      i += 2
      while (i < lines.length && /^\|.*\|$/.test(lines[i].trim())) {
        rows.push(lines[i].trim().slice(1, -1).split('|').map(c => c.trim()))
        i++
      }
      html.push('<table style="border-collapse:collapse;width:100%;margin:10px 0;font-size:13px">')
      html.push('<thead><tr>' + headerCells.map(c => `<th style="text-align:left;padding:6px 10px;border-bottom:2px solid var(--border)">${renderInline(c)}</th>`).join('') + '</tr></thead>')
      html.push('<tbody>' + rows.map(r => '<tr>' + r.map(c => `<td style="padding:6px 10px;border-bottom:1px solid var(--border)">${renderInline(c)}</td>`).join('') + '</tr>').join('') + '</tbody>')
      html.push('</table>')
      continue
    }

    const headerMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed)
    if (headerMatch) {
      flushList()
      const size = { 1: 16, 2: 15, 3: 14, 4: 13 }[headerMatch[1].length] || 14
      html.push(`<div style="font-family:'DM Sans';font-weight:800;font-size:${size}px;margin:10px 0 6px">${renderInline(headerMatch[2])}</div>`)
      i++
      continue
    }

    const bulletMatch = /^[-•]\s+(.+)$/.exec(trimmed)
    if (bulletMatch) {
      if (!listBuffer || listBuffer.type !== 'ul') { flushList(); listBuffer = { type: 'ul', items: [] } }
      listBuffer.items.push(bulletMatch[1])
      i++
      continue
    }

    const numMatch = /^\d+\.\s+(.+)$/.exec(trimmed)
    if (numMatch) {
      if (!listBuffer || listBuffer.type !== 'ol') { flushList(); listBuffer = { type: 'ol', items: [] } }
      listBuffer.items.push(numMatch[1])
      i++
      continue
    }

    flushList()
    html.push(trimmed === '' ? '<br/>' : renderInline(lines[i]) + '<br/>')
    i++
  }
  flushList()
  return html.join('')
}
