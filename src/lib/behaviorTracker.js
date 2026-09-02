/**
 * STRIDON Behavioral Tracker
 * ─────────────────────────────────────────────────────────────────────────────
 * React hook that wraps test-taking to capture rich behavioral signals:
 *   • time_spent           – total seconds on a question
 *   • time_to_first_answer – seconds before ANY option is selected
 *   • review_time          – seconds spent after LAST change before Next
 *   • n_changes            – total answer changes
 *   • changed_back         – returned to a previously rejected option
 *   • answer_sequence      – full history of chosen options [A, C, B, C]
 *
 * Usage in Tests.jsx:
 *   const tracker = useBehaviorTracker()
 *
 *   // When question loads:
 *   tracker.onQuestionStart(questionId)
 *
 *   // When student selects an option:
 *   tracker.onOptionSelected(questionId, optionLetter)
 *
 *   // When student clicks Next:
 *   const signals = tracker.onQuestionSubmit(questionId, isCorrect, difficulty)
 *
 *   // After test ends:
 *   const analysis = await tracker.analyzeSession(subject)
 */

import { useRef, useCallback } from 'react'

const ML_API_URL = import.meta.env.VITE_ML_API_URL || 'http://localhost:8000'

// ─── Difficulty mapping ────────────────────────────────────────────────────────
const DIFFICULTY_MAP = { easy: 0, medium: 1, hard: 2 }

// ─── The hook ─────────────────────────────────────────────────────────────────
export function useBehaviorTracker() {
  // Refs (not state — no re-renders needed)
  const questionStart    = useRef({})   // questionId → timestamp when question loaded
  const firstAnswerTime  = useRef({})   // questionId → timestamp of first selection
  const lastChangeTime   = useRef({})   // questionId → timestamp of most recent change
  const answerHistories  = useRef({})   // questionId → [{ option, timestamp }]
  const completedSignals = useRef([])   // finalized QuestionBehavior objects

  /**
   * Call when a new question is shown to the student.
   */
  const onQuestionStart = useCallback((questionId) => {
    const now = Date.now()
    questionStart.current[questionId]   = now
    firstAnswerTime.current[questionId] = null
    lastChangeTime.current[questionId]  = null
    answerHistories.current[questionId] = []
  }, [])

  /**
   * Call every time the student clicks an option.
   * @param {string} questionId
   * @param {string} option – e.g. "A", "B", "C", "D"
   */
  const onOptionSelected = useCallback((questionId, option) => {
    const now = Date.now()

    // First selection on this question
    if (!firstAnswerTime.current[questionId]) {
      firstAnswerTime.current[questionId] = now
    }

    lastChangeTime.current[questionId] = now

    const history = answerHistories.current[questionId] || []
    history.push({ option, timestamp: now })
    answerHistories.current[questionId] = history
  }, [])

  /**
   * Call when student clicks Next / Submit on a question.
   * Returns the behavioral signals for that question.
   *
   * @param {string}  questionId
   * @param {boolean} isCorrect   – whether the final answer was correct
   * @param {string}  difficulty  – "easy" | "medium" | "hard"
   * @param {number}  position    – 1-indexed position in the test
   * @returns {object} QuestionBehavior signals
   */
  const onQuestionSubmit = useCallback((questionId, isCorrect, difficulty, position) => {
    const submitTime = Date.now()
    const startTs    = questionStart.current[questionId]    || submitTime
    const firstTs    = firstAnswerTime.current[questionId]  || submitTime
    const lastChgTs  = lastChangeTime.current[questionId]   || submitTime
    const history    = answerHistories.current[questionId]  || []

    const timeSpent          = Math.max(1, (submitTime - startTs)    / 1000)
    const timeToFirstAnswer  = Math.max(0, (firstTs    - startTs)    / 1000)
    const reviewTime         = Math.max(0, (submitTime - lastChgTs)  / 1000)
    const nChanges           = Math.max(0, history.length - 1)

    // Changed back: did they return to an option they previously rejected?
    const changedBack = (() => {
      if (history.length < 3) return 0
      const seen = new Set()
      for (let i = 0; i < history.length - 1; i++) {
        if (seen.has(history[i].option)) return 1   // revisited option
        seen.add(history[i].option)
      }
      return 0
    })()

    const signals = {
      time_spent:            parseFloat(timeSpent.toFixed(2)),
      time_to_first_answer:  parseFloat(timeToFirstAnswer.toFixed(2)),
      review_time:           parseFloat(reviewTime.toFixed(2)),
      n_changes:             nChanges,
      changed_back:          changedBack,
      is_correct:            isCorrect ? 1 : 0,
      difficulty:            DIFFICULTY_MAP[difficulty] ?? 1,
      question_position:     position,
      // Extra context (not sent to ML but useful for Firebase)
      answer_sequence:       history.map(h => h.option),
    }

    completedSignals.current.push(signals)
    return signals
  }, [])

  /**
   * After the test ends — sends all behavioral data to the ML backend.
   * Returns the full behavioral analysis (or null if backend is offline).
   *
   * @param {string} subject – e.g. "mathematics"
   * @param {string} studentId – Firebase UID
   * @returns {Promise<object|null>}
   */
  const analyzeSession = useCallback(async (subject, studentId) => {
    const questions = completedSignals.current
    if (!questions.length) return null

    // Strip non-API fields before sending
    const apiPayload = {
      subject,
      student_id: studentId || '',
      questions:  questions.map(({ answer_sequence, ...rest }) => rest),
    }

    try {
      const res = await fetch(`${ML_API_URL}/api/v1/analyze-behavior`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(apiPayload),
        signal:  AbortSignal.timeout(8000),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const analysis = await res.json()
      console.log('[BehaviorTracker] Analysis received:', analysis)
      return analysis
    } catch (err) {
      console.warn('[BehaviorTracker] Backend unavailable — no behavioral analysis:', err.message)
      return null
    }
  }, [])

  /**
   * Reset tracker between tests.
   */
  const reset = useCallback(() => {
    questionStart.current    = {}
    firstAnswerTime.current  = {}
    lastChangeTime.current   = {}
    answerHistories.current  = {}
    completedSignals.current = []
  }, [])

  /**
   * Get raw signals collected so far (useful for debugging).
   */
  const getSignals = useCallback(() => [...completedSignals.current], [])

  return {
    onQuestionStart,
    onOptionSelected,
    onQuestionSubmit,
    analyzeSession,
    reset,
    getSignals,
  }
}

// ─── Standalone helper: analyze without a hook (for one-shot calls) ────────────
export async function analyzeBehaviorSession(questions, subject, studentId) {
  const payload = {
    subject,
    student_id: studentId || '',
    questions:  questions.map(({ answer_sequence, ...rest }) => rest),
  }
  try {
    const res = await fetch(`${ML_API_URL}/api/v1/analyze-behavior`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
      signal:  AbortSignal.timeout(8000),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  } catch {
    return null
  }
}
