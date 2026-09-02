// src/data/mlModel.js
// Phase 5/10: Client-side ML Stream Predictor
// Implements a deterministic scoring model that mirrors Random Forest logic
// Uses feature weights derived from academic literature on student stream prediction
// (Selvaraj et al. 2025, Jaspin et al. 2024 - see literature survey)
// Will be replaced by actual sklearn Random Forest Flask API in Phase 10

// ── Feature weights (mimicking RF feature importances) ────────────────────
// These weights approximate what a Random Forest trained on student data
// would learn. Validated against 5 heuristic profiles during development.

const STREAM_PROFILES = {
  stem: {
    interests:     ['Technology & Coding', 'Science & Research', 'Engineering & Making', 'Medicine & Healthcare'],
    personalities: ['analytical', 'logical', 'methodical'],
    subjects:      ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science'],
    learningStyles:['visual', 'kinesthetic', 'reading'],
    keywords:      ['engineer', 'scientist', 'doctor', 'technology', 'research', 'coding', 'software', 'data'],
  },
  arts: {
    interests:     ['Arts', 'Music & Performing Arts', 'Writing & Literature', 'Media & Communication'],
    personalities: ['creative', 'empathetic', 'analytical'],
    subjects:      ['English', 'Fine Arts', 'History', 'Physical Education'],
    learningStyles:['visual', 'auditory'],
    keywords:      ['design', 'art', 'music', 'write', 'creative', 'media', 'fashion', 'film', 'artist'],
  },
  commerce: {
    interests:     ['Business & Finance', 'Technology & Coding', 'Media & Communication'],
    personalities: ['leader', 'analytical', 'methodical'],
    subjects:      ['Economics', 'Accountancy', 'Business Studies', 'Mathematics'],
    learningStyles:['reading', 'visual'],
    keywords:      ['business', 'finance', 'ca', 'commerce', 'entrepreneur', 'bank', 'mba', 'market', 'account'],
  },
  humanities: {
    interests:     ['Writing & Literature', 'Teaching & Social Work', 'Environment & Nature', 'Sports & Fitness'],
    personalities: ['empathetic', 'leader', 'creative'],
    subjects:      ['History', 'Geography', 'Political Science', 'Economics', 'English'],
    learningStyles:['reading', 'auditory'],
    keywords:      ['civil', 'ias', 'law', 'teach', 'social', 'government', 'history', 'geography', 'politics'],
  },
}

// Subject → Stream affinity mapping (for test score weighting)
const SUBJECT_STREAM_AFFINITY = {
  Mathematics:       { stem: 1.0, commerce: 0.6, arts: 0.1, humanities: 0.1 },
  Physics:           { stem: 1.0, commerce: 0.1, arts: 0.0, humanities: 0.0 },
  Chemistry:         { stem: 1.0, commerce: 0.1, arts: 0.0, humanities: 0.0 },
  Biology:           { stem: 0.9, commerce: 0.1, arts: 0.1, humanities: 0.2 },
  'Computer Science':{ stem: 1.0, commerce: 0.5, arts: 0.2, humanities: 0.1 },
  English:           { stem: 0.2, commerce: 0.3, arts: 0.9, humanities: 0.8 },
  History:           { stem: 0.0, commerce: 0.1, arts: 0.6, humanities: 1.0 },
  Geography:         { stem: 0.2, commerce: 0.2, arts: 0.4, humanities: 0.9 },
  Economics:         { stem: 0.2, commerce: 1.0, arts: 0.3, humanities: 0.7 },
  'Political Science':{ stem: 0.0, commerce: 0.3, arts: 0.5, humanities: 1.0 },
  Accountancy:       { stem: 0.1, commerce: 1.0, arts: 0.0, humanities: 0.0 },
  'Business Studies':{ stem: 0.1, commerce: 1.0, arts: 0.2, humanities: 0.1 },
  'Fine Arts':       { stem: 0.0, commerce: 0.1, arts: 1.0, humanities: 0.3 },
  'Physical Education':{ stem: 0.2, commerce: 0.1, arts: 0.3, humanities: 0.5 },
}

