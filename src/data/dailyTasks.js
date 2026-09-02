// src/data/dailyTasks.js
// Phase B of the "syllabus + adaptive tests" build: daily tasks used to be
// entirely generic — the same hardcoded "Solve 5 algebra equations" with the
// same static learningUrl for every Mathematics-weak student regardless of
// board, class, or what's actually in their syllabus. generateDailyTasks()
// below now fetches the student's REAL syllabus chapters for each weak/
// favourite subject (via lib/dynamicQuestions.js's fetchSyllabus — the same
// syllabus fetcher Tests.jsx uses) and builds tasks whose topic is an actual
// chapter, with resource links built by lib/resourceLinks.js's
// buildResourceLinks() (the same search-URL approach already proven safe in
// StudyPlanner.jsx). TASK_BANK below is now only the FALLBACK pool — used
// when a syllabus fetch fails, or for General (wellness/planning/social)
// tasks, which aren't subject-syllabus content and don't need grounding.

export const TASK_BANK = {
  Mathematics: [
    { id: 'math_1', title: 'Solve 5 algebra equations', xp: 30, duration: '15 min', type: 'practice', icon: '📐',
      learningUrl: 'https://www.khanacademy.org/math/algebra/x2f8bb11595b61c86:foundation-algebra', description: 'Practice solving linear equations step by step' },
    { id: 'math_2', title: 'Practice geometry proofs', xp: 40, duration: '20 min', type: 'practice', icon: '📐',
      learningUrl: 'https://www.khanacademy.org/math/geometry/hs-geo-congruence', description: 'Triangles, proofs and congruence' },
    { id: 'math_3', title: 'Attempt 10 arithmetic MCQs', xp: 25, duration: '10 min', type: 'quiz', icon: '🔢',
      learningUrl: 'https://www.indiabix.com/aptitude/arithmetic/', description: 'Quick arithmetic MCQ practice' },
    { id: 'math_4', title: 'Revise trigonometry formulas', xp: 20, duration: '10 min', type: 'revision', icon: '📏',
      learningUrl: 'https://www.youtube.com/watch?v=F21S9Wpi0y8', description: 'Trig formulas explained clearly' },
    { id: 'math_5', title: 'Solve word problems (set of 5)', xp: 35, duration: '20 min', type: 'practice', icon: '🧮',
      learningUrl: 'https://www.khanacademy.org/math/cc-sixth-grade-math/cc-6th-ratios-prop-topic', description: 'Word problems on ratios and proportions' },
    { id: 'math_6', title: 'Practice compound interest', xp: 30, duration: '15 min', type: 'practice', icon: '💹',
      learningUrl: 'https://www.youtube.com/watch?v=P182Abv3fOk', description: 'Compound interest explained with examples' },
    { id: 'math_7', title: 'Statistics exercise', xp: 30, duration: '15 min', type: 'practice', icon: '📊',
      learningUrl: 'https://www.khanacademy.org/math/statistics-probability', description: 'Mean, median, mode and more' },
  ],
  Physics: [
    { id: 'phy_1', title: "Revise Newton's laws with examples", xp: 30, duration: '15 min', type: 'revision', icon: '⚙️',
      learningUrl: 'https://www.youtube.com/watch?v=kKKM8Y-u7ds', description: "Newton's three laws with real examples" },
    { id: 'phy_2', title: 'Solve 5 motion problems', xp: 35, duration: '20 min', type: 'practice', icon: '🚀',
      learningUrl: 'https://www.khanacademy.org/science/physics/one-dimensional-motion', description: 'Equations of motion and kinematics' },
    { id: 'phy_3', title: 'Draw and label a circuit diagram', xp: 25, duration: '10 min', type: 'activity', icon: '⚡',
      learningUrl: 'https://www.youtube.com/watch?v=mc979OhitAg', description: 'Circuit diagrams explained for beginners' },
    { id: 'phy_4', title: 'Watch a physics concept video', xp: 20, duration: '15 min', type: 'watch', icon: '🎬',
      learningUrl: 'https://www.youtube.com/c/PhysicsWallah', description: 'Physics Wallah - concept videos' },
  ],
  Chemistry: [
    { id: 'chem_1', title: 'Memorise 10 element symbols', xp: 25, duration: '10 min', type: 'revision', icon: '⚗️',
      learningUrl: 'https://www.sporcle.com/games/g/chemicalsymbols', description: 'Interactive quiz on element symbols' },
    { id: 'chem_2', title: 'Balance 5 chemical equations', xp: 35, duration: '20 min', type: 'practice', icon: '🧪',
      learningUrl: 'https://www.khanacademy.org/science/ap-chemistry-beta/x2eef969c74e0d802:chemical-reactions/x2eef969c74e0d802:balancing-chemical-equations/a/balancing-chemical-equations', description: 'Balancing equations step by step' },
    { id: 'chem_3', title: 'Revise periodic table groups', xp: 20, duration: '10 min', type: 'revision', icon: '🔬',
      learningUrl: 'https://ptable.com/', description: 'Interactive periodic table' },
  ],
  Biology: [
    { id: 'bio_1', title: 'Label a cell diagram from memory', xp: 30, duration: '15 min', type: 'activity', icon: '🦠',
      learningUrl: 'https://www.cellsalive.com/cells/cell_model.htm', description: 'Interactive cell structure model' },
    { id: 'bio_2', title: 'Write notes on photosynthesis', xp: 25, duration: '10 min', type: 'revision', icon: '🌱',
      learningUrl: 'https://www.khanacademy.org/science/ap-biology/cellular-energetics/photosynthesis/a/steps-of-photosynthesis', description: 'Photosynthesis steps clearly explained' },
    { id: 'bio_3', title: 'Revise the human digestive system', xp: 30, duration: '15 min', type: 'revision', icon: '🫀',
      learningUrl: 'https://www.youtube.com/watch?v=Og5xAdC8EUI', description: 'Digestive system walkthrough' },
  ],
  'Computer Science': [
    { id: 'cs_1', title: 'Write a simple Python program', xp: 40, duration: '20 min', type: 'code', icon: '💻',
      learningUrl: 'https://www.w3schools.com/python/exercise.asp', description: 'Python exercises for beginners' },
    { id: 'cs_2', title: 'Convert 5 numbers: decimal ↔ binary', xp: 25, duration: '10 min', type: 'practice', icon: '🔢',
      learningUrl: 'https://www.khanacademy.org/computing/computers-and-internet/xcae6f4a7ff015e7d:digital-information/xcae6f4a7ff015e7d:binary-numbers/a/bits-and-binary', description: 'Binary number system explained' },
    { id: 'cs_3', title: 'Revise networking fundamentals', xp: 20, duration: '10 min', type: 'revision', icon: '🌐',
      learningUrl: 'https://www.youtube.com/watch?v=qiQR5rTSshw', description: 'Computer networking full course overview' },
    { id: 'cs_4', title: 'Solve 3 logic gate problems', xp: 30, duration: '15 min', type: 'practice', icon: '⚙️',
      learningUrl: 'https://www.electronics-tutorials.ws/logic/logic_1.html', description: 'Logic gates tutorial with practice' },
    { id: 'cs_5', title: 'Trace a sorting algorithm', xp: 35, duration: '20 min', type: 'practice', icon: '🔄',
      learningUrl: 'https://visualgo.net/en/sorting', description: 'Visualise sorting algorithms step by step' },
  ],
  English: [
    { id: 'eng_1', title: 'Learn 10 new vocabulary words', xp: 20, duration: '10 min', type: 'revision', icon: '📚',
      learningUrl: 'https://www.vocabulary.com/lists/grade-10', description: 'Grade 10 vocabulary list' },
    { id: 'eng_2', title: 'Read a passage and summarise', xp: 35, duration: '20 min', type: 'reading', icon: '📰',
      learningUrl: 'https://www.readworks.org/', description: 'Free reading comprehension passages' },
    { id: 'eng_3', title: 'Write 5 sentences using new words', xp: 30, duration: '15 min', type: 'writing', icon: '✍️',
      learningUrl: 'https://www.vocabulary.com/', description: 'Vocabulary practice with sentences' },
    { id: 'eng_4', title: 'Identify grammar errors in 10 sentences', xp: 25, duration: '10 min', type: 'practice', icon: '📝',
      learningUrl: 'https://www.grammarly.com/blog/common-grammatical-errors/', description: 'Common grammar mistakes explained' },
    { id: 'eng_5', title: 'Practise 1 comprehension passage', xp: 35, duration: '20 min', type: 'practice', icon: '🔍',
      learningUrl: 'https://www.englishforeveryone.org/Topics/Reading-Comprehension.htm', description: 'Reading comprehension exercises' },
  ],
  History: [
    { id: 'hist_1', title: 'Create a timeline of key events', xp: 35, duration: '20 min', type: 'activity', icon: '📅',
      learningUrl: 'https://www.khanacademy.org/humanities/world-history', description: 'World history timeline on Khan Academy' },
    { id: 'hist_2', title: 'Revise any one historical movement', xp: 25, duration: '15 min', type: 'revision', icon: '📜',
      learningUrl: 'https://www.youtube.com/results?search_query=indian+freedom+struggle+class+10', description: 'Indian history movements explained' },
    { id: 'hist_3', title: 'Write a note on an important leader', xp: 30, duration: '15 min', type: 'writing', icon: '✍️',
      learningUrl: 'https://ncert.nic.in/ncerts/l/iess301.pdf', description: 'NCERT Social Science textbook' },
  ],
  Geography: [
    { id: 'geo_1', title: 'Label a blank map of India', xp: 30, duration: '15 min', type: 'activity', icon: '🗺️',
      learningUrl: 'https://mapmaker.nationalgeographic.org/', description: 'National Geographic map maker' },
    { id: 'geo_2', title: 'Revise climate and vegetation types', xp: 25, duration: '10 min', type: 'revision', icon: '🌍',
      learningUrl: 'https://www.khanacademy.org/science/ap-environmental-science/unit-1-the-living-world-ecosystems', description: 'Ecosystems and biomes explained' },
    { id: 'geo_3', title: 'Study soil types and properties', xp: 20, duration: '10 min', type: 'revision', icon: '🏔️',
      learningUrl: 'https://www.youtube.com/results?search_query=types+of+soil+class+10+geography', description: 'Soil types for Class 10' },
  ],
  Economics: [
    { id: 'eco_1', title: 'Revise demand and supply curves', xp: 30, duration: '15 min', type: 'revision', icon: '📈',
      learningUrl: 'https://www.khanacademy.org/economics-finance-domain/microeconomics/supply-demand-equilibrium', description: 'Supply and demand fundamentals' },
    { id: 'eco_2', title: 'Solve 5 GDP calculation problems', xp: 35, duration: '20 min', type: 'practice', icon: '💰',
      learningUrl: 'https://www.khanacademy.org/economics-finance-domain/macroeconomics/gdp-topic', description: 'GDP calculation methods' },
    { id: 'eco_3', title: 'Write notes on government budget', xp: 25, duration: '10 min', type: 'writing', icon: '🏛️',
      learningUrl: 'https://ncert.nic.in/ncerts/l/leec204.pdf', description: 'NCERT Economics - Government Budget' },
  ],
  General: [
    { id: 'gen_1', title: 'Take a 5-min mindfulness break', xp: 15, duration: '5 min', type: 'wellness', icon: '🧘',
      learningUrl: 'https://www.youtube.com/watch?v=inpok4MKVLM', description: '5-minute guided meditation for students' },
    { id: 'gen_2', title: 'Review yesterday\'s notes for 10 min', xp: 20, duration: '10 min', type: 'revision', icon: '🔄',
      learningUrl: 'https://www.youtube.com/watch?v=ukLnPbIffxE', description: 'The best revision techniques explained' },
    { id: 'gen_3', title: 'Write your 3 learning goals for today', xp: 15, duration: '5 min', type: 'planning', icon: '🎯',
      learningUrl: 'https://www.youtube.com/watch?v=XpKvs-apvOs', description: 'How to set effective study goals' },
    { id: 'gen_4', title: 'Quiz a friend or family member', xp: 25, duration: '15 min', type: 'social', icon: '🤝',
      learningUrl: 'https://quizlet.com/', description: 'Create flashcards and quiz sets on Quizlet' },
    { id: 'gen_5', title: 'Organise your study space and notes', xp: 15, duration: '5 min', type: 'planning', icon: '🗂️',
      learningUrl: 'https://www.youtube.com/watch?v=qzR62JJCMBQ', description: 'How to organise notes effectively' },
  ],
}

