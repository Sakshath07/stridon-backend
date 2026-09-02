// src/data/questionnaire.js
// 20 questions across 5 categories for behavioral + personality profiling
//
// LEARNING_STYLE (Q1–5)   — adapted from the VARK learning-styles inventory
//   (Visual / Aural / Read-Write / Kinesthetic). Forced-choice, same as before.
//
// PERSONALITY (Q6–15)     — a genuine 10-item Big Five (OCEAN) short-form,
//   modelled on the classic TIPI structure: 2 statements per trait (one
//   regular-keyed, one reverse-keyed), rated on a 5-point Likert scale.
//   This is the minimum size a Big Five short-form needs to be meaningful —
//   5 questions cannot reliably measure 5 independent traits (that's 1
//   question per trait with zero reverse-scoring to catch response bias).
//   10 items (2/trait, one reversed) is the same design used by TIPI, the
//   most widely cited "quick" Big Five instrument in psychology research.
//
//   The app's stream/career engine still only consumes a single categorical
//   `personality` value (analytical/creative/methodical/logical/leader/
//   empathetic) — so computePersonality() scores the real O/C/E/A/N traits
//   first, then runs a deterministic bridge to pick the closest archetype.
//   That bridge is a heuristic, not a validated psychological equivalence —
//   documented inline below. The raw O/C/E/A/N scores are also returned
//   (via computeOceanProfile) so they can be shown to the student directly
//   instead of being thrown away.
//
// STUDY_HABITS / INTERESTS / CAREER_AWARENESS — trimmed further to make room
//   for a real Big Five instrument while keeping the total at 20 questions.

export const CATEGORIES = {
  LEARNING_STYLE: 'Learning Style',
  PERSONALITY:    'Personality',
  STUDY_HABITS:   'Study Habits',
  INTERESTS:      'Interests',
  CAREER_AWARENESS: 'Career Awareness',
}

// Shared 5-point Likert options for the Big Five section.
// value = raw agreement score, 1 (Strongly Disagree) → 5 (Strongly Agree).
const LIKERT = [
  { label: '1', text: 'Strongly Disagree', value: 1 },
  { label: '2', text: 'Disagree',          value: 2 },
  { label: '3', text: 'Neutral',           value: 3 },
  { label: '4', text: 'Agree',             value: 4 },
  { label: '5', text: 'Strongly Agree',    value: 5 },
]

