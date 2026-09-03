// src/lib/dynamicQuestions.js
// Fetches board-syllabus-grounded, freshly-generated questions from
// stridon-backend. Callers should always have a local QUESTION_BANK
// fallback ready — this is best-effort (backend may be offline, Gemini key
// may be unset, or the board site may not be scrapeable that day) and
// throws rather than silently returning something misleading.

const ML_API_URL = import.meta.env.VITE_ML_API_URL || 'http://localhost:8000'

// Subject ids (src/data/boardSubjects.js) -> the label the backend/syllabus
// expects. Board-specific ids (ICSE/Cambridge split subjects) included
// alongside the original 5 so fetchSyllabus/fetchDynamicQuestions work no
// matter which board's subject list the student is looking at.
const SUBJECT_LABELS = {
  mathematics: 'Mathematics',
  science: 'Science',
  english: 'English',
  social_studies: 'Social Studies',
  computer: 'Computer Science',
  physics: 'Physics',
  chemistry: 'Chemistry',
  biology: 'Biology',
  history_civics: 'History & Civics',
  geography: 'Geography',
}

export async function fetchSyllabus(board, classLevel, subjectId) {
  const subject = SUBJECT_LABELS[subjectId] || subjectId
  const url = `${ML_API_URL}/api/v1/syllabus/${encodeURIComponent(board)}/${encodeURIComponent(classLevel)}/${encodeURIComponent(subject)}`
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) })
  if (!res.ok) throw new Error(`syllabus HTTP ${res.status}`)
  return res.json()
}

export async function fetchDynamicQuestions(board, classLevel, subjectId, count = 10, { forceRefresh = false, excludeHashes = [], difficultyBias = null, chapter = null } = {}) {
  const subject = SUBJECT_LABELS[subjectId] || subjectId
  const res = await fetch(`${ML_API_URL}/api/v1/questions/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ board, classLevel, subject, count, forceRefresh, excludeHashes, difficultyBias, chapter }),
    // The backend does its own syllabus fetch + up to 2 Gemini attempts at
    // 35s each (see ml/question_generator.py's _call_gemini) before giving
    // up — this needs to comfortably outlast that worst case, or the
    // frontend gives up and falls back to the local bank before the backend
    // ever had a real chance to succeed (exactly what was happening at 30s).
    signal: AbortSignal.timeout(80000),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail || `questions HTTP ${res.status}`)
  }
  const data = await res.json()
  return data // { questions, groundedIn, syllabusSourceUrl, syllabusDynamic, freshlyGenerated }
}

export async function fetchChapterExplanation(board, classLevel, subjectId, chapter) {
  const subject = SUBJECT_LABELS[subjectId] || subjectId
  const url = `${ML_API_URL}/api/v1/chapter-explanation/${encodeURIComponent(board)}/${encodeURIComponent(classLevel)}/${encodeURIComponent(subject)}/${encodeURIComponent(chapter)}`
  const res = await fetch(url, {
    // Cache miss triggers up to 2 Gemini attempts at 35s each on the backend
    // (see ml/chapter_explainer.py) — same reasoning as fetchDynamicQuestions
    // above for why this needs a long timeout. Cache hits return in well
    // under a second regardless.
    signal: AbortSignal.timeout(80000),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail || `chapter-explanation HTTP ${res.status}`)
  }
  return res.json() // { overview, sections, keyTerms, examples, summary, cached, syllabusSourceUrl, syllabusDynamic }
}