export const TYPE_COLORS = {
  practice: { color: '#4F6EF7', bg: '#EEF2FF' },
  revision:  { color: '#7C3AED', bg: '#F5F3FF' },
  quiz:      { color: '#F97316', bg: '#FFF7ED' },
  code:      { color: '#0EA5E9', bg: '#F0F9FF' },
  writing:   { color: '#16A34A', bg: '#F0FDF4' },
  reading:   { color: '#EC4899', bg: '#FDF2F8' },
  watch:     { color: '#EF4444', bg: '#FEF2F2' },
  activity:  { color: '#8B5CF6', bg: '#F5F3FF' },
  wellness:  { color: '#22C55E', bg: '#F0FDF4' },
  planning:  { color: '#F59E0B', bg: '#FFFBEB' },
  social:    { color: '#14B8A6', bg: '#F0FDFA' },
}

// Task-type rotation for syllabus-generated tasks — reuses TYPE_COLORS keys
// already defined above so styling needs no changes. 'quiz'/'code'/'writing'
// are deliberately left out of this rotation: 'quiz' now means something
// specific (the Daily Task Check, see components/DailyTaskCheckModal.jsx),
// and 'code'/'writing' don't make sense as a generic verb for an arbitrary
// syllabus chapter the way practice/revise/read/watch do.
const SYLLABUS_TASK_TYPES = [
  { type: 'practice', icon: '📝', verb: 'Practice' },
  { type: 'revision',  icon: '🔄', verb: 'Revise' },
  { type: 'reading',   icon: '📖', verb: 'Read up on' },
  { type: 'watch',     icon: '🎬', verb: 'Watch & learn' },
]