export const QUESTIONNAIRE = [
  // ─── LEARNING STYLE (Q1–Q5) · VARK-based ────────────────────────────────
  {
    id: 1,
    category: CATEGORIES.LEARNING_STYLE,
    question: 'When you\u2019re learning a new topic in class, you like to…',
    options: [
      { label: 'A', text: 'See patterns, diagrams, and visual structures', value: 'visual' },
      { label: 'B', text: 'Talk it through with a partner or teacher', value: 'auditory' },
      { label: 'C', text: 'Read textbooks, articles, and handouts', value: 'reading' },
      { label: 'D', text: 'Use real-life examples and hands-on practice', value: 'kinesthetic' },
    ],
  },
  {
    id: 2,
    category: CATEGORIES.LEARNING_STYLE,
    question: 'You prefer a teacher or presenter who uses…',
    options: [
      { label: 'A', text: 'Diagrams, charts, and mind maps', value: 'visual' },
      { label: 'B', text: 'Discussions, debates, and spoken stories', value: 'auditory' },
      { label: 'C', text: 'Handouts, textbooks, and reading assignments', value: 'reading' },
      { label: 'D', text: 'Demonstrations and hands-on lab sessions', value: 'kinesthetic' },
    ],
  },
  {
    id: 3,
    category: CATEGORIES.LEARNING_STYLE,
    question: 'You want to learn a brand-new board game or app. You would…',
    options: [
      { label: 'A', text: 'Look at diagrams showing the setup and rules', value: 'visual' },
      { label: 'B', text: 'Have someone explain the rules out loud', value: 'auditory' },
      { label: 'C', text: 'Read the printed rulebook or instructions', value: 'reading' },
      { label: 'D', text: 'Just start playing and learn by doing', value: 'kinesthetic' },
    ],
  },
  {
    id: 4,
    category: CATEGORIES.LEARNING_STYLE,
    question: 'For a book project in English class, you\u2019d rather…',
    options: [
      { label: 'A', text: 'Sketch a visual timeline of a key scene', value: 'visual' },
      { label: 'B', text: 'Give a spoken presentation about it', value: 'auditory' },
      { label: 'C', text: 'Write a traditional essay or review', value: 'reading' },
      { label: 'D', text: 'Act out a scene or build a physical prop', value: 'kinesthetic' },
    ],
  },
  {
    id: 5,
    category: CATEGORIES.LEARNING_STYLE,
    question: 'After a big test, you\u2019d want feedback…',
    options: [
      { label: 'A', text: 'As a graph showing your progress over time', value: 'visual' },
      { label: 'B', text: 'In a one-on-one conversation with your teacher', value: 'auditory' },
      { label: 'C', text: 'As a written report with detailed notes', value: 'reading' },
      { label: 'D', text: 'Using specific examples from questions you answered', value: 'kinesthetic' },
    ],
  },

  // ─── PERSONALITY (Q6–Q15) · Real 10-item Big Five (OCEAN), TIPI-style ──
  // Each question carries `trait` (O/C/E/A/N) and `reverse` (true if the
  // statement is reverse-keyed) so computePersonality/computeOceanProfile
  // can score it correctly.
  {
    id: 6, trait: 'O', reverse: false,
    category: CATEGORIES.PERSONALITY,
    question: 'I have a vivid imagination and love exploring new, abstract ideas.',
    options: LIKERT,
  },
  {
    id: 7, trait: 'O', reverse: true,
    category: CATEGORIES.PERSONALITY,
    question: 'I prefer routine and stick to things I already know, rather than trying new approaches.',
    options: LIKERT,
  },
  {
    id: 8, trait: 'C', reverse: false,
    category: CATEGORIES.PERSONALITY,
    question: 'I keep my notes, tasks, and belongings well organised.',
    options: LIKERT,
  },
  {
    id: 9, trait: 'C', reverse: true,
    category: CATEGORIES.PERSONALITY,
    question: 'I often leave assignments until the last minute or lose track of tasks.',
    options: LIKERT,
  },
  {
    id: 10, trait: 'E', reverse: false,
    category: CATEGORIES.PERSONALITY,
    question: 'I feel energised and outgoing around large groups of people.',
    options: LIKERT,
  },
  {
    id: 11, trait: 'E', reverse: true,
    category: CATEGORIES.PERSONALITY,
    question: 'I\u2019m quiet and reserved, and prefer spending time alone to recharge.',
    options: LIKERT,
  },
  {
    id: 12, trait: 'A', reverse: false,
    category: CATEGORIES.PERSONALITY,
    question: 'I find it easy to sympathise with others and understand how they feel.',
    options: LIKERT,
  },
  {
    id: 13, trait: 'A', reverse: true,
    category: CATEGORIES.PERSONALITY,
    question: 'I can be blunt or critical when I think someone is wrong.',
    options: LIKERT,
  },
  {
    id: 14, trait: 'N', reverse: false,
    category: CATEGORIES.PERSONALITY,
    question: 'I often worry about small things and get stressed easily.',
    options: LIKERT,
  },
  {
    id: 15, trait: 'N', reverse: true,
    category: CATEGORIES.PERSONALITY,
    question: 'I usually stay calm and emotionally steady, even under pressure.',
    options: LIKERT,
  },

  // ─── STUDY HABITS (Q16) ───────────────────────────────────────────────────
  {
    id: 16,
    category: CATEGORIES.STUDY_HABITS,
    question: 'How do you usually prepare for exams?',
    options: [
      { label: 'A', text: 'Last-minute intensive cramming the night before', value: 'crammer' },
      { label: 'B', text: 'Regular daily revision over several weeks', value: 'consistent' },
      { label: 'C', text: 'One big study session over a weekend', value: 'binge' },
      { label: 'D', text: 'Solving lots of past papers and practice tests', value: 'practitioner' },
    ],
  },

  // ─── INTEREST AREAS (Q17–Q19) ─────────────────────────────────────────────
  {
    id: 17,
    category: CATEGORIES.INTERESTS,
    question: 'Which of these activities do you enjoy the most?',
    options: [
      { label: 'A', text: 'Solving math puzzles or logical brainteasers', value: 'stem' },
      { label: 'B', text: 'Drawing, painting, writing stories, or making music', value: 'arts' },
      { label: 'C', text: 'Reading books, watching documentaries, or debates', value: 'humanities' },
      { label: 'D', text: 'Conducting experiments or exploring how things work', value: 'science' },
    ],
  },
  {
    id: 18,
    category: CATEGORIES.INTERESTS,
    question: 'Which school subject genuinely excites you the most?',
    options: [
      { label: 'A', text: 'Maths / Physics / Computer Science', value: 'science' },
      { label: 'B', text: 'Literature / Languages / Fine Arts', value: 'arts' },
      { label: 'C', text: 'History / Geography / Political Science', value: 'humanities' },
      { label: 'D', text: 'Economics / Business Studies / Accountancy', value: 'commerce' },
    ],
  },
  {
    id: 19,
    category: CATEGORIES.INTERESTS,
    question: 'When you imagine your future self, you picture…',
    options: [
      { label: 'A', text: 'Solving complex technical problems (engineer / scientist)', value: 'stem' },
      { label: 'B', text: 'Creating and expressing ideas (designer / artist / writer)', value: 'arts' },
      { label: 'C', text: 'Helping people and making a difference (doctor / teacher)', value: 'humanities' },
      { label: 'D', text: 'Building businesses or leading organisations', value: 'commerce' },
    ],
  },

  // ─── CAREER AWARENESS (Q20) ───────────────────────────────────────────────
  {
    id: 20,
    category: CATEGORIES.CAREER_AWARENESS,
    question: 'How clearly do you understand your career options right now?',
    options: [
      { label: 'A', text: 'I have a very clear idea of what I want to become', value: 'clear' },
      { label: 'B', text: 'I have a few options in mind but am not decided', value: 'partial' },
      { label: 'C', text: 'I am quite confused and would love some guidance', value: 'confused' },
      { label: 'D', text: 'I have not really thought about it yet', value: 'unaware' },
    ],
  },
]

