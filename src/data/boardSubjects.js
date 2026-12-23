// src/data/boardSubjects.js
// Which subjects appear as cards — and which real subject name gets sent to
// the syllabus/question-generation API — depends on the student's actual
// board, AND on whether it's Tests or Learn asking. CBSE/State Board are
// officially examined as combined "Science"/"Social Science" papers at
// Class 9/10 (Physics/Chemistry/Biology/History/Geography/Political
// Science/Economics only become separate CBSE subjects from Class 11 — see
// ml/syllabus_scraper.py's _SPLIT_SUBJECTS_NO_LIVE_SCRAPE for how this bit a
// live-scrape attempt). STRIDON still teaches/tests those component subjects
// distinctly where it's pedagogically useful, but ONLY for Tests
// (getSubjectsForBoard) — Learn (getLearnSubjectsForBoard) shows the same
// combined "Science"/"Social Science" a CBSE/State Board student is actually
// examined in, so its official-textbook-PDF links (ml/ncert_textbook.py,
// CBSE-only) line up with a real NCERT book rather than a synthetic split.
// ICSE/Cambridge genuinely split those into separate subjects
// (Physics/Chemistry/Biology, History & Civics/Geography) as real, distinct
// board-examined papers, so both Tests and Learn show the same split there.
// CBSE/ICSE/State Board additionally examine a compulsory second-language
// subject — the student's own choice (see ProfileSetup.jsx), spliced in via
// withLanguage() below.
//
// `id` doubles as the key for local score tracking (testResults, seen-
// question history) so scores stay correctly separated per real subject
// even when several ids share a fallback question pool (see
// LOCAL_FALLBACK_ID below). `backendSubject` is the exact, properly-cased
// subject name sent to stridon-backend for board-grounded syllabus/
// question generation.

const MATH     = { id: 'mathematics', label: 'Mathematics',     icon: '📐', color: '#4F6EF7', bg: '#EEF2FF', desc: 'Algebra, Geometry, Arithmetic, Statistics', backendSubject: 'Mathematics' }
const ENGLISH  = { id: 'english',     label: 'English',          icon: '📝', color: '#7C3AED', bg: '#F5F3FF', desc: 'Grammar, Comprehension, Vocabulary',        backendSubject: 'English' }
const COMPUTER = { id: 'computer',    label: 'Computer Science', icon: '💻', color: '#0EA5E9', bg: '#F0F9FF', desc: 'Fundamentals, Logic, Basic Programming',    backendSubject: 'Computer Science' }
const PHYSICS   = { id: 'physics',   label: 'Physics',   icon: '⚛️', color: '#16A34A', bg: '#F0FDF4', desc: 'Forces, energy, electricity, light',       backendSubject: 'Physics' }
const CHEMISTRY = { id: 'chemistry', label: 'Chemistry', icon: '🧪', color: '#0D9488', bg: '#F0FDFA', desc: 'Elements, reactions, the periodic table',   backendSubject: 'Chemistry' }
const BIOLOGY   = { id: 'biology',   label: 'Biology',   icon: '🧬', color: '#65A30D', bg: '#F7FEE7', desc: 'Life processes, health, the human body',    backendSubject: 'Biology' }
const GEOGRAPHY = { id: 'geography', label: 'Geography', icon: '🌍', color: '#EA580C', bg: '#FFF7ED', desc: 'Physical & human geography, mapwork',        backendSubject: 'Geography' }
// CBSE/State Board split Social Science into these 4 distinct real subjects
// (matching the 4 separately NCERT-published books — see
// ml/ncert_textbook.py's BOOK_CODES) instead of ICSE's combined "History &
// Civics" — so they get their own ids/consts rather than reusing ICSE's.
const HISTORY           = { id: 'history',           label: 'History',           icon: '🏛️', color: '#F97316', bg: '#FFF7ED', desc: 'Modern world history, freedom struggle', backendSubject: 'History' }
const POLITICAL_SCIENCE = { id: 'political_science',  label: 'Political Science', icon: '⚖️', color: '#B45309', bg: '#FFFBEB', desc: 'Democracy, government, the Constitution', backendSubject: 'Political Science' }
const ECONOMICS         = { id: 'economics',          label: 'Economics',        icon: '📊', color: '#0369A1', bg: '#F0F9FF', desc: 'Markets, development, the Indian economy', backendSubject: 'Economics' }
// Combined form — what CBSE/State Board actually examine at Class 9/10, and
// what Learn shows for those boards (see file header). Physics/Chemistry/
// Biology/History/Geography/Political Science/Economics above are the same
// content split out, used by Tests only.
const SCIENCE_COMBINED        = { id: 'science',        label: 'Science',        icon: '⚗️', color: '#16A34A', bg: '#F0FDF4', desc: 'Physics, Chemistry, Biology basics',    backendSubject: 'Science' }
const SOCIAL_SCIENCE_COMBINED = { id: 'social_studies', label: 'Social Science', icon: '🌍', color: '#F97316', bg: '#FFF7ED', desc: 'History, Geography, Civics, Economics', backendSubject: 'Social Science' }

