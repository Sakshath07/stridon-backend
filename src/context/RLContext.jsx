// src/context/RLContext.jsx
// Phase 7: Q-Learning Reinforcement Learning engine
// State: (subjectId, performanceBucket, engagementBucket)
// Actions: adjust_difficulty_up | adjust_difficulty_down | maintain | suggest_break | suggest_review
// Reward: score improvement + engagement improvement
// Q-table stored in Firestore as rl_state/{uid}

import { createContext, useContext, useState, useCallback } from 'react'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from './AuthContext'

const RLCtx = createContext(null)

// ── Hyperparameters ───────────────────────────────────────────────────────
const ALPHA   = 0.3    // learning rate
const GAMMA   = 0.8    // discount factor
const EPSILON_START = 0.4 // initial exploration rate
const EPSILON_MIN   = 0.05 // minimum exploration
const EPSILON_DECAY = 0.95 // decay per update

const ACTIONS = ['increase_difficulty', 'decrease_difficulty', 'maintain_difficulty', 'suggest_break', 'suggest_review']

// ── State encoding ────────────────────────────────────────────────────────
// Performance bucket: low(<50) | medium(50-74) | high(≥75)
// Engagement bucket: low(<40)  | medium(40-69) | high(≥70)

function getPerformanceBucket(score) {
  if (score === null || score === undefined) return 'unknown'
  if (score < 50) return 'low'
  if (score < 75) return 'medium'
  return 'high'
}

function getEngagementBucket(eng) {
  if (eng === null || eng === undefined) return 'unknown'
  if (eng < 40) return 'low'
  if (eng < 70) return 'medium'
  return 'high'
}

function stateKey(subjectId, perfBucket, engBucket) {
  return `${subjectId}__${perfBucket}__${engBucket}`
}

// ── Reward function ───────────────────────────────────────────────────────
// Reward = score_delta * 0.6 + engagement_delta * 0.4
// Negative reward if score or engagement dropped significantly

function computeReward(prevScore, newScore, prevEng, newEng) {
  const scoreDelta = (newScore - (prevScore || newScore)) / 100
  const engDelta   = ((newEng || 0) - (prevEng || 0)) / 100

  let reward = scoreDelta * 0.6 + engDelta * 0.4

  // Bonus for high absolute score
  if (newScore >= 80) reward += 0.2
  if (newScore >= 90) reward += 0.3

  // Penalty for very low engagement
  if ((newEng || 50) < 30) reward -= 0.1

  return Math.max(-1, Math.min(1, reward))
}

// ── Action to difficulty mapping ──────────────────────────────────────────
const ACTION_EFFECTS = {
  increase_difficulty:   { note: 'You are ready for harder questions — challenge mode activated!', icon: '⬆️' },
  decrease_difficulty:   { note: 'Switching to foundational questions to build your confidence.', icon: '⬇️' },
  maintain_difficulty:   { note: 'Current difficulty level is working well — staying the course.', icon: '➡️' },
  suggest_break:         { note: 'Your engagement signals suggest a short break would help.', icon: '☕' },
  suggest_review:        { note: 'Reviewing previous concepts before advancing is recommended.', icon: '🔄' },
}