// ─── Helper to compute learning style from answers (VARK: V/A/R/K) ─────────
export function computeLearningStyle(answers) {
  const styleCounts = { visual: 0, auditory: 0, reading: 0, kinesthetic: 0 }
  const learningQIds = [1, 2, 3, 4, 5]

  learningQIds.forEach(qId => {
    const ans = answers[qId]
    if (ans && styleCounts[ans] !== undefined) styleCounts[ans]++
  })

  return Object.entries(styleCounts).sort((a, b) => b[1] - a[1])[0][0]
}

// ─── Real Big Five scoring ──────────────────────────────────────────────────
// Returns each trait as a 0–100 score, averaged across its 2 items (with the
// reverse-keyed item recoded as 6 - raw before averaging), then rescaled
// from a 1–5 item scale to 0–100.
export function computeOceanProfile(answers) {
  const personalityQs = QUESTIONNAIRE.filter(q => q.category === CATEGORIES.PERSONALITY)
  const totals = { O: [], C: [], E: [], A: [], N: [] }

  personalityQs.forEach(q => {
    const raw = Number(answers[q.id])
    if (!raw) return
    const scored = q.reverse ? (6 - raw) : raw
    totals[q.trait].push(scored)
  })

  const avg = (arr) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 3
  const toPct = (v) => Math.round(((v - 1) / 4) * 100) // 1–5 scale → 0–100

  return {
    openness:          toPct(avg(totals.O)),
    conscientiousness: toPct(avg(totals.C)),
    extraversion:      toPct(avg(totals.E)),
    agreeableness:     toPct(avg(totals.A)),
    neuroticism:       toPct(avg(totals.N)),
  }
}