const DEFAULT_SUBJECTS = [
  MATH,
  { id: 'science',        label: 'Science',        icon: '⚗️', color: '#16A34A', bg: '#F0FDF4', desc: 'Physics, Chemistry, Biology basics',      backendSubject: 'Science' },
  ENGLISH,
  { id: 'social_studies', label: 'Social Science', icon: '🌍', color: '#F97316', bg: '#FFF7ED', desc: 'History, Geography, Civics, Economics',   backendSubject: 'Social Science' },
  COMPUTER,
]

// The student's own choice (see ProfileSetup.jsx's LANGUAGES picker) — CBSE,
// ICSE and most State Boards examine a compulsory language subject (Hindi,
// Sanskrit, or a regional language) alongside English; some State Boards
// (e.g. Karnataka: Kannada as first language + Hindi as third) examine two.
// `id` is 'language' for the first, 'language_2' for a second — distinct ids
// so scores/seen-question history (keyed by id) never collide between them.
// Built per-call rather than baked into BOARD_SUBJECTS below so the
// label/backendSubject always reflects what this student actually picked.
function buildLanguageSubject(languageSubject, index) {
  return {
    id: index === 0 ? 'language' : `language_${index + 1}`, label: languageSubject,
    icon: '🗣️', color: '#DB2777', bg: '#FDF2F8',
    desc: 'Grammar, comprehension, literature', backendSubject: languageSubject,
  }
}

// Splices 1-2 language cards in right after English — only for the ones the
// profile actually has (older profiles saved before this field existed, or
// its earlier single-string shape, keep working instead of crashing).
function withLanguage(subjects, languageSubjects) {
  const langs = (Array.isArray(languageSubjects) ? languageSubjects : languageSubjects ? [languageSubjects] : [])
    .filter(Boolean).slice(0, 2)
  if (langs.length === 0) return subjects
  const idx = subjects.findIndex(s => s.id === 'english')
  const withoutLang = subjects.filter(s => s.id !== 'language' && s.id !== 'language_2')
  const insertAt = idx === -1 ? withoutLang.length : idx + 1
  const cards = langs.map((l, i) => buildLanguageSubject(l, i))
  return [...withoutLang.slice(0, insertAt), ...cards, ...withoutLang.slice(insertAt)]
}

const BOARD_SUBJECTS = {
  'CBSE': [
    MATH, PHYSICS, CHEMISTRY, BIOLOGY, ENGLISH,
    HISTORY, GEOGRAPHY, POLITICAL_SCIENCE, ECONOMICS,
    COMPUTER,
  ],
  'ICSE': [
    MATH, PHYSICS, CHEMISTRY, BIOLOGY, ENGLISH,
    { id: 'history_civics', label: 'History & Civics', icon: '🏛️', color: '#F97316', bg: '#FFF7ED', desc: "Indian history, the Constitution, citizenship", backendSubject: 'History & Civics' },
    GEOGRAPHY,
    { id: 'computer',       label: 'Computer Applications', icon: '💻', color: '#0EA5E9', bg: '#F0F9FF', desc: 'Programming, applications, computing basics', backendSubject: 'Computer Applications' },
  ],
  // CBSE and State Board (India's 28+ state boards, honestly served via
  // NCERT/CBSE-aligned reference content when a state's own syllabus isn't
  // scrapable — see ml/syllabus_scraper.py) both teach Science and Social
  // Science as split subjects here — Physics/Chemistry/Biology and
  // History/Geography/Political Science/Economics — rather than one combined
  // card each, matching ml/syllabus_scraper.py's CBSE_FALLBACK split entries.
  'State Board': [
    MATH, PHYSICS, CHEMISTRY, BIOLOGY, ENGLISH,
    HISTORY, GEOGRAPHY, POLITICAL_SCIENCE, ECONOMICS,
    COMPUTER,
  ],
  'IB': [
    { id: 'language_literature', label: 'Language & Literature',  icon: '📝', color: '#7C3AED', bg: '#F5F3FF', desc: 'Literary analysis, comprehension, composition', backendSubject: 'Language & Literature' },
    { id: 'language_acquisition', label: 'Language Acquisition',  icon: '🗣️', color: '#DB2777', bg: '#FDF2F8', desc: 'A second modern language',                       backendSubject: 'Language Acquisition' },
    { id: 'individuals_societies', label: 'Individuals & Societies', icon: '🌍', color: '#F97316', bg: '#FFF7ED', desc: 'History, geography, economics, civics',       backendSubject: 'Individuals and Societies' },
    { id: 'sciences', label: 'Sciences', icon: '⚗️', color: '#16A34A', bg: '#F0FDF4', desc: 'Physics, Chemistry, Biology basics', backendSubject: 'Sciences' },
    MATH,
  ],
  'Cambridge (IGCSE)': [
    MATH, PHYSICS, CHEMISTRY, BIOLOGY,
    { id: 'english', label: 'First Language English', icon: '📝', color: '#7C3AED', bg: '#F5F3FF', desc: 'Reading, writing, comprehension', backendSubject: 'English' },
    COMPUTER,
  ],
}

