// src/lib/dynamicQuestions.js
// Fetches board-syllabus-grounded questions and explanations.
// Features multi-tier caching (in-memory + sessionStorage) and instant
// fallback to curated syllabi and browser-side AI so learning and tests
// never stall or show blank error states.

import { getCuratedSyllabus, getNcertPdfUrl } from '../data/curatedSyllabus'
import { callAI, isAIConfigured } from './ai'

const ML_API_URL = import.meta.env.VITE_ML_API_URL || 'http://localhost:8000'

const SUBJECT_LABELS = {
  mathematics: 'Mathematics',
  science: 'Science',
  english: 'English',
  social_studies: 'Social Science',
  computer: 'Computer Science',
  physics: 'Physics',
  chemistry: 'Chemistry',
  biology: 'Biology',
  history_civics: 'History & Civics',
  geography: 'Geography',
  history: 'History',
  political_science: 'Political Science',
  economics: 'Economics',
}

// Memory caches for super-fast navigation
const memorySyllabusCache = new Map()
const memoryQuestionCache = new Map()
const memoryExplanationCache = new Map()

function withState(params, state) {
  if (state) params.set('state', state)
  return params
}

/**
 * Fetch syllabus for board/class/subject.
 * 1. Checks memory cache (0ms)
 * 2. Checks sessionStorage (0ms)
 * 3. Tries backend with a 3.5s timeout
 * 4. Gracefully falls back to curated syllabus if backend is offline or slow.
 * NEVER throws and NEVER returns an empty chapter list.
 */
export async function fetchSyllabus(board, classLevel, subjectId, state) {
  const subject = SUBJECT_LABELS[subjectId] || subjectId
  const cacheKey = `syllabus_${board}_${classLevel}_${subject}_${state || ''}`

  // 1. Check in-memory cache
  if (memorySyllabusCache.has(cacheKey)) {
    return memorySyllabusCache.get(cacheKey)
  }

  // 2. Check sessionStorage
  try {
    const stored = sessionStorage.getItem(cacheKey)
    if (stored) {
      const parsed = JSON.parse(stored)
      if (parsed?.chapters?.length > 0) {
        memorySyllabusCache.set(cacheKey, parsed)
        return parsed
      }
    }
  } catch {}

  // 3. Fallback ready instantly
  const fallbackData = getCuratedSyllabus(board, classLevel, subject, state)

  // 4. Try backend with a 10s timeout (allows cold syllabus scrapes to resolve)
  try {
    const qs = withState(new URLSearchParams(), state).toString()
    const url = `${ML_API_URL}/api/v1/syllabus/${encodeURIComponent(board)}/${encodeURIComponent(classLevel)}/${encodeURIComponent(subject)}${qs ? `?${qs}` : ''}`
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) })

    if (res.ok) {
      const data = await res.json()
      if (data?.chapters?.length > 0) {
        // Merge verified or default NCERT PDF urls if not provided
        if (board === 'CBSE' && (!data.chapterResources || Object.keys(data.chapterResources).length === 0)) {
          data.chapterResources = fallbackData.chapterResources
        }
        memorySyllabusCache.set(cacheKey, data)
        try { sessionStorage.setItem(cacheKey, JSON.stringify(data)) } catch {}
        return data
      }
    }
  } catch (err) {
    // Backend offline, slow, or network error — fall through to curated data
    console.warn('[STRIDON] Syllabus remote fetch timed out/unavailable, using curated syllabus:', err.message)
  }

  // 5. Store and return curated fallback
  memorySyllabusCache.set(cacheKey, fallbackData)
  try { sessionStorage.setItem(cacheKey, JSON.stringify(fallbackData)) } catch {}
  return fallbackData
}

/**
 * Fetch dynamic board-aligned test questions.
 * Uses a responsive 8s timeout with local fallback on error or timeout.
 */
