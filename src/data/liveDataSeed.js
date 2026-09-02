// src/data/liveDataSeed.js
// Real, sourced "live" career data — exam dates, current trends, salary notes.
// This is the FALLBACK bundled with the app when Firestore has no cached copy
// or the cached copy is stale (see src/lib/liveData.js). It is also the seed
// pushed into Firestore on first run via seedLiveData().
//
// IMPORTANT: this file goes stale. Re-generate it periodically by asking
// Claude to "refresh live data" — that pulls current exam calendars, salary
// bands, and trend data via web search and regenerates this file plus the
// Firestore cache. Each entry below carries its own source + lastUpdated so
// staleness is visible in the UI rather than silently wrong.

export const LIVE_DATA_SEED = {
  Engineering: {
    lastUpdated: '2026-08-19',
    source: 'NTA / careers360.com, shiksha.com (JEE Main 2027 projections)',
    examDates: [
      {
        name: 'JEE Main 2027 — Session 1',
        date: 'Late January 2027',
        status: 'tentative',
        note: 'NTA has not released the official notification yet (expected Oct 2026). Based on the last 3 cycles.',
      },
      {
        name: 'JEE Main 2027 — Session 2',
        date: 'First week of April 2027',
        status: 'tentative',
        note: 'Pattern-based projection, not yet confirmed by NTA.',
      },
    ],
    trending: [
      'AI/ML and VLSI specializations seeing the fastest growth in campus placements',
      'Core branches (Mech/Civil) placement rates recovering after a few slow years',
    ],
  },

  Medicine: {
    lastUpdated: '2026-08-19',
    source: 'NTA exam calendar coverage (NEET UG 2027 projections)',
    examDates: [
      {
        name: 'NEET UG 2027',
        date: 'First or second week of May 2027',
        status: 'tentative',
        note: 'NTA expected to release the full 2027 calendar (JEE, NEET, CUET) by September 2026.',
      },
    ],
    trending: [
      'Rising demand for AI-assisted diagnostics skills alongside core MBBS training',
    ],
  },

  'Civil Services': {
    lastUpdated: '2026-08-19',
    source: 'UPSC official Annual Exam Calendar 2027 (released 20 May 2026)',
    examDates: [
      {
        name: 'UPSC CSE Prelims 2027',
        date: '23 May 2027',
        status: 'confirmed',
        note: 'Notification expected 13 Jan 2027; applications close 2 Feb 2027.',
      },
      {
        name: 'UPSC CSE Mains 2027',
        date: '20 August 2027 (5 days)',
        status: 'confirmed',
        note: 'Official UPSC calendar dates.',
      },
    ],
    trending: [
      'Vacancy counts have ranged 900–1100 across services in recent years',
    ],
  },

  CA: {
    lastUpdated: '2026-08-19',
    source: 'ICAI exam pattern (general cycle — verify at icai.org each cycle)',
    examDates: [
      {
        name: 'CA Intermediate / Final',
        date: 'ICAI runs exams in May/June and Nov/Dec cycles each year',
        status: 'tentative',
        note: 'Exact 2027 dates released by ICAI closer to each cycle — check icai.org.',
      },
    ],
    trending: [
      'Growing demand for CAs with data analytics / GST-tech fluency, not just core accounting',
    ],
  },

  'Data Science': {
    lastUpdated: '2026-08-19',
    source: 'Industry hiring trend coverage, 2026',
    examDates: [],
    trending: [
      'Strong continued demand for applied ML/GenAI roles; pure data-analyst hiring growth has slowed relative to ML-engineering roles',
      'Employers increasingly weight hands-on project/portfolio work over certificates alone',
    ],
  },

  Law: {
    lastUpdated: '2026-08-19',
    source: 'CLAT consortium exam pattern (general cycle — verify at consortiumofnlus.ac.in)',
    examDates: [
      {
        name: 'CLAT (UG/PG)',
        date: 'Typically conducted in December for the following academic year',
        status: 'tentative',
        note: 'Confirm exact date on the official CLAT consortium site each cycle.',
      },
    ],
    trending: [
      'Corporate/tech law and IP law seeing rising demand alongside traditional litigation tracks',
    ],
  },
}

export function getSeedLiveData(careerName) {
  return LIVE_DATA_SEED[careerName] || null
}
