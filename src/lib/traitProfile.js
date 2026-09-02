// src/lib/traitProfile.js
// Real, continuous "Your profile" trace for the Trait Radar in
// CareerOrientationModal.jsx — replaces a one-hot encoding of the single
// collapsed `userProfile.personality` archetype (which only ever lit up one
// axis and never moved after signup) with a genuine 6-axis vector derived
// from the actual Big Five (OCEAN) quiz scores, nudged by live Subject Test
// history so it keeps shifting as the student takes more tests.

const AXES = ['analytical', 'creative', 'methodical', 'logical', 'leader', 'empathetic']

// Same style of heuristic blend as computePersonality's OCEAN→archetype
// bridge in src/data/questionnaire.js — a deliberate, documented heuristic,
// not a validated psychometric equivalence. Unlike computePersonality, this
// keeps every axis's continuous value instead of collapsing to the argmax
// label, so the radar draws a real hexagon instead of a single spike.
function baseFromOcean(ocean) {
  const devO = ocean.openness - 50
  const devC = ocean.conscientiousness - 50
  const devE = ocean.extraversion - 50
  const devA = ocean.agreeableness - 50
  const stability = 50 - ocean.neuroticism

  return {
    creative:    devO,
    methodical:  devC,
    leader:      devE,
    empathetic:  devA,
    logical:     stability * 0.7 + devO * 0.3,
    analytical:  devC * 0.6 + stability * 0.4,
  }
}

// -50..+50 (centered on the OCEAN midpoint) → 0..1 for the radar's SVG scale.
function toUnit(dev) {
  return Math.min(1, Math.max(0, (dev + 50) / 100))
}

const STEM_FAMILY = new Set(['mathematics', 'science', 'computer', 'physics', 'chemistry', 'biology'])

// Small, capped nudge from real Subject Test history — only ever shifts the
// OCEAN-derived base, never replaces it, so a brand-new student with zero
// attempts sees exactly their quiz-derived shape. Documented heuristic, same
// caveat as baseFromOcean above: real signal, not a validated formula.
function performanceNudge(results) {
  if (!results?.length) return { analytical: 0, logical: 0, methodical: 0 }

  const stem = results.filter(r => STEM_FAMILY.has(r.subjectId))
  const avg = (arr, key) => arr.length ? arr.reduce((a, r) => a + (r[key] || 0), 0) / arr.length : null

  const stemAvg = avg(stem, 'percentage')       // 0-100 or null
  const engagementAvg = avg(results, 'engagementScore') // 0-100 or null

  const CAP = 0.15
  const scaled = (avgPct) => avgPct === null ? 0 : CAP * ((avgPct - 50) / 50)

  const stemNudge = scaled(stemAvg)
  return {
    analytical: stemNudge,
    logical:    stemNudge,
    methodical: scaled(engagementAvg),
  }
}

export function computeUserTraitValues(userProfile, testResults) {
  const ocean = userProfile?.oceanProfile
  const results = testResults?.results

  // Legacy accounts that signed up before oceanProfile was captured — fall
  // back to the old one-hot behavior rather than crashing or showing zeros.
  if (!ocean) {
    return AXES.map(axis => axis === userProfile?.personality ? 1 : 0.22)
  }

  const base = baseFromOcean(ocean)
  const nudge = performanceNudge(results)

  return AXES.map(axis => toUnit(base[axis] + (nudge[axis] || 0) * 100))
}