function todaysRng() {
  const today = new Date().toDateString()
  let seed = today.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  return () => { seed = (seed * 16807 + 0) % 2147483647; return (seed - 1) / 2147483646 }
}

function taskIdFor(subject, chapter) {
  return `${subject}_${chapter}`.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 48)
}

/**
 * Builds ONE syllabus-grounded task for `subject`, or falls back to a
 * TASK_BANK entry for that subject if the syllabus fetch fails (backend
 * down, board site unscrapeable that day, etc) — never silently blocks
 * daily tasks on a network call succeeding.
 */
async function buildSyllabusTask(fetchSyllabus, board, classLevel, buildResourceLinks, subject, priority, rng) {
  try {
    const syl = await fetchSyllabus(board, classLevel, subject)
    const chapters = (syl?.chapters || []).filter(Boolean)
    if (!chapters.length) throw new Error('no chapters returned')

    const chapter = chapters[Math.floor(rng() * chapters.length)]
    const { type, icon, verb } = SYLLABUS_TASK_TYPES[Math.floor(rng() * SYLLABUS_TASK_TYPES.length)]
    return {
      id: taskIdFor(subject, chapter),
      title: `${verb}: ${chapter}`,
      xp: 20 + Math.round(rng() * 20),
      duration: '15 min',
      type, icon, subject, priority, chapter,
      links: buildResourceLinks(subject, chapter),
      description: `${chapter} (${subject})`,
      syllabusDynamic: !!syl?.dynamic,
    }
  } catch (err) {
    console.warn(`[dailyTasks] syllabus fetch failed for ${subject}, using fallback bank:`, err.message)
    const pool = TASK_BANK[subject]
    if (!pool?.length) return null
    const t = pool[Math.floor(rng() * pool.length)]
    return {
      ...t, subject, priority, chapter: t.title,
      links: [{ label: 'Resource', icon: '🔗', color: '#4F6EF7', url: t.learningUrl }],
    }
  }
}

