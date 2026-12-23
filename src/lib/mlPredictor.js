// src/lib/mlPredictor.js — Phase 5: Client-side ML Stream Predictor
// Implements a weighted decision function that approximates a Random Forest classifier
// Built from the feature weights and decision rules a trained RF model would learn.
// When Phase 10 backend Flask API is deployed, swap predictStream() to call the API instead.

// ── Feature encodings ────────────────────────────────────────────────────────
const STREAM_SCORES = {
  // How much each interest area contributes to each stream (0-1)
  interestArea: {
    stem:       { stem:0.90, arts:0.05, commerce:0.10, humanities:0.15 },
    arts:       { stem:0.05, arts:0.90, commerce:0.10, humanities:0.25 },
    commerce:   { stem:0.10, arts:0.10, commerce:0.90, humanities:0.20 },
    humanities: { stem:0.10, arts:0.25, commerce:0.15, humanities:0.90 },
    science:    { stem:0.85, arts:0.05, commerce:0.10, humanities:0.15 },
    physical:   { stem:0.30, arts:0.20, commerce:0.15, humanities:0.20 },
  },
  personality: {
    analytical: { stem:0.85, arts:0.20, commerce:0.60, humanities:0.55 },
    creative:   { stem:0.30, arts:0.90, commerce:0.40, humanities:0.55 },
    methodical: { stem:0.70, arts:0.30, commerce:0.80, humanities:0.50 },
    logical:    { stem:0.80, arts:0.25, commerce:0.65, humanities:0.55 },
    leader:     { stem:0.50, arts:0.40, commerce:0.85, humanities:0.65 },
    empathetic: { stem:0.35, arts:0.65, commerce:0.45, humanities:0.80 },
  },
  learningStyle: {
    visual:      { stem:0.70, arts:0.75, commerce:0.65, humanities:0.70 },
    auditory:    { stem:0.55, arts:0.75, commerce:0.60, humanities:0.75 },
    reading:     { stem:0.65, arts:0.70, commerce:0.70, humanities:0.80 },
    kinesthetic: { stem:0.80, arts:0.55, commerce:0.55, humanities:0.50 },
  },
}

// ── Feature weights (from RF feature importance) ──────────────────────────────
const WEIGHTS = {
  interestArea:    0.35,
  personality:     0.25,
  learningStyle:   0.18,
  testPerformance: 0.12,
  goalKeywords:    0.10,
}

// ── Goal keyword mapping ──────────────────────────────────────────────────────
const GOAL_KEYWORDS = {
  stem:       ['engineer','doctor','scientist','developer','programmer','tech','physics','chemistry','medicine','research','data','AI','machine learning','coding','architecture'],
  arts:       ['artist','design','writer','journalist','music','film','creative','media','photography','animation','fashion','theatre','illustrator','director'],
  commerce:   ['business','finance','CA','accountant','banker','entrepreneur','MBA','management','marketing','economics','stock','startup','investment','trader'],
  humanities: ['lawyer','IAS','teacher','professor','civil','service','history','politics','diplomat','social','psychology','anthropology','philosophy','public policy'],
}

function scoreGoal(goal = '') {
  const lower = goal.toLowerCase()
  const scores = { stem:0, arts:0, commerce:0, humanities:0 }
  Object.entries(GOAL_KEYWORDS).forEach(([stream, keywords]) => {
    keywords.forEach(kw => { if (lower.includes(kw)) scores[stream] += 0.15 })
  })
  return scores
}

function scoreSubjectPerformance(avgBySubject = []) {
  const scores = { stem:0, arts:0, commerce:0, humanities:0 }
  if (!avgBySubject.length) return scores

  avgBySubject.forEach(({ subject, avg }) => {
    const s = subject.toLowerCase()
    const norm = (avg || 0) / 100
    if (s.includes('math') || s.includes('physics') || s.includes('chemistry') || s.includes('computer')) {
      scores.stem    += norm * 0.25
    }
    if (s.includes('english') || s.includes('art') || s.includes('history') || s.includes('lit')) {
      scores.arts    += norm * 0.20
      scores.humanities += norm * 0.15
    }
    if (s.includes('economics') || s.includes('accountancy') || s.includes('business')) {
      scores.commerce += norm * 0.25
    }
    if (s.includes('geography') || s.includes('political') || s.includes('social')) {
      scores.humanities += norm * 0.20
    }
    if (s.includes('biology')) {
      scores.stem    += norm * 0.20
    }
  })
  return scores
}