// ─── Bridge: real OCEAN scores → STRIDON's existing 6-archetype label ─────
// NOTE: this bridge is a deliberate, documented heuristic — not a validated
// psychological equivalence. STRIDON's archetype system (analytical/
// creative/methodical/logical/leader/empathetic) predates and doesn't map
// 1:1 onto the Big Five, so this picks the closest-fitting archetype from
// the actual O/C/E/A/N profile rather than discarding the real scores.
// The rest of the app (ML model, career-fit tags, XAI factors) only ever
// consumes the single returned string, so nothing downstream changes.
export function computePersonality(answers) {
  const ocean = computeOceanProfile(answers)
  // Re-center each 0–100 score around a neutral midpoint of 50.
  const devO = ocean.openness - 50
  const devC = ocean.conscientiousness - 50
  const devE = ocean.extraversion - 50
  const devA = ocean.agreeableness - 50
  const stability = 50 - ocean.neuroticism // high = emotionally steady

  const archetypeScores = {
    creative:    devO,
    methodical:  devC,
    leader:      devE,
    empathetic:  devA,
    logical:     stability * 0.7 + devO * 0.3,
    analytical:  devC * 0.6 + stability * 0.4,
  }

  return Object.entries(archetypeScores).sort((a, b) => b[1] - a[1])[0][0]
}

// ─── Helper to compute primary interest area ───────────────────────────────
export function computeInterestArea(answers) {
  const areaCounts = { stem: 0, arts: 0, humanities: 0, commerce: 0, science: 0, physical: 0 }
  const interestQIds = [17, 18, 19]

  interestQIds.forEach(qId => {
    const ans = answers[qId]
    if (ans && areaCounts[ans] !== undefined) areaCounts[ans]++
  })

  // Merge science into stem
  areaCounts.stem += areaCounts.science
  delete areaCounts.science

  return Object.entries(areaCounts).sort((a, b) => b[1] - a[1])[0][0]
}

// ─── Raw tag tallies (used by computeMLFeatures below) ─────────────────────
// Unlike computeLearningStyle/computeInterestArea (which collapse each
// section down to a single winning label), these keep the full per-question
// counts so the ML feature derivation below can use every answer, not just
// whichever one happened to be most frequent.
function varkTally(answers) {
  const t = { visual: 0, auditory: 0, reading: 0, kinesthetic: 0 }
  ;[1, 2, 3, 4, 5].forEach(qId => { const a = answers[qId]; if (a && t[a] !== undefined) t[a]++ })
  return t
}

function interestTally(answers) {
  const t = { stem: 0, arts: 0, humanities: 0, commerce: 0, science: 0 }
  ;[17, 18, 19].forEach(qId => { const a = answers[qId]; if (a && t[a] !== undefined) t[a]++ })
  return t
}

// ─── Raw answers → the ML model's actual input features ────────────────────
// Every one of Q1–Q19 feeds this (Q20/career-awareness has no corresponding
// model feature — it's shown to the student directly instead, see
// StreamExplanation.jsx). This replaced an earlier design that collapsed
// each section to one winning label (e.g. "personality: leader") and then
// looked that label up in a fixed table of canned scores — two users who
// picked completely different answers but landed on the same label got
// identical numbers sent to the model. Deriving every score as a continuous
// function of the actual per-question answers means the model sees this
// student's real answer pattern, not a rounded-off archetype.
//
// scores are heuristic blends of the real Big Five percentages (from the
// 10-item OCEAN section), the interest tag tally, and the study-habit
// answer — documented per-field below. Not a validated psychometric model,
// same caveat as computePersonality's OCEAN→archetype bridge above.
function toScore(raw) {
  return Math.min(5, Math.max(1, Math.round(1 + (raw / 100) * 4)))
}

