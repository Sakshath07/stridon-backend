// src/lib/ai.js — Multi-provider AI orchestrator.
//
// WHY THIS EXISTS: across this project's setup, each single AI provider has
// had a different way of breaking — a dead/shared demo model, a rate-limited
// key, a provider that needs billing before it does anything useful. Picking
// one provider and hoping keeps hitting the same failure mode: one point of
// failure. This file fixes that structurally — configure Groq and/or Gemini
// in .env, and the app tries them in order, automatically moving to the next
// one if a provider fails for ANY reason (invalid key, rate limit, service
// outage — doesn't matter). The chatbot only fully fails if both do.
//
// Priority order (first configured wins): Groq → Gemini. Both have genuine
// free tiers with no billing required. OpenAI support was removed — this
// project runs on Groq + Gemini only now. Groq goes first: the browser-side
// Gemini key has been failing 100% of live calls (confirmed via the admin
// dashboard's per-provider usage counts), so putting it first only added a
// guaranteed-failed attempt (and latency) before every single reply. Move it
// back to first once the underlying key/quota issue is diagnosed and fixed —
// check the browser console for the actual [Gemini] error on a failed call.

import { groqConfigured, groqCall, groqStream } from './providers/groq'
import { geminiConfigured, geminiCall, geminiStream } from './providers/gemini'
import { trackUsage, RESOURCES } from './usageTracker'

const PROVIDERS = [
  { name: 'Groq',   configured: groqConfigured,   call: groqCall,   stream: groqStream,   resource: RESOURCES.GROQ },
  { name: 'Gemini', configured: geminiConfigured, call: geminiCall, stream: geminiStream, resource: RESOURCES.GEMINI },
]

// The admin dashboard counts real provider calls, not feature usage — one
// prompt that falls through Groq to Gemini is a failed Groq call plus a
// successful Gemini one, which is exactly what an operator needs to see when
// a key is rate-limited. Fire-and-forget; see lib/usageTracker.js.
function report(provider, ok) {
  trackUsage(provider.resource, ok)
}

function activeProviders() {
  return PROVIDERS.filter(p => p.configured())
}

export function isAIConfigured() {
  return activeProviders().length > 0
}

export function getConfiguredProviderNames() {
  return activeProviders().map(p => p.name)
}

/**
 * Non-streaming call — tries every configured provider in order.
 * Returns { text, provider } from whichever one succeeds first.
 *
 * @param {string}   prompt
 * @param {Function} onRetryCountdown - called each second during a rate-limit wait
 * @param {number}   maxTokens
 * @param {boolean}  skipRetry        - if true, never wait-and-retry on rate limit
 * @param {boolean}  grounded         - use the live-web-search model/tool
 * @param {boolean}  jsonMode         - force a valid JSON object response
 */
export async function callAI(prompt, onRetryCountdown, maxTokens = 1024, skipRetry = false, grounded = false, jsonMode = false) {
  const providers = activeProviders()
  if (providers.length === 0) throw new Error('NO_API_KEY')

  let lastErr
  for (let i = 0; i < providers.length; i++) {
    const p = providers[i]
    const isLast = i === providers.length - 1
    try {
      const text = await p.call(prompt, maxTokens, jsonMode, grounded)
      report(p, true)
      return { text, provider: p.name }
    } catch (err) {
      lastErr = err
      report(p, false)
      console.warn(`[AI] ${p.name} failed (${err.message})${isLast ? '' : ' — trying next provider'}`)

      // A provider that reports retryAfter (currently: Groq) is telling us
      // its limit is a short, fast-refilling window — worth one quick
      // same-provider retry before cascading, since the next provider may
      // have a worse limit (e.g. Gemini's free tier is a 24h daily cap, not
      // per-minute — no amount of waiting fixes that mid-session). A
      // provider that DOESN'T report retryAfter skips straight to cascade.
      if (err.message === 'RATE_LIMIT' && err.retryAfter && !skipRetry) {
        const WAIT = Math.min(err.retryAfter, 10)
        for (let s = WAIT; s > 0; s--) { onRetryCountdown?.(s); await new Promise(r => setTimeout(r, 1000)) }
        onRetryCountdown?.(0)
        try {
          const text = await p.call(prompt, maxTokens, jsonMode, grounded)
          report(p, true)
          return { text, provider: p.name }
        } catch (err2) { lastErr = err2; report(p, false) }
      }

      // Sole configured provider with no retryAfter hint (e.g. only Gemini
      // set, generic 429): still worth a longer wait since there's no
      // fallback to cascade to anyway.
      if (err.message === 'RATE_LIMIT' && !err.retryAfter && isLast && providers.length === 1 && !skipRetry) {
        const WAIT = 65
        for (let s = WAIT; s > 0; s--) { onRetryCountdown?.(s); await new Promise(r => setTimeout(r, 1000)) }
        onRetryCountdown?.(0)
        try {
          const text = await p.call(prompt, maxTokens, jsonMode, grounded)
          report(p, true)
          return { text, provider: p.name }
        } catch (err2) { lastErr = err2; report(p, false) }
      }
    }
  }
  throw lastErr
}

/**
 * Streaming call — tries each configured provider's stream in order until
 * one produces output. onChunk(fullTextSoFar, delta) fires as tokens arrive.
 * Returns { text, provider }.
 */
export async function callAIStream(prompt, onChunk, maxTokens = 1024, grounded = false) {
  const providers = activeProviders()
  if (providers.length === 0) throw new Error('NO_API_KEY')

  let lastErr
  for (let i = 0; i < providers.length; i++) {
    const p = providers[i]
    try {
      const text = await p.stream(prompt, maxTokens, onChunk, grounded)
      report(p, true)
      return { text, provider: p.name }
    } catch (err) {
      lastErr = err
      report(p, false)
      console.warn(`[AI] ${p.name} streaming failed (${err.message})${i === providers.length - 1 ? '' : ' — trying next provider'}`)

      // Same short same-provider retry as callAI — see that comment for why.
      if (err.message === 'RATE_LIMIT' && err.retryAfter) {
        await new Promise(r => setTimeout(r, Math.min(err.retryAfter, 10) * 1000))
        try {
          const text = await p.stream(prompt, maxTokens, onChunk, grounded)
          report(p, true)
          return { text, provider: p.name }
        } catch (err2) { lastErr = err2; report(p, false) }
      }
    }
  }
  throw lastErr
}
