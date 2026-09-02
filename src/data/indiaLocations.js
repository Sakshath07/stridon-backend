// src/data/indiaLocations.js
// State → District → School data for ProfileSetup's academic-background step.
//
// The school list is the UDISE+ national registry (Ministry of Education's
// own school census), reduced by scripts/build_schools.py to the 291,519
// operational schools that actually run a class 9–12 section — the only ones
// a STRIDON user could be studying in. That is every such school in India,
// in all 748 districts, not a curated sample.
//
// It cannot ship in the bundle at 12 MB, so it is split one file per district
// under public/schools/ and fetched only for the district a student picks
// (~20 KB typical, 64 KB for the largest). STATES and DISTRICTS_BY_STATE are
// small enough to bundle and come from the generated indiaDistricts.js.
//
// UDISE records management (government/private/aided), not examination board,
// so the board is still resolved from CHAIN_BOARD_RULES below — pan-India
// chains whose central affiliation fixes the board regardless of location.
// Anything else falls through to a manual pick. Every dropdown keeps its
// free-text path, and a detected board is always shown as a suggestion the
// student can override — never a silent, unquestionable auto-fill.

export { STATES, DISTRICTS_BY_STATE } from './indiaDistricts'

// ── Board detection by school chain ──────────────────────────────────────
export const CHAIN_BOARD_RULES = [
  { pattern: /kendriya vidyalaya|\bk\.?\s?v\.?\s?no/i, board: 'CBSE', chain: 'Kendriya Vidyalaya (central government school)' },
  { pattern: /jawahar navodaya vidyalaya|\bjnv\b/i,    board: 'CBSE', chain: 'Jawahar Navodaya Vidyalaya' },
  { pattern: /delhi public school|\bdps\b/i,           board: 'CBSE', chain: 'Delhi Public School Society' },
  { pattern: /army public school|\baps\b/i,             board: 'CBSE', chain: 'Army Public School' },
  { pattern: /sainik school/i,                          board: 'CBSE', chain: 'Sainik School' },
  { pattern: /\bdav\b.*(public )?school|d\.?a\.?v\.?\s/i, board: 'CBSE', chain: 'DAV Public School' },
  { pattern: /kendriya sainik|air force school/i,       board: 'CBSE', chain: 'Air Force / Defence school' },
  { pattern: /ryan international/i,                     board: 'CBSE', chain: 'Ryan International School' },
  { pattern: /podar/i,                                  board: 'CBSE', chain: 'Podar Group' },
  { pattern: /st\.?\s?xavier'?s.*(icse|isc)/i,           board: 'ICSE', chain: "St. Xavier's (ICSE-affiliated branch)" },
  { pattern: /la martiniere/i,                          board: 'ICSE', chain: 'La Martiniere' },
]

// Returns null (no guess) rather than a wrong answer when unsure — the caller
// should always let the student confirm or override.
export function detectBoard(schoolName) {
  const name = (schoolName || '').trim()
  if (!name) return null
  for (const rule of CHAIN_BOARD_RULES) {
    if (rule.pattern.test(name)) return { board: rule.board, source: rule.chain }
  }
  return null
}

// ── Lazy per-district school lists ───────────────────────────────────────
const BASE = `${import.meta.env.BASE_URL || '/'}schools/`.replace(/\/{2,}/g, '/')

const districtCache = new Map()   // "State|District" → school[]
const inflight = new Map()        // "State|District" → Promise
let indexPromise = null           // "State|District" → [slug, count]

function loadIndex() {
  if (!indexPromise) {
    indexPromise = fetch(`${BASE}index.json`)
      .then(r => (r.ok ? r.json() : {}))
      .catch(() => ({}))
  }
  return indexPromise
}

/** How many schools we have on file for a district (0 if we have none). */
export async function schoolCountFor(state, district) {
  const entry = (await loadIndex())[`${state}|${district}`]
  return entry ? entry[1] : 0
}

/**
 * Every school on record in one district, as
 * `[{ name, village, label }]` sorted by name. `village` is present only
 * where it is needed to tell two same-named schools apart (there are
 * thousands of "Govt High School"); `label` is what the dropdown shows.
 *
 * Resolves to [] for an unknown district or a failed fetch — the school
 * field stays free-text either way, so a student is never blocked.
 */
export async function loadSchoolsForDistrict(state, district) {
  const key = `${state}|${district}`
  if (districtCache.has(key)) return districtCache.get(key)
  if (inflight.has(key)) return inflight.get(key)

  const task = (async () => {
    const entry = (await loadIndex())[key]
    if (!entry) return []
    const res = await fetch(`${BASE}${entry[0]}.json`)
    if (!res.ok) throw new Error(`schools ${res.status}`)
    const rows = await res.json()
    return rows.map(([name, village]) => ({
      name,
      village: village || '',
      label: village ? `${name} — ${village}` : name,
    }))
  })()
    .catch(() => [])
    .then(list => {
      districtCache.set(key, list)
      inflight.delete(key)
      return list
    })

  inflight.set(key, task)
  return task
}