export function RLProvider({ children }) {
  const { user } = useAuth()
  const [rlState, setRLState] = useState(null)

  // ── Load Q-table from Firestore ──────────────────────────────────────
  async function loadRLState() {
    if (!user) return null
    try {
      const snap = await getDoc(doc(db, 'rl_state', user.uid))
      if (snap.exists()) {
        setRLState(snap.data())
        return snap.data()
      }
      return null
    } catch (err) {
      console.warn('[RL] loadRLState error:', err.code)
      return null
    }
  }

  // ── Choose action using ε-greedy policy ─────────────────────────────
  function chooseAction(qTable, state, epsilon) {
    // Exploration: random action
    if (Math.random() < epsilon) {
      return ACTIONS[Math.floor(Math.random() * ACTIONS.length)]
    }
    // Exploitation: best known action
    const stateQ = qTable[state] || {}
    const best = ACTIONS.reduce((bestA, a) => {
      return (stateQ[a] || 0) > (stateQ[bestA] || 0) ? a : bestA
    }, ACTIONS[0])
    return best
  }

  // ── Update Q-table after a test ──────────────────────────────────────
  const updateAfterTest = useCallback(async (subjectId, prevScore, newScore, prevEng, newEng) => {
    if (!user) return null

    const currentState = stateKey(
      subjectId,
      getPerformanceBucket(prevScore),
      getEngagementBucket(prevEng)
    )
    const nextState = stateKey(
      subjectId,
      getPerformanceBucket(newScore),
      getEngagementBucket(newEng)
    )

    // Load existing Q-table or init
    let loaded = rlState
    if (!loaded) loaded = await loadRLState()

    const qTable  = loaded?.qTable  || {}
    const epsilon = loaded?.epsilon || EPSILON_START
    const episode = (loaded?.episode || 0) + 1

    // Chose action for current state (what we recommended)
    const action = chooseAction(qTable, currentState, epsilon)
    const reward = computeReward(prevScore, newScore, prevEng, newEng)

    // Q-update: Q(s,a) ← Q(s,a) + α [r + γ max_a' Q(s',a') - Q(s,a)]
    const currentQ  = (qTable[currentState]?.[action]) || 0
    const nextStateQ = qTable[nextState] || {}
    const maxNextQ   = Math.max(...ACTIONS.map(a => nextStateQ[a] || 0))
    const newQ       = currentQ + ALPHA * (reward + GAMMA * maxNextQ - currentQ)

    const updatedTable = {
      ...qTable,
      [currentState]: {
        ...(qTable[currentState] || {}),
        [action]: newQ,
      },
    }

    const newEpsilon = Math.max(EPSILON_MIN, epsilon * EPSILON_DECAY)

    const updatedState = {
      qTable:   updatedTable,
      epsilon:  newEpsilon,
      episode,
      lastUpdate: new Date().toISOString(),
      lastAction: action,
      lastReward: reward,
      lastState:  currentState,
      nextState,
      subjectHistory: {
        ...(loaded?.subjectHistory || {}),
        [subjectId]: {
          lastScore:      newScore,
          lastEngagement: newEng,
          lastAction:     action,
          recommendation: ACTION_EFFECTS[action],
          updatedAt:      new Date().toISOString(),
        },
      },
    }

    setRLState(updatedState)

    // Save to Firestore
    try {
      await setDoc(doc(db, 'rl_state', user.uid), { ...updatedState, updatedAt: serverTimestamp() }, { merge: true })
      console.log('[RL] Q-table updated. Episode:', episode, 'Action:', action, 'Reward:', reward.toFixed(3))
    } catch (err) {
      console.warn('[RL] Save error:', err.code, err.message)
    }

    return { action, reward, recommendation: ACTION_EFFECTS[action], newEpsilon }
  }, [user, rlState])

  // ── Get recommendation for a subject ─────────────────────────────────
  const getRecommendation = useCallback((subjectId, lastScore, lastEng) => {
    if (!rlState?.qTable) return null
    const state  = stateKey(subjectId, getPerformanceBucket(lastScore), getEngagementBucket(lastEng))
    const action = chooseAction(rlState.qTable, state, rlState.epsilon || EPSILON_START)
    return { action, ...ACTION_EFFECTS[action] }
  }, [rlState])

  // ── Get subject history ───────────────────────────────────────────────
  const getSubjectRLData = useCallback((subjectId) => {
    return rlState?.subjectHistory?.[subjectId] || null
  }, [rlState])

  return (
    <RLCtx.Provider value={{
      rlState, loadRLState, updateAfterTest,
      getRecommendation, getSubjectRLData,
      episode: rlState?.episode || 0,
      epsilon: rlState?.epsilon || EPSILON_START,
    }}>
      {children}
    </RLCtx.Provider>
  )
}

export function useRL() {
  const ctx = useContext(RLCtx)
  if (!ctx) throw new Error('useRL must be inside RLProvider')
  return ctx
}
