// src/lib/streamResult.js
// Single source of truth for "which stream did STRIDON actually recommend".
//
// WHY: the app has two predictors — the Python backend (Random Forest + SHAP,
// 3 classes: Science/Commerce/Arts) and the local rule-based fallback in
// mlPredictor.js (4 classes, adds Humanities). Whichever one answered at
// questionnaire time is the one whose verdict the whole app must quote.
// Before this file existed, StreamExplanation read the backend result for its
// headline while PressureCheck independently re-ran the LOCAL predictor for
// its "your questionnaire result" column — so a student could see "Science
// (57%)" at the top of the page and "Humanities (38%)" three cards below it,
// on the same screen, describing the same thing. Everything now reads the
// resolved result from here.

import { predictStream } from './mlPredictor'
import { getStreamRecommendation, checkBackendHealth } from './stridon'
import { computeMLFeatures } from '../data/questionnaire'

// Backend label -> the internal stream key STREAM_META is keyed by.
// The backend's "Arts" class is Arts/Humanities combined (see
// stridon-backend/ml/reasoning_engine.py) — it has no separate Humanities
// class, which is exactly why a backend "Arts" and a local "humanities"
// are not comparable and must never be shown side by side.
const BACKEND_TO_KEY = { science: 'stem', commerce: 'commerce', arts: 'arts' }

export function backendStreamKey(label) {
  return BACKEND_TO_KEY[String(label || '').toLowerCase()] || null
}

/** Backend /predict payload -> the shape the UI components expect. */
export function normalizeBackendResult(parsed) {
  const recommended = backendStreamKey(parsed?.recommended_stream)
  if (!recommended) return null
  return {
    recommended,
    confidence: Math.round((parsed.confidence || 0.75) * 100),
    probabilities: {
      stem:       Math.round((parsed.all_probabilities?.Science  || 0) * 100),
      commerce:   Math.round((parsed.all_probabilities?.Commerce || 0) * 100),
      arts:       Math.round((parsed.all_probabilities?.Arts     || 0) * 100),
      humanities: 0,   // backend has no Humanities class
    },
    reasoning: parsed.reasoning,
    feature_importance: parsed.feature_importance,
    recommended_stream: parsed.recommended_stream,
    model_votes: parsed.model_votes || null,
    modelInfo: 'Python ML Backend (Random Forest + SHAP)',
    fromBackend: true,
  }
}

/** The stored backend result from the last questionnaire submit, or null. */
export function readStoredBackendResult() {
  try {
    const stored = localStorage.getItem('stridonResult')
    return stored ? normalizeBackendResult(JSON.parse(stored)) : null
  } catch {
    return null
  }
}

// The three interest questions (Q17–19); their answer values are the raw
// interest tags interestTally() counts. See data/questionnaire.js.
const INTEREST_QUESTION_IDS = [17, 18, 19]

/**
 * Re-runs the SAME engine that produced `baseline`, with the student's
 * interest answers replaced by `interestKey` — the counterfactual behind the
 * Pressure Check. Running the backend's verdict against the local predictor's
 * verdict (the old behaviour) compared two different models on two different
 * class sets and reported the difference as if it were the student's own
 * pressure gap, which it wasn't.
 *
 * Returns { result, engine } where engine is 'backend' | 'local'.
 */
export async function predictWithInterestOverride(userProfile, testResults, interestKey, baseline) {
  const answers = userProfile?.questionnaireAnswers

  if (baseline?.fromBackend && answers) {
    const overridden = { ...answers }
    INTEREST_QUESTION_IDS.forEach(id => { overridden[id] = interestKey })
    try {
      if (await checkBackendHealth()) {
        const raw = await getStreamRecommendation({
          ...computeMLFeatures(overridden),
          student_name: userProfile?.name || '',
          student_id:   userProfile?.uid || '',
        })
        const result = normalizeBackendResult(raw)
        if (result) return { result, engine: 'backend' }
      }
    } catch (err) {
      console.warn('[PressureCheck] backend counterfactual failed:', err.message)
    }
    // Backend answered the baseline but can't answer the counterfactual
    // (offline now, or we never stored the raw answers). Comparing its
    // verdict to the local predictor's would be the exact bug this module
    // exists to prevent, so report that we can't run the check instead.
    return { result: null, engine: 'unavailable' }
  }

  return {
    result: predictStream({ ...userProfile, interestArea: interestKey }, testResults),
    engine: 'local',
  }
}