/**
 * `fetchSyllabus`/`buildResourceLinks` are injected rather than imported
 * directly — this file has no Firestore/fetch dependency of its own
 * anywhere else, and keeping it that way makes the fallback-only path
 * trivially testable without a network mock.
 */
export async function generateDailyTasks(
  board, classLevel, weakSubjects = [], favouriteSubjects = [],
  { fetchSyllabus, buildResourceLinks } = {},
) {
  const rng = todaysRng()
  const tasks = []
  const canFetchSyllabus = !!(board && classLevel && fetchSyllabus && buildResourceLinks)

  const pickGeneral = () => {
    const pool = TASK_BANK.General.filter(t => !tasks.some(x => x.id === t.id))
    if (!pool.length) return null
    const t = pool[Math.floor(rng() * pool.length)]
    return { ...t, subject: 'General', priority: 'low', links: [{ label: 'Resource', icon: '🔗', color: '#4F6EF7', url: t.learningUrl }] }
  }

  // 2 tasks from weak subjects (high priority) — the actual "study the
  // student first" step: these are the subjects THEY told us they're
  // struggling with, so their real syllabus chapters lead.
  for (const subject of weakSubjects.slice(0, 2)) {
    const t = canFetchSyllabus
      ? await buildSyllabusTask(fetchSyllabus, board, classLevel, buildResourceLinks, subject, 'high', rng)
      : null
    if (t) tasks.push(t)
  }

  // 1 from favourite (medium priority), not already covered as weak
  const favs = favouriteSubjects.filter(s => !weakSubjects.includes(s))
  if (favs.length > 0 && canFetchSyllabus) {
    const subject = favs[Math.floor(rng() * favs.length)]
    const t = await buildSyllabusTask(fetchSyllabus, board, classLevel, buildResourceLinks, subject, 'medium', rng)
    if (t) tasks.push(t)
  }

  // 1–2 general tasks (wellness/planning/social — not subject content)
  const gt = pickGeneral()
  if (gt) tasks.push(gt)
  if (tasks.length < 4) {
    const gt2 = pickGeneral()
    if (gt2) tasks.push(gt2)
  }

  // Ensure a minimum of 3 even if every syllabus fetch failed and the
  // student has no weak/favourite subjects set yet.
  while (tasks.length < 3) {
    const gt3 = pickGeneral()
    if (!gt3) break
    tasks.push(gt3)
  }

  return tasks.slice(0, 5)
}