export function computeMLFeatures(answers) {
  const ocean = computeOceanProfile(answers)
  const stability = 50 - ocean.neuroticism
  const it = interestTally(answers)          // each 0–3 (3 interest questions)
  const vt = varkTally(answers)               // each 0–5 (5 learning-style questions)
  const pct3 = (n) => (n / 3) * 100            // 0–3 tally → 0–100
  const stem100    = pct3(it.stem + it.science)
  const arts100    = pct3(it.arts)
  const human100   = pct3(it.humanities)
  const comm100    = pct3(it.commerce)

  // Study habit (Q16) as a small bonus/penalty on analytical/problem-solving —
  // consistent revision and past-paper practice are analytical behaviours,
  // cramming/one-off binging are not.
  const habit = answers[16]
  const habitBonus = { consistent: 8, practitioner: 12, binge: 0, crammer: -8 }[habit] || 0
  const habitBonusPS = { consistent: 5, practitioner: 10, binge: 0, crammer: -5 }[habit] || 0

  // personality/learning_style Literals the model needs — derived straight
  // from the raw extraversion percentage and VARK tally winner (not routed
  // through the analytical/creative/... archetype label computePersonality
  // returns for display, which is a coarser 6-way bucket of the same data).
  const personalityLiteral = ocean.extraversion >= 65 ? 'extrovert' : ocean.extraversion <= 35 ? 'introvert' : 'ambivert'
  const varkWinner = Object.entries(vt).sort((a, b) => b[1] - a[1])[0][0]
  const learningStyleLiteral = varkWinner === 'reading' ? 'reading_writing' : varkWinner

  return {
    personality:    personalityLiteral,
    learning_style: learningStyleLiteral,

    analytical_score:      toScore(clamp0to100(ocean.conscientiousness * 0.5 + stability * 0.3 + habitBonus)),
    creativity_score:      toScore(clamp0to100(ocean.openness * 0.65 + arts100 * 0.35)),
    leadership_score:      toScore(clamp0to100(ocean.extraversion * 0.7 + comm100 * 0.3)),
    communication_score:   toScore(clamp0to100(ocean.agreeableness * 0.45 + ocean.extraversion * 0.35 + human100 * 0.2)),
    problem_solving_score: toScore(clamp0to100(ocean.conscientiousness * 0.3 + ocean.openness * 0.2 + stem100 * 0.4 + habitBonusPS)),

    interest_science:            toScore(pct3(it.science + it.stem * 0.4)),
    interest_mathematics:        toScore(pct3(it.stem)),
    interest_arts_culture:       toScore(pct3(it.arts)),
    interest_business_economics: toScore(pct3(it.commerce)),
    interest_social_humanities:  toScore(pct3(it.humanities)),
    interest_technology:         toScore(pct3(it.stem * 0.6 + it.science * 0.4)),

    // Extracurriculars: real signals from the actual answers rather than a
    // fixed 0 or a copy of the interest-area bucket. `extracurricular_sports`
    // in particular used to be hardcoded to 0 for every student — this reuses
    // the VARK kinesthetic tally (Q1–5) as the closest real signal the
    // instrument actually captures for hands-on/physical preference.
    extracurricular_sports:          vt.kinesthetic >= 3 ? 1 : 0,
    extracurricular_music_dance:     it.arts >= 1 ? 1 : 0,
    extracurricular_debate_mun:      (ocean.extraversion >= 55 && it.humanities >= 1) ? 1 : 0,
    extracurricular_coding_robotics: (it.stem + it.science) >= 2 ? 1 : 0,
    extracurricular_ngo_social:      ocean.agreeableness >= 60 ? 1 : 0,
    extracurricular_science_club:    it.science >= 1 ? 1 : 0,
  }
}

function clamp0to100(v) { return Math.min(100, Math.max(0, v)) }

// ─── Category color map for UI ─────────────────────────────────────────────
export const CATEGORY_COLORS = {
  [CATEGORIES.LEARNING_STYLE]:    { bg: 'rgba(34,211,238,0.1)',  border: 'rgba(34,211,238,0.3)',  text: '#22d3ee' },
  [CATEGORIES.PERSONALITY]:       { bg: 'rgba(129,140,248,0.1)', border: 'rgba(129,140,248,0.3)', text: '#818cf8' },
  [CATEGORIES.STUDY_HABITS]:      { bg: 'rgba(249,115,22,0.1)',  border: 'rgba(249,115,22,0.3)',  text: '#f97316' },
  [CATEGORIES.INTERESTS]:         { bg: 'rgba(74,222,128,0.1)',  border: 'rgba(74,222,128,0.3)',  text: '#4ade80' },
  [CATEGORIES.CAREER_AWARENESS]:  { bg: 'rgba(250,204,21,0.1)',  border: 'rgba(250,204,21,0.3)',  text: '#facc15' },
}
