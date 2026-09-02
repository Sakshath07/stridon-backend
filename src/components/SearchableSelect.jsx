// src/components/SearchableSelect.jsx
// Type-to-filter combobox for long lists (states/cities/schools) where a
// plain <select> would mean scrolling through hundreds of options. Always
// accepts free text too — nothing in STRIDON's location data is exhaustive,
// so a student whose city/school isn't listed must still be able to type it
// and move on rather than getting stuck.
import { useEffect, useRef, useState } from 'react'

export default function SearchableSelect({
  value, onChange, options, placeholder, disabled,
  onOptionSelect, freeTextLabel = 'Use', renderOption,
}) {
  const [query, setQuery] = useState(value || '')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const rootRef = useRef(null)

  useEffect(() => { setQuery(value || '') }, [value])

  useEffect(() => {
    function onClickOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const norm = (s) => (s || '').toLowerCase()
  const getLabel = (opt) => typeof opt === 'string' ? opt : opt.label
  const filtered = query.trim()
    ? options.filter(opt => norm(getLabel(opt)).includes(norm(query))).slice(0, 50)
    : options.slice(0, 50)

  function select(opt) {
    const label = getLabel(opt)
    setQuery(label)
    onChange?.(label)
    onOptionSelect?.(typeof opt === 'string' ? { label: opt } : opt)
    setOpen(false)
  }

  function handleKeyDown(e) {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) { setOpen(true); return }
    if (e.key === 'ArrowDown') { setHighlight(h => Math.min(h + 1, filtered.length - 1)); e.preventDefault() }
    else if (e.key === 'ArrowUp') { setHighlight(h => Math.max(h - 1, 0)); e.preventDefault() }
    else if (e.key === 'Enter') {
      e.preventDefault()
      if (filtered[highlight]) select(filtered[highlight])
      else { onChange?.(query.trim()); setOpen(false) }
    } else if (e.key === 'Escape') { setOpen(false) }
  }

  return (
    <div ref={rootRef} style={{ position: 'relative' }}>
      <input
        type="text"
        className="input-field"
        placeholder={placeholder}
        disabled={disabled}
        value={query}
        onChange={e => { setQuery(e.target.value); setHighlight(0); setOpen(true); if (!e.target.value) onChange?.('') }}
        onFocus={() => setOpen(true)}
        onBlur={() => { if (query.trim() !== (value || '')) onChange?.(query.trim()) }}
        onKeyDown={handleKeyDown}
      />
      {open && !disabled && (
        <div
          style={{
            position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 4, zIndex: 30,
            maxHeight: 260, overflowY: 'auto', borderRadius: 12,
            background: 'var(--surface)', border: '1px solid var(--border)',
            boxShadow: '0 12px 32px rgba(0,0,0,0.18)',
          }}>
          {filtered.length === 0 && (
            <div style={{ padding: '10px 14px', fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-4)' }}>
              No matches — press Enter to use "{query}" as typed
            </div>
          )}
          {filtered.map((opt, i) => (
            <button
              key={getLabel(opt) + i}
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={() => select(opt)}
              style={{
                display: 'block', width: '100%', textAlign: 'left', padding: '9px 14px',
                background: i === highlight ? 'var(--surface-2)' : 'transparent',
                border: 'none', cursor: 'pointer', fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-2)',
              }}
              onMouseEnter={() => setHighlight(i)}
            >
              {renderOption ? renderOption(opt) : getLabel(opt)}
            </button>
          ))}
          {query.trim() && !filtered.some(o => norm(getLabel(o)) === norm(query)) && (
            <button
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={() => { onChange?.(query.trim()); setOpen(false) }}
              style={{
                display: 'block', width: '100%', textAlign: 'left', padding: '9px 14px',
                borderTop: '1px solid var(--border)', background: 'transparent', border: 'none',
                borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--border)',
                cursor: 'pointer', fontFamily: 'Inter', fontSize: 12.5, color: 'var(--primary)', fontWeight: 600,
              }}
            >
              {freeTextLabel} "{query.trim()}"
            </button>
          )}
        </div>
      )}
    </div>
  )
}
