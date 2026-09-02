// src/components/OtpInput.jsx
// Segmented 6-digit code entry: one box per digit, auto-advance on type,
// backspace walks back, arrow keys move focus, and pasting a full code
// (e.g. from a messaging app's "copy code" suggestion) fills every box at
// once. Replaces the old single <input maxLength={6}> — easier to scan,
// easier to correct a single wrong digit, and reads as a lot less "just a
// text field" for something students will do on every signup.
import { useEffect, useRef, useState } from 'react'

export default function OtpInput({ length = 6, value, onChange, onComplete, error, disabled, autoFocus = true }) {
  const [digits, setDigits] = useState(() => Array.from({ length }, (_, i) => value?.[i] || ''))
  const refs = useRef([])

  // Keep in sync if parent resets value (e.g. after a failed verify + resend)
  useEffect(() => {
    setDigits(Array.from({ length }, (_, i) => value?.[i] || ''))
  }, [value, length])

  useEffect(() => {
    if (autoFocus && refs.current[0]) refs.current[0].focus()
  }, [autoFocus])

  function emit(next) {
    setDigits(next)
    const joined = next.join('')
    onChange?.(joined)
    if (joined.length === length && next.every(d => d !== '')) onComplete?.(joined)
  }

  function handleChange(i, raw) {
    const clean = raw.replace(/\D/g, '')
    if (!clean) { const next = [...digits]; next[i] = ''; emit(next); return }
    // Handles fast typing/IME where more than one char lands in one box
    const chars = clean.split('')
    const next = [...digits]
    let idx = i
    for (const ch of chars) {
      if (idx >= length) break
      next[idx] = ch
      idx++
    }
    emit(next)
    const focusIdx = Math.min(idx, length - 1)
    refs.current[focusIdx]?.focus()
  }

  function handleKeyDown(i, e) {
    if (e.key === 'Backspace') {
      if (digits[i]) {
        const next = [...digits]; next[i] = ''; emit(next)
      } else if (i > 0) {
        const next = [...digits]; next[i - 1] = ''; emit(next)
        refs.current[i - 1]?.focus()
      }
    } else if (e.key === 'ArrowLeft' && i > 0) {
      refs.current[i - 1]?.focus()
    } else if (e.key === 'ArrowRight' && i < length - 1) {
      refs.current[i + 1]?.focus()
    }
  }

  function handlePaste(e) {
    e.preventDefault()
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!text) return
    const next = Array.from({ length }, (_, i) => text[i] || '')
    emit(next)
    refs.current[Math.min(text.length, length - 1)]?.focus()
  }

  return (
    <div className="flex items-center justify-center gap-2" onPaste={handlePaste}>
      {Array.from({ length }).map((_, i) => (
        <input
          key={i}
          ref={el => (refs.current[i] = el)}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={digits[i]}
          disabled={disabled}
          onChange={e => handleChange(i, e.target.value)}
          onKeyDown={e => handleKeyDown(i, e)}
          onFocus={e => e.target.select()}
          aria-label={`Digit ${i + 1} of ${length}`}
          className={`otp-box ${digits[i] ? 'filled' : ''} ${error ? 'error' : ''}`}
        />
      ))}
    </div>
  )
}
