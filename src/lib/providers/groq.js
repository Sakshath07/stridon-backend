// src/lib/providers/groq.js — Groq provider (OpenAI-compatible, generous free tier)
const BASE_URL = 'https://api.groq.com/openai/v1/chat/completions'
// The llama-3.x models this used to point to were removed from Groq's
// catalog. gpt-oss is Groq's current flagship open-weight chat model
// (hosted by Groq, not an OpenAI API call — no OpenAI billing involved).
const MODEL_CHAIN = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']
const GROUNDED_CHAIN = ['groq/compound', 'groq/compound-mini']

export function groqConfigured() {
  const key = import.meta.env.VITE_GROQ_API_KEY
  return !!key && key.trim().length >= 20 && key.trim() !== 'your_groq_api_key_here'
}

function buildBody(prompt, maxTokens, model, jsonMode, stream) {
  const body = { model, messages: [{ role: 'user', content: prompt }], temperature: 0.85, max_tokens: maxTokens, top_p: 0.95, stream: !!stream }
  if (jsonMode) body.response_format = { type: 'json_object' }
  return body
}

function classifyError(res, apiMsg) {
  if (res.status === 401 || res.status === 403) return 'INVALID_KEY'
  if (res.status === 404 || /does not exist|not found/i.test(apiMsg)) return 'MODEL_NOT_FOUND'
  if (res.status === 503 || res.status === 502) return 'SERVICE_DOWN'
  return `HTTP_${res.status}:${apiMsg || 'Unknown error'}`
}

async function attempt(key, model, prompt, maxTokens, jsonMode) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 45_000)
  let res
  try {
    res = await fetch(BASE_URL, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key.trim()}` },
      body: JSON.stringify(buildBody(prompt, maxTokens, model, jsonMode, false)),
    })
  } catch (e) { clearTimeout(timeout); throw new Error(e.name === 'AbortError' ? 'TIMEOUT' : `NETWORK:${e.message}`) }
  clearTimeout(timeout)
  if (res.status === 429) throw rateLimitError(res)
  if (!res.ok) {
    let body = {}; try { body = await res.json() } catch (_) {}
    const msg = body?.error?.message || ''
    console.error('[Groq]', model, res.status, msg)
    throw new Error(classifyError(res, msg))
  }
  const data = await res.json()
  const text = data.choices?.[0]?.message?.content || ''
  if (!text) throw new Error('EMPTY_RESPONSE')
  return text
}

// Groq's free tier caps tokens-per-minute account-wide (shared across
// models), refilling continuously — so a 429 here is usually a few-second
// blip, not a real outage. retry-after tells the orchestrator (ai.js)
// exactly how long to wait before retrying the same provider instead of
// cascading straight to a fallback that may have its own, worse limit
// (e.g. Gemini's free tier is a 24h daily cap, not a per-minute one).
function rateLimitError(res) {
  const err = new Error('RATE_LIMIT')
  const header = Number(res.headers.get('retry-after'))
  err.retryAfter = Number.isFinite(header) && header > 0 ? header : 3
  return err
}

export async function groqCall(prompt, maxTokens, jsonMode, grounded) {
  const key = import.meta.env.VITE_GROQ_API_KEY
  if (!groqConfigured()) throw new Error('NO_API_KEY')
  const chain = grounded ? GROUNDED_CHAIN : MODEL_CHAIN
  let lastErr
  for (const model of chain) {
    try { return await attempt(key, model, prompt, maxTokens, jsonMode) }
    catch (err) { lastErr = err; if (err.message !== 'MODEL_NOT_FOUND') throw err }
  }
  throw lastErr
}

export async function groqStream(prompt, maxTokens, onChunk, grounded) {
  const key = import.meta.env.VITE_GROQ_API_KEY
  if (!groqConfigured()) throw new Error('NO_API_KEY')
  const chain = grounded ? GROUNDED_CHAIN : MODEL_CHAIN
  let lastErr
  for (const model of chain) {
    try { return await streamOne(key, model, prompt, maxTokens, onChunk) }
    catch (err) { lastErr = err; if (err.message !== 'MODEL_NOT_FOUND') throw err }
  }
  throw lastErr
}

async function streamOne(key, model, prompt, maxTokens, onChunk) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 60_000)
  let res
  try {
    res = await fetch(BASE_URL, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key.trim()}` },
      body: JSON.stringify(buildBody(prompt, maxTokens, model, false, true)),
    })
  } catch (e) { clearTimeout(timeout); throw new Error(e.name === 'AbortError' ? 'TIMEOUT' : `NETWORK:${e.message}`) }
  if (res.status === 429) { clearTimeout(timeout); throw rateLimitError(res) }
  if (!res.ok) {
    clearTimeout(timeout)
    let body = {}; try { body = await res.json() } catch (_) {}
    const msg = body?.error?.message || ''
    console.error('[Groq stream]', model, res.status, msg)
    throw new Error(classifyError(res, msg))
  }
  const reader = res.body.getReader(); const decoder = new TextDecoder()
  let buffer = '', fullText = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n'); buffer = lines.pop()
      for (const line of lines) {
        const t = line.trim()
        if (!t.startsWith('data:')) continue
        const json = t.slice(5).trim()
        if (!json || json === '[DONE]') continue
        try {
          const parsed = JSON.parse(json)
          const delta = parsed.choices?.[0]?.delta?.content || ''
          if (delta) { fullText += delta; onChunk?.(fullText, delta) }
        } catch (_) {}
      }
    }
  } finally { clearTimeout(timeout) }
  if (!fullText) throw new Error('EMPTY_RESPONSE')
  return fullText
}