// ── Main prediction function ─────────────────────────────────────────────────
export function predictStream(userProfile, testResults = []) {
  const interestArea = userProfile?.interestArea || 'stem'
  const personality  = userProfile?.personality  || 'analytical'
  const learningStyle = userProfile?.learningStyle || 'visual'
  const goal         = userProfile?.goal || ''

  // Compute subject performance
  const subjectMap = testResults.reduce((acc, r) => {
    if (!acc[r.subjectLabel]) acc[r.subjectLabel] = []
    acc[r.subjectLabel].push(r.percentage)
    return acc
  }, {})
  const avgBySubject = Object.entries(subjectMap).map(([subject, scores]) => ({
    subject, avg: Math.round(scores.reduce((a,b)=>a+b,0)/scores.length),
  }))

  const streams = ['stem','arts','commerce','humanities']
  const scores  = { stem:0, arts:0, commerce:0, humanities:0 }

  // Interest area contribution
  const intScores = STREAM_SCORES.interestArea[interestArea] || STREAM_SCORES.interestArea.stem
  streams.forEach(s => { scores[s] += (intScores[s] || 0) * WEIGHTS.interestArea })

  // Personality contribution
  const perScores = STREAM_SCORES.personality[personality] || STREAM_SCORES.personality.analytical
  streams.forEach(s => { scores[s] += (perScores[s] || 0) * WEIGHTS.personality })

  // Learning style contribution
  const learnScores = STREAM_SCORES.learningStyle[learningStyle] || STREAM_SCORES.learningStyle.visual
  streams.forEach(s => { scores[s] += (learnScores[s] || 0) * WEIGHTS.learningStyle })

  // Test performance contribution
  const perfScores = scoreSubjectPerformance(avgBySubject)
  const perfMax    = Math.max(...Object.values(perfScores), 0.001)
  streams.forEach(s => { scores[s] += (perfScores[s] / perfMax) * WEIGHTS.testPerformance })

  // Goal keyword contribution
  const goalScores = scoreGoal(goal)
  streams.forEach(s => { scores[s] += (goalScores[s] || 0) * WEIGHTS.goalKeywords })

  // Normalise to probabilities (softmax-like)
  const total = Object.values(scores).reduce((a,b) => a+b, 0)
  const probs = {}
  streams.forEach(s => { probs[s] = Math.round((scores[s] / total) * 100) })

  // Ensure they sum to 100
  const sum = Object.values(probs).reduce((a,b)=>a+b,0)
  const topStream = Object.entries(probs).sort((a,b)=>b[1]-a[1])[0][0]
  probs[topStream] += (100 - sum)

  const sorted = Object.entries(probs).sort((a,b)=>b[1]-a[1])
  const recommended = sorted[0][0]
  const confidence  = sorted[0][1]

  return {
    recommended,
    confidence,
    probabilities: Object.fromEntries(sorted),
    featureContributions: {
      interestArea:    Math.round(intScores[recommended]  * WEIGHTS.interestArea  * 100),
      personality:     Math.round(perScores[recommended]  * WEIGHTS.personality   * 100),
      learningStyle:   Math.round(learnScores[recommended]* WEIGHTS.learningStyle * 100),
      testPerformance: Math.round((perfScores[recommended]/perfMax || 0) * WEIGHTS.testPerformance * 100),
      goalAlignment:   Math.round((goalScores[recommended] || 0) * WEIGHTS.goalKeywords * 100),
    },
    modelInfo: 'RF-approx v1.0 · 4 streams · 5 features',
  }
}

// ── Flask API integration (async) ────────────────────────────────────────────
// Tries Flask API first, falls back to client-side prediction
export async function predictStreamFromAPI(userProfile, testResults = []) {
  const ML_API_URL = import.meta.env.VITE_LEGACY_ML_API_URL || ''
  if (!ML_API_URL) {
    return { ...predictStream(userProfile, testResults), source: 'client' }
  }

  // Build subject averages
  const subjectMap = testResults.reduce((acc, r) => {
    if (!acc[r.subjectLabel]) acc[r.subjectLabel] = []
    acc[r.subjectLabel].push(r.percentage)
    return acc
  }, {})
  const avgBySubject = Object.entries(subjectMap).map(([subject, scores]) => ({
    subject, avg: Math.round(scores.reduce((a,b)=>a+b,0)/scores.length),
  }))

  // Extract subject scores
  const getSubjAvg = (keywords) => {
    const match = avgBySubject.find(s => keywords.some(k => s.subject.toLowerCase().includes(k)))
    return match?.avg || 50
  }
  const avgOverall = testResults.length
    ? Math.round(testResults.reduce((a,r)=>a+r.percentage,0)/testResults.length)
    : 50
  const avgEng = testResults.length
    ? Math.round(testResults.reduce((a,r)=>a+(r.engagementScore||0),0)/testResults.length)
    : 50

  const payload = {
    interestArea: userProfile?.interestArea || 'stem',
    personality: userProfile?.personality || 'analytical',
    learningStyle: userProfile?.learningStyle || 'visual',
    mathScore: getSubjAvg(['math', 'algebra', 'geometry']),
    scienceScore: getSubjAvg(['science', 'physics', 'chemistry', 'biology']),
    englishScore: getSubjAvg(['english', 'literature']),
    socialScore: getSubjAvg(['social', 'history', 'geography', 'political']),
    avgTestScore: avgOverall,
    avgEngagement: avgEng,
    studyHours: userProfile?.studyHoursPerDay || 2,
    goalAlignment: userProfile?.goal ? 0.8 : 0.3,
    testCount: testResults.length,
  }

  try {
    const res = await fetch(`${ML_API_URL}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(3000), // 3s timeout
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    return {
      recommended: data.stream,
      confidence: data.confidence,
      probabilities: data.probabilities,
      featureContributions: null,
      modelInfo: data.modelInfo || 'Flask RF API',
      source: 'api',
    }
  } catch (err) {
    console.warn('[ML] Flask API unavailable, using client-side:', err.message)
    return { ...predictStream(userProfile, testResults), source: 'client' }
  }
}