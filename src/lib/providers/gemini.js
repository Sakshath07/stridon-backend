// src/lib/providers/gemini.js — Gemini provider (genuine free tier, no billing needed)
const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models'
// "-latest" aliases first so this chain keeps working as Google retires
// dated model names (gemini-2.0-flash and gemini-2.5-flash were both
// retired for new callers as of writing — pinned names go stale).
const MODEL_CHAIN = ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-3.5-flash']

export function geminiConfigured() {
  const key = import.meta.env.VITE_GEMINI_API_KEY
  return !!key && key.trim().length >= 20 && key.trim() !== 'your_gemini_api_key_here'
}

function buildBody(prompt, maxTokens, jsonMode, grounded) {
  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.85, maxOutputTokens: maxTokens, topP: 0.95 },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT',        threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_HATE_SPEECH',       threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' },
    ],
  }
  if (grounded) body.tools = [{ google_search: {} }]
  else if (jsonMode) body.generationConfig.responseMimeType = 'application/json'
  return body
}

function classify(res, apiMsg) {
  if (res.status === 401 || res.status === 403) return 'INVALID_KEY'
  if (res.status === 400 && /API_KEY/i.test(apiMsg)) return 'INVALID_KEY'
  if (res.status === 404 || /not found/i.test(apiMsg)) return 'MODEL_NOT_FOUND'
  if (res.status === 503 || res.status === 502) return 'SERVICE_DOWN'
  return `HTTP_${res.status}:${apiMsg || 'Unknown error'}`
}

async function attempt(key, model, prompt, maxTokens, jsonMode, grounded) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 45_000)
  let res
  try {
    res = await fetch(`${BASE_URL}/${model}:generateContent?key=${key.trim()}`, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildBody(prompt, maxTokens, jsonMode, grounded)),
    })
  } catch (e) { clearTimeout(timeout); throw new Error(e.name === 'AbortError' ? 'TIMEOUT' : `NETWORK:${e.message}`) }
  clearTimeout(timeout)
  if (res.status === 429) throw new Error('RATE_LIMIT')
  if (!res.ok) {
    let body = {}; try { body = await res.json() } catch (_) {}
    const msg = body?.error?.message || ''
    console.error('[Gemini]', model, res.status, msg)
    throw new Error(classify(res, msg))
  }
  const data = await res.json()
  const text = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || ''
  if (data.candidates?.[0]?.finishReason === 'SAFETY') throw new Error('SAFETY_BLOCK')
  if (!text) throw new Error('EMPTY_RESPONSE')
  return text
}

export async function geminiCall(prompt, maxTokens, jsonMode, grounded) {
  const key = import.meta.env.VITE_GEMINI_API_KEY
  if (!geminiConfigured()) throw new Error('NO_API_KEY')
  let lastErr
  for (const model of MODEL_CHAIN) {
    try { return await attempt(key, model, prompt, maxTokens, jsonMode, grounded) }
    catch (err) { lastErr = err; if (err.message !== 'MODEL_NOT_FOUND' && err.message !== 'SERVICE_DOWN' && err.message !== 'TIMEOUT') throw err }
  }
  throw lastErr
}

export async function geminiStream(prompt, maxTokens, onChunk, grounded) {
  const key = import.meta.env.VITE_GEMINI_API_KEY
  if (!geminiConfigured()) throw new Error('NO_API_KEY')
  let lastErr
  for (const model of MODEL_CHAIN) {
    try { return await streamOne(key, model, prompt, maxTokens, grounded, onChunk) }
    catch (err) { lastErr = err; if (err.message !== 'MODEL_NOT_FOUND' && err.message !== 'SERVICE_DOWN' && err.message !== 'TIMEOUT') throw err }
  }
  throw lastErr
}

async function streamOne(key, model, prompt, maxTokens, grounded, onChunk) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 60_000)
  let res
  try {
    res = await fetch(`${BASE_URL}/${model}:streamGenerateContent?alt=sse&key=${key.trim()}`, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildBody(prompt, maxTokens, false, grounded)),
    })
  } catch (e) { clearTimeout(timeout); throw new Error(e.name === 'AbortError' ? 'TIMEOUT' : `NETWORK:${e.message}`) }
  if (res.status === 429) { clearTimeout(timeout); throw new Error('RATE_LIMIT') }
  if (!res.ok) {
    clearTimeout(timeout)
    let body = {}; try { body = await res.json() } catch (_) {}
    const msg = body?.error?.message || ''
    console.error('[Gemini stream]', model, res.status, msg)
    throw new Error(classify(res, msg))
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
          const delta = parsed.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || ''
          if (delta) { fullText += delta; onChunk?.(fullText, delta) }
          if (parsed.candidates?.[0]?.finishReason === 'SAFETY') throw new Error('SAFETY_BLOCK')
        } catch (parseErr) { if (parseErr.message === 'SAFETY_BLOCK') throw parseErr }
      }
    }
  } finally { clearTimeout(timeout) }
  if (!fullText) throw new Error('EMPTY_RESPONSE')
  return fullText
}
