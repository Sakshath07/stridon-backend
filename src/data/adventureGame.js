// src/data/adventureGame.js — "Mystery at Stridon Academy"
// A short animated adventure replacing the old flat scenario/MCQ list. Four
// mechanics, mixed across 6 scenes: hidden-object search, character
// dialogue choices, a visual ordering puzzle, and a treasure-hunt version of
// the old Knowledge Arena (same underlying subject-calibration questions,
// delivered as chests to open instead of a quiz list). Every scene still
// produces the same signal shape the rest of the app already consumes —
// {interest, skills} for choices/finds, {subject, correct} for chest
// answers — so confidence.js nudging and the results screen need no changes,
// only the front-end presentation layer changed.

export const SCENES = [
  {
    id: 'lab',
    type: 'hidden-object',
    title: 'The Robotics Lab',
    emoji: '🤖',
    intro: "EDU-9, the lab's old helper robot, has powered down. Its toolbox spilled everywhere — find the 4 tools that will actually fix it.",
    background: 'linear-gradient(145deg,#1e293b,#334155)',
    findCount: 4,
    items: [
      { id: 'screwdriver', emoji: '🪛', x: 12, y: 62, useful: true, interest: 'technology', skills: { problem_solving: 80 }, note: 'Exactly the right size for EDU-9\'s panel screws.' },
      { id: 'gear', emoji: '⚙️', x: 78, y: 22, useful: true, interest: 'technology', skills: { analytical: 75 }, note: 'A replacement gear for the stripped one inside.' },
      { id: 'manual', emoji: '📘', x: 55, y: 70, useful: true, interest: 'science', skills: { analytical: 80 }, note: 'The repair manual — reading it first saves hours of guessing.' },
      { id: 'multimeter', emoji: '🔌', x: 30, y: 30, useful: true, interest: 'technology', skills: { problem_solving: 85 }, note: 'Checks exactly where the circuit is broken.' },
      { id: 'flower', emoji: '🌸', x: 65, y: 45, useful: false, note: 'Pretty, but not going to fix a robot.' },
      { id: 'donut', emoji: '🍩', x: 20, y: 80, useful: false, note: 'Someone\'s snack. Not a tool.' },
      { id: 'sock', emoji: '🧦', x: 85, y: 65, useful: false, note: 'Just a stray sock.' },
    ],
  },
  {
    id: 'aanya',
    type: 'character',
    character: { name: 'Aanya', emoji: '😟', color: '#7C3AED' },
    title: "Aanya's Group Project",
    dialogue: "We present tomorrow and two of my teammates won't stop arguing about which idea to go with. I don't know what to do!",
    options: [
      { label: 'Call a quick meeting, hear both sides, and make the final call yourself', interest: 'business', skills: { leadership: 85, communication: 75 }, reaction: '😌 relieved' },
      { label: 'Lay out both approaches side by side and show which one actually works better', interest: 'technology', skills: { analytical: 85, problem_solving: 75 }, reaction: '🤔 thoughtful' },
      { label: 'Talk to each of them privately first to find out what\'s really bothering them', interest: 'social', skills: { communication: 85, leadership: 55 }, reaction: '🥹 touched' },
      { label: 'Suggest blending both ideas into a creative third option', interest: 'arts', skills: { creativity: 85, problem_solving: 70 }, reaction: '✨ excited' },
    ],
  },
  {
    id: 'circuit',
    type: 'order-puzzle',
    title: 'The Circuit Room',
    emoji: '⚡',
    intro: 'The power grid is scrambled. Restore it by tapping the gears from smallest to largest.',
    tileEmoji: '⚙️',
    tileSizes: [18, 26, 34, 42, 50], // px font sizes — the puzzle is purely visual ordering
    skills: { analytical: 85, problem_solving: 85 },
    interest: 'technology',
  },
  {
    id: 'rohan',
    type: 'character',
    character: { name: 'Rohan', emoji: '💰', color: '#F97316' },
    title: "Rohan's ₹10 Lakh Question",
    dialogue: "My uncle said he'd back any business idea I pitch with ₹10 lakh. I have until Friday to decide what to build. What should I do?",
    options: [
      { label: 'Start a tech company solving a problem you\'ve personally run into', interest: 'technology', skills: { analytical: 80, problem_solving: 85, leadership: 65 }, reaction: '💻 focused' },
      { label: 'Open a local business — food, retail, something people need daily', interest: 'business', skills: { leadership: 75, communication: 70 }, reaction: '🏪 energized' },
      { label: 'Start something that tackles a social issue you actually care about', interest: 'social', skills: { communication: 80, leadership: 75, creativity: 55 }, reaction: '🤝 determined' },
      { label: 'Research every option carefully first — money like this deserves a real plan', interest: 'finance', skills: { analytical: 85, problem_solving: 60 }, reaction: '📊 methodical' },
    ],
  },
  {
    id: 'library',
    type: 'treasure-hunt',
    title: 'The Library Vault',
    emoji: '📚',
    intro: 'Six locked chests, each guarding a different subject. Answer the riddle to claim what\'s inside — no penalty for a wrong guess, just try.',
    chests: [
      { id: 'k_math', subject: 'mathematics', emoji: '🔢', question: 'What is 15% of 200?', options: ['20', '30', '35', '15'], correctIndex: 1 },
      { id: 'k_sci', subject: 'science', emoji: '🧪', question: 'Which gas do plants absorb from the air for photosynthesis?', options: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Hydrogen'], correctIndex: 2 },
      { id: 'k_eng', subject: 'english', emoji: '📖', question: 'Which word is a synonym for "abundant"?', options: ['Scarce', 'Plentiful', 'Empty', 'Fragile'], correctIndex: 1 },
      { id: 'k_social', subject: 'social_studies', emoji: '🗺️', question: 'Which of these is a fundamental right in the Indian Constitution?', options: ['Right to Property', 'Right to Equality', 'Right to Free Electricity', 'Right to a Job'], correctIndex: 1 },
      { id: 'k_computer', subject: 'computer', emoji: '💻', question: 'What does "CPU" stand for?', options: ['Central Processing Unit', 'Computer Personal Unit', 'Central Program Utility', 'Core Processing Unit'], correctIndex: 0 },
      { id: 'k_math2', subject: 'mathematics', emoji: '📐', question: 'If x + 5 = 12, what is x?', options: ['5', '6', '7', '8'], correctIndex: 2 },
    ],
  },
  {
    id: 'finale',
    type: 'character',
    character: { name: 'Principal Mehta', emoji: '🎓', color: '#16A34A' },
    title: 'One Last Question',
    dialogue: "You've made it through the whole academy today. Last thing — if I offered you two paths, a safe well-paid one, or a risky one with a much bigger possible payoff, which pulls at you more?",
    options: [
      { label: 'The risky one — I\'d rather swing big and learn from what happens', interest: 'business', skills: { leadership: 80, problem_solving: 65 }, reaction: '🚀 bold' },
      { label: 'The safe one — I\'d rather build steady mastery over time', interest: 'science', skills: { analytical: 70 }, reaction: '🧘 calm' },
      { label: 'Depends — I\'d research both deeply before deciding', interest: 'finance', skills: { analytical: 85, problem_solving: 70 }, reaction: '🔍 careful' },
      { label: 'The risky one, but only for something I actually believe in', interest: 'social', skills: { leadership: 70, communication: 65 }, reaction: '💫 inspired' },
    ],
  },
]

export const ADVENTURE_XP_REWARD = 70

/** Aggregate interest tags across every choice/find into a ranked summary. */
export function summarizeAdventureInterests(signalLog) {
  const counts = {}
  signalLog.forEach(s => { if (s.interest) counts[s.interest] = (counts[s.interest] || 0) + 1 })
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([tag, count]) => ({ tag, count }))
}

/** Merge all skill evidence into one targets object for nudgeSkillsFromScenarios. */
export function mergeAdventureSkills(signalLog) {
  const sums = {}, counts = {}
  signalLog.forEach(s => {
    Object.entries(s.skills || {}).forEach(([skill, val]) => {
      sums[skill] = (sums[skill] || 0) + val
      counts[skill] = (counts[skill] || 0) + 1
    })
  })
  const targets = {}
  Object.keys(sums).forEach(skill => { targets[skill] = Math.round(sums[skill] / counts[skill]) })
  return targets
}

/** Per-subject accuracy (0-100) from the treasure-hunt chest answers. */
export function summarizeChestKnowledge(chestLog) {
  const bySubject = {}
  chestLog.forEach(a => {
    if (!bySubject[a.subject]) bySubject[a.subject] = { correct: 0, total: 0 }
    bySubject[a.subject].total++
    if (a.correct) bySubject[a.subject].correct++
  })
  const scores = {}
  Object.entries(bySubject).forEach(([subj, { correct, total }]) => { scores[subj] = Math.round((correct / total) * 100) })
  return scores
}
