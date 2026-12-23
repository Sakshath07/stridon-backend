// src/lib/scenarioResults.js — persistence for the Scenario Challenge game
// (see data/scenarioChallenge.js, pages/ScenarioChallenge.jsx). Stores the
// latest run's summary so Career Twin can show it as a supplementary signal.
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'

export async function saveScenarioResult(uid, { interestSummary, skillTargets }) {
  if (!uid) return
  try {
    await setDoc(doc(db, 'scenarioChallenge', uid), {
      interestSummary, skillTargets, completedAt: new Date().toISOString(), updatedAt: serverTimestamp(),
    }, { merge: true })
  } catch (err) {
    console.warn('[scenarioResults] could not save:', err.message)
  }
}

export async function getScenarioResult(uid) {
  if (!uid) return null
  try {
    const snap = await getDoc(doc(db, 'scenarioChallenge', uid))
    return snap.exists() ? snap.data() : null
  } catch {
    return null
  }
}
