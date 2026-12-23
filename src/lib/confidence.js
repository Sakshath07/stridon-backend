// src/lib/confidence.js — Phase D of the "syllabus + adaptive tests" build.
// A two-axis confidence/mastery score, per the user's explicit scope answer:
// (1) academic SUBJECTS, and (2) the soft-skill "personality development"
// scores already computed at questionnaire time (analytical/creativity/
// leadership/communication/problem_solving — see computeMLFeatures in
// data/questionnaire.js, already shown in Admin's cognitive profile card).
// Nothing like this existed before this build — no per-subject or per-skill
// mastery score was ever persisted anywhere in the app.
//
// Subjects seed lazily at 50 (neutral — "no data yet") the first time
// they're touched, rather than requiring a fixed subject list up front,
// since which subjects exist varies by board. Skills seed once, at
// questionnaire completion, from the real 1–5 scores already computed
// (see seedSkillsFromFeatures, called from Questionnaire.jsx).
//
// Update rule (see updateFromDailyCheck): a proportional nudge toward
// demonstrated quiz performance — `new = old + 0.3 * (quizScore - old)`,
// clamped 0–100. Bounded and self-explaining: score above your current
// confidence pulls it up toward that score; below pulls it down. Doesn't
// overreact to any single quiz.

import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'

const NUDGE_RATE = 0.3
const NEUTRAL = 50

// Heuristic, not a validated instrument — same honest framing already used
// for computePersonality's OCEAN→archetype bridge in data/questionnaire.js.
// 'leadership' has no natural mapping from any current daily-task type, so
// it's left out here on purpose rather than forced onto something that
// doesn't actually measure it — it stays at its questionnaire-seeded value
// until a future task type genuinely calls for it.
export const TASK_TYPE_TO_SKILL = {
  practice: 'analytical',
  quiz: 'analytical',
  revision: 'analytical',
  activity: 'creativity',
  code: 'creativity',
  reading: 'communication',
  writing: 'communication',
}

function clamp(v) { return Math.max(0, Math.min(100, Math.round(v))) }
function nudge(old, target) { return clamp((old ?? NEUTRAL) + NUDGE_RATE * (target - (old ?? NEUTRAL))) }

/** Called once at questionnaire completion — see Questionnaire.jsx's submit(). */
export async function seedSkillsFromFeatures(uid, mlFeatures) {
  const toPct = (v) => clamp(((v || 3) / 5) * 100) // scores are 1–5
  const skills = {
    analytical: toPct(mlFeatures.analytical_score),
    creativity: toPct(mlFeatures.creativity_score),
    leadership: toPct(mlFeatures.leadership_score),
    communication: toPct(mlFeatures.communication_score),
    problem_solving: toPct(mlFeatures.problem_solving_score),
  }
  try {
    await setDoc(doc(db, 'confidence', uid), { skills, updatedAt: serverTimestamp() }, { merge: true })
  } catch (err) {
    console.warn('[confidence] could not seed skills:', err.message)
  }
  return skills
}

export async function getConfidence(uid) {
  try {
    const snap = await getDoc(doc(db, 'confidence', uid))
    return snap.exists() ? snap.data() : { subjects: {}, skills: {} }
  } catch {
    return { subjects: {}, skills: {} }
  }
}

export function subscribeConfidence(uid, callback, onError) {
  return onSnapshot(doc(db, 'confidence', uid),
    snap => callback(snap.exists() ? snap.data() : { subjects: {}, skills: {} }),
    err => onError?.(err))
}

/**
 * `results` is one entry per source task in the Daily Task Check:
 * `{ subject, taskType, scorePercent }` — scorePercent is that task's slice
 * of the quiz (its own questions only), not the whole quiz's overall score,
 * so a student's confidence only moves for what they actually demonstrated
 * on THAT subject/skill, not blended across everything.
 */
/**
 * Nudges skills directly toward evidence-implied target scores — used by the
 * Scenario Challenge game (see data/scenarioChallenge.js), which produces
 * skill signals from narrative choices rather than from a quiz taskType, so
 * it can't route through TASK_TYPE_TO_SKILL/updateFromDailyCheck above.
 * `targets` is e.g. { leadership: 85, analytical: 40 } — the implied score
 * for each skill this choice provided evidence about; unmentioned skills are
 * left untouched.
 */
export async function nudgeSkillsFromScenarios(uid, targets) {
  const current = await getConfidence(uid)
  const skills = { ...current.skills }
  for (const [skill, target] of Object.entries(targets)) {
    skills[skill] = nudge(skills[skill], target)
  }
  try {
    await setDoc(doc(db, 'confidence', uid), { skills, updatedAt: serverTimestamp() }, { merge: true })
  } catch (err) {
    console.warn('[confidence] could not save scenario nudge:', err.message)
  }
  return skills
}

/**
 * Nudges subject scores from the Knowledge Arena round of the Scenario
 * Challenge game (see data/scenarioChallenge.js's summarizeKnowledge) — a
 * fast baseline calibration, not a real test, so it nudges gently just like
 * updateFromDailyCheck does rather than overwriting outright.
 */
export async function nudgeSubjectsFromKnowledgeCheck(uid, subjectScores) {
  const current = await getConfidence(uid)
  const subjects = { ...current.subjects }
  for (const [subject, score] of Object.entries(subjectScores)) {
    subjects[subject] = nudge(subjects[subject], score)
  }
  try {
    await setDoc(doc(db, 'confidence', uid), { subjects, updatedAt: serverTimestamp() }, { merge: true })
  } catch (err) {
    console.warn('[confidence] could not save knowledge-check nudge:', err.message)
  }
  return subjects
}

export async function updateFromDailyCheck(uid, results) {
  const current = await getConfidence(uid)
  const subjects = { ...current.subjects }
  const skills = { ...current.skills }

  for (const { subject, taskType, scorePercent } of results) {
    if (subject) subjects[subject] = nudge(subjects[subject], scorePercent)
    const skill = TASK_TYPE_TO_SKILL[taskType]
    if (skill) skills[skill] = nudge(skills[skill], scorePercent)
  }

  try {
    await setDoc(doc(db, 'confidence', uid), { subjects, skills, updatedAt: serverTimestamp() }, { merge: true })
  } catch (err) {
    console.warn('[confidence] could not save update:', err.message)
  }
  return { subjects, skills }
}