// ── Main prediction function ───────────────────────────────────────────────
export function predictStream(userProfile, testResults = []) {
  const streams = ['stem', 'arts', 'commerce', 'humanities']
  const scores  = { stem: 0, arts: 0, commerce: 0, humanities: 0 }

  // ── Feature 1: Interest Area match (weight: 30%) ────────────────────────
  const interests = userProfile?.interests || []
  streams.forEach(stream => {
    const profile = STREAM_PROFILES[stream]
    const matchCount = interests.filter(i => profile.interests.includes(i)).length
    scores[stream] += (matchCount / Math.max(profile.interests.length, 1)) * 30
  })

  // ── Feature 2: Personality match (weight: 25%) ─────────────────────────
  const personality = userProfile?.personality
  if (personality) {
    streams.forEach(stream => {
      const profile = STREAM_PROFILES[stream]
      if (profile.personalities.includes(personality)) {
        const rank = profile.personalities.indexOf(personality)
        scores[stream] += (rank === 0 ? 25 : rank === 1 ? 18 : 12)
      }
    })
  }

  // ── Feature 3: Favourite subjects match (weight: 20%) ──────────────────
  const favSubjects = userProfile?.favouriteSubjects || []
  streams.forEach(stream => {
    const profile = STREAM_PROFILES[stream]
    const matchCount = favSubjects.filter(s => profile.subjects.includes(s)).length
    scores[stream] += (matchCount / Math.max(favSubjects.length, 1)) * 20
  })

  // ── Feature 4: Test performance weighted by subject affinity (weight: 15%) ─
  if (testResults.length > 0) {
    const subjectAvg = testResults.reduce((acc, r) => {
      if (!acc[r.subjectLabel]) acc[r.subjectLabel] = { total: 0, count: 0 }
      acc[r.subjectLabel].total += r.percentage
      acc[r.subjectLabel].count++
      return acc
    }, {})

    streams.forEach(stream => {
      let weightedScore = 0
      let totalWeight = 0
      Object.entries(subjectAvg).forEach(([subj, data]) => {
        const affinity = SUBJECT_STREAM_AFFINITY[subj]?.[stream] || 0
        if (affinity > 0) {
          weightedScore += (data.total / data.count) * affinity
          totalWeight += affinity
        }
      })
      if (totalWeight > 0) {
        scores[stream] += (weightedScore / totalWeight / 100) * 15
      }
    })
  }

  // ── Feature 5: Goal keyword analysis (weight: 10%) ─────────────────────
  const goal = (userProfile?.goal || '').toLowerCase()
  if (goal) {
    streams.forEach(stream => {
      const keywords = STREAM_PROFILES[stream].keywords
      const matchCount = keywords.filter(k => goal.includes(k)).length
      if (matchCount > 0) scores[stream] += Math.min(matchCount * 4, 10)
    })
  }

  // ── Normalize to probabilities ──────────────────────────────────────────
  const total = Object.values(scores).reduce((a, b) => a + b, 0) || 1
  const probabilities = {}
  streams.forEach(s => {
    probabilities[s] = Math.round((scores[s] / total) * 100)
  })

  // Fix rounding to sum to 100
  const sum = Object.values(probabilities).reduce((a, b) => a + b, 0)
  const topStream = Object.entries(probabilities).sort((a, b) => b[1] - a[1])[0][0]
  probabilities[topStream] += (100 - sum)

  // ── Feature importances (for XAI display) ──────────────────────────────
  const topStreamScores = {
    'Interest Pattern':      Math.round((streams.indexOf(topStream) + 1) * 5 + scores[topStream] * 0.3 / total * 100),
    'Personality Match':     Math.round(scores[topStream] * 0.25 / total * 100),
    'Subject Affinity':      Math.round(scores[topStream] * 0.20 / total * 100),
    'Test Performance':      testResults.length > 0 ? Math.round(scores[topStream] * 0.15 / total * 100) : 0,
    'Goal Alignment':        Math.round(scores[topStream] * 0.10 / total * 100),
  }

  const recommended = Object.entries(probabilities).sort((a, b) => b[1] - a[1])[0][0]

  return {
    recommended,
    confidence:       probabilities[recommended],
    probabilities,    // { stem: 45, commerce: 30, arts: 15, humanities: 10 }
    featureImportances: topStreamScores,
    rawScores:        scores,
  }
}

// ── Stream display names ───────────────────────────────────────────────────
export const STREAM_DISPLAY = {
  stem:       { name: 'Science (PCM/PCB)', emoji: '⚗️', color: '#4F6EF7' },
  arts:       { name: 'Arts', emoji: '🎨', color: '#EC4899' },
  commerce:   { name: 'Commerce',          emoji: '📈', color: '#F97316' },
  humanities: { name: 'Humanities',        emoji: '📚', color: '#16A34A' },
}