export async function fetchDynamicQuestions(board, classLevel, subjectId, count = 10, { forceRefresh = false, excludeHashes = [], difficultyBias = null, chapter = null, state = null } = {}) {
  const subject = SUBJECT_LABELS[subjectId] || subjectId
  const excludeSet = new Set(excludeHashes || [])
  const cacheKey = `dq_${board}_${classLevel}_${subject}_${chapter || 'all'}_${difficultyBias || 'norm'}`

  if (!forceRefresh && memoryQuestionCache.has(cacheKey)) {
    const cached = memoryQuestionCache.get(cacheKey)
    const freshQuestions = (cached?.questions || []).filter(q => !excludeSet.has(q.hash))
    if (freshQuestions.length >= count) {
      return { ...cached, questions: freshQuestions.slice(0, count) }
    }
  }

  try {
    const res = await fetch(`${ML_API_URL}/api/v1/questions/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ board, classLevel, subject, count, forceRefresh, excludeHashes, difficultyBias, chapter, state }),
      signal: AbortSignal.timeout(8000), // Fast 8s timeout so test is never stuck
    })

    if (res.ok) {
      const data = await res.json()
      if (data?.questions?.length > 0) {
        // Filter out any excluded hashes just in case
        const filtered = data.questions.filter(q => !excludeSet.has(q.hash))
        const finalData = { ...data, questions: filtered.length ? filtered : data.questions }
        memoryQuestionCache.set(cacheKey, finalData)
        return finalData
      }
    }
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail || `questions HTTP ${res.status}`)
  } catch (err) {
    console.warn('[STRIDON] Dynamic questions generation offline/slow:', err.message)
    throw err
  }
}

/**
 * Fetch chapter explanation for Chapter Tutor.
 * 1. Checks memory & localStorage cache (instant)
 * 2. Tries backend (5s timeout)
 * 3. If backend is offline, generates explanation directly via browser-side AI (Groq/Gemini)!
 */
export async function fetchChapterExplanation(board, classLevel, subjectId, chapter, state) {
  const subject = SUBJECT_LABELS[subjectId] || subjectId
  const cacheKey = `ch_exp_${board}_${classLevel}_${subject}_${chapter}`

  if (memoryExplanationCache.has(cacheKey)) {
    return memoryExplanationCache.get(cacheKey)
  }

  try {
    const stored = localStorage.getItem(cacheKey)
    if (stored) {
      const parsed = JSON.parse(stored)
      if (parsed?.overview && parsed?.sections?.length) {
        memoryExplanationCache.set(cacheKey, parsed)
        return parsed
      }
    }
  } catch {}

  // Try backend first
  try {
    const qs = withState(new URLSearchParams(), state).toString()
    const url = `${ML_API_URL}/api/v1/chapter-explanation/${encodeURIComponent(board)}/${encodeURIComponent(classLevel)}/${encodeURIComponent(subject)}/${encodeURIComponent(chapter)}${qs ? `?${qs}` : ''}`
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) })
    if (res.ok) {
      const data = await res.json()
      if (data?.overview) {
        memoryExplanationCache.set(cacheKey, data)
        try { localStorage.setItem(cacheKey, JSON.stringify(data)) } catch {}
        return data
      }
    }
  } catch (err) {
    console.warn('[STRIDON] Backend chapter explainer unavailable, generating via browser AI:', err.message)
  }

  // Fallback: Generate via browser-side AI if configured
  if (isAIConfigured()) {
    try {
      const prompt = `You are STRIDON's expert curriculum tutor. Explain the chapter "${chapter}" for a ${classLevel} student studying under the ${board} board in ${subject}.

Return a JSON object with this exact structure:
{
  "overview": "Clear 2-3 sentence conceptual overview of what this chapter is about.",
  "sections": [
    { "heading": "Key Topic 1", "explanation": "Clear, student-friendly explanation with core principles." },
    { "heading": "Key Topic 2", "explanation": "Detailed explanation of the next major subtopic." },
    { "heading": "Key Topic 3", "explanation": "Practical applications or problem-solving approaches." }
  ],
  "keyTerms": [
    { "term": "Core Term 1", "definition": "Accurate, concise definition." },
    { "term": "Core Term 2", "definition": "Accurate, concise definition." }
  ],
  "examples": [
    "A practical, illustrative real-world example or worked problem.",
    "Another common exam-style application."
  ],
  "summary": "Concise bullet-style takeaway summarizing what to remember for exams."
}
Only output valid JSON.`

      const result = await callAI(prompt, null, 1500, true, false, true)
      if (result?.text) {
        let clean = result.text.trim()
        clean = clean.replace(/^```json/i, '').replace(/^```/, '').replace(/```$/, '').trim()
        const parsed = JSON.parse(clean)
        memoryExplanationCache.set(cacheKey, parsed)
        try { localStorage.setItem(cacheKey, JSON.stringify(parsed)) } catch {}
        return parsed
      }
    } catch (aiErr) {
      console.warn('[STRIDON] Browser AI explanation generation error:', aiErr.message)
    }
  }

  // Pure static emergency fallback so the student is never left with an empty screen
  const defaultExplanation = {
    overview: `This chapter covers key foundational principles of ${chapter} aligned with the ${board} ${classLevel} ${subject} syllabus.`,
    sections: [
      { heading: 'Core Concepts', explanation: `Understanding the definitions, fundamental laws, and systematic principles that govern ${chapter}. Focus on conceptual clarity before moving to problem solving.` },
      { heading: 'Analytical Methods & Formulas', explanation: `Learn how key relations are applied to solve textbook and board exam questions systematically.` },
      { heading: 'Common Exam Focus Areas', explanation: `Key theorems, definitions, and frequent questions asked in ${board} board assessments for ${chapter}.` },
    ],
    keyTerms: [
      { term: 'Key Principle', definition: `The central theoretical concept underlying ${chapter}.` },
      { term: 'Standard Application', definition: `The prescribed problem-solving technique tested in ${board} exams.` },
    ],
    examples: [
      `Review standard worked questions from the ${board} textbook for this chapter.`,
      `Practice numerical and conceptual questions at the end of the chapter.`,
    ],
    summary: `Master the basic definitions and key derivations, and practice regular problems from this chapter.`,
  }

  memoryExplanationCache.set(cacheKey, defaultExplanation)
  return defaultExplanation
}
