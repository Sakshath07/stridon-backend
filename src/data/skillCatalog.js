// src/data/skillCatalog.js — the catalog shown under "Learn a New Skill" in
// Progress → Skills. Distinct from SKILL_META (the 5 soft skills behind the
// stream recommendation) — these are hard/technical skills with real,
// executable STRIDON Code courses. Only SQL is built end-to-end for now;
// the rest are honestly marked "coming soon" rather than linking somewhere
// half-built.
//
// Each entry is tagged with `streams` — the recommended-stream keys
// (see lib/streamResult.js: 'stem' | 'commerce' | 'arts' | 'humanities')
// it's relevant for. Competition inside each stream's entrance path starts
// building well before Class 11/12, so the catalog only surfaces skills
// that matter for the student's own recommended stream (Progress.jsx
// filters on this), instead of showing e.g. SQL to a Commerce/Arts student.
export const SKILL_CATALOG = [
  { id: 'sql', label: 'SQL', icon: '🗄️', desc: 'Query real databases — SELECT to subqueries.', path: '/stridon-code', available: true, streams: ['stem'] },
  { id: 'python', label: 'Python', icon: '🐍', desc: 'Programming fundamentals to automation.', available: false, streams: ['stem'] },
  { id: 'javascript', label: 'JavaScript', icon: '📜', desc: 'The language of the web.', available: false, streams: ['stem'] },
  { id: 'webdev', label: 'Web Development', icon: '🌐', desc: 'HTML, CSS, and building real pages.', available: false, streams: ['stem'] },
  { id: 'data', label: 'Data Analysis', icon: '📊', desc: 'Spreadsheets, stats, and real datasets.', available: false, streams: ['stem', 'commerce'] },
  { id: 'excel', label: 'Excel & Spreadsheets', icon: '📗', desc: 'Formulas, pivot tables — the tool of every business role.', available: false, streams: ['commerce'] },
  { id: 'accounting', label: 'Accounting Basics', icon: '🧾', desc: 'Ledgers, balance sheets, and financial statements.', available: false, streams: ['commerce'] },
  { id: 'writing', label: 'Content Writing', icon: '✍️', desc: 'Structured writing, editing, and storytelling.', available: false, streams: ['arts', 'humanities'] },
  { id: 'publicspeaking', label: 'Public Speaking', icon: '🎤', desc: 'Debate, persuasion, and confident presenting.', available: false, streams: ['arts', 'humanities'] },
]