// Which local static-bank subject (see QUESTION_BANK in testQuestions.js)
// stands in for a subject when the board-grounded dynamic fetch is
// unavailable. Tests.jsx already tells the student when this stopgap is in
// use ("using the standard question bank") rather than presenting it as
// subject-accurate.
export const LOCAL_FALLBACK_ID = {
  mathematics: 'mathematics', science: 'science', english: 'english',
  social_studies: 'social_studies', computer: 'computer',
  physics: 'physics', chemistry: 'chemistry', biology: 'biology',
  history_civics: 'history', geography: 'geography',
  history: 'history', political_science: 'political_science', economics: 'economics',
  // No local static bank exists per language — English is the closest
  // comprehension/grammar-shaped local content until the dynamic,
  // board-grounded syllabus fetch (which gets the real chosen language via
  // backendSubject) resolves. Same stopgap pattern as physics/chemistry/
  // biology → science above.
  language: 'english', language_2: 'english',
  language_literature: 'english', language_acquisition: 'english',
  individuals_societies: 'social_studies', sciences: 'science',
}

// Learn's subject list per board — same as BOARD_SUBJECTS except CBSE/State
// Board revert to the combined "Science"/"Social Science" they're actually
// examined in (see file header for why). Other boards already show their
// real distinct subjects, so they're identical to the Tests list — no
// separate entry needed for them here.
const LEARN_BOARD_SUBJECTS = {
  'CBSE': [MATH, SCIENCE_COMBINED, ENGLISH, SOCIAL_SCIENCE_COMBINED, COMPUTER],
  'State Board': [MATH, SCIENCE_COMBINED, ENGLISH, SOCIAL_SCIENCE_COMBINED, COMPUTER],
}

// languageSubjects: array of 1-2 strings (or a legacy single string —
// withLanguage() normalizes either shape).
export function getSubjectsForBoard(board, languageSubjects) {
  return withLanguage(BOARD_SUBJECTS[board] || DEFAULT_SUBJECTS, languageSubjects)
}

// Same signature/behaviour, for Learn specifically — see LEARN_BOARD_SUBJECTS.
export function getLearnSubjectsForBoard(board, languageSubjects) {
  return withLanguage(LEARN_BOARD_SUBJECTS[board] || BOARD_SUBJECTS[board] || DEFAULT_SUBJECTS, languageSubjects)
}

// All distinct subject entries across every board, deduped by id — for
// display-only lookups (e.g. TestResult, which only has a subjectId on a
// saved result, not the board it was taken under) rather than deciding
// which cards to show on the select screen. Includes generic 'language'/
// 'language_2' entries (real label/icon come from the saved result's own
// subjectLabel, see Tests.jsx's TestResult) so a lookup by id never returns
// undefined.
const ALL_SUBJECTS = [DEFAULT_SUBJECTS, ...Object.values(BOARD_SUBJECTS), ...Object.values(LEARN_BOARD_SUBJECTS), [buildLanguageSubject('Second Language', 0), buildLanguageSubject('Third Language', 1)]].flat()
export function findSubjectMeta(id) {
  return ALL_SUBJECTS.find(s => s.id === id)
}
