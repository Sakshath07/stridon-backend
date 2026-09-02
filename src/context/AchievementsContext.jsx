// src/context/AchievementsContext.jsx
// Recomputes which achievements are satisfied whenever the underlying data
// (streak/XP/tests) changes, persists newly-unlocked ones to Firestore so
// they stay earned forever, and exposes `newlyUnlocked` for AchievementToast
// to celebrate exactly once per unlock (not on every reload).
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from './AuthContext'
import { useStreak } from './StreakContext'
import { useTestResults } from './TestResultsContext'
import { ACHIEVEMENTS } from '../data/achievements'
import { getExploredCareersCount } from '../lib/careerExploration'
import { CAREERS } from '../data/careerData'

const AchievementsCtx = createContext(null)

const TOTAL_CAREERS = Object.keys(CAREERS).length

export function AchievementsProvider({ children }) {
  const { user } = useAuth()
  const { streakData, xp, level } = useStreak()
  const { results: testResults } = useTestResults()
  const [unlockedIds, setUnlockedIds] = useState([])
  const [newlyUnlocked, setNewlyUnlocked] = useState([])
  const loadedRef = useRef(false)

  useEffect(() => {
    loadedRef.current = false
    if (!user) { setUnlockedIds([]); return }
    getDoc(doc(db, 'achievements', user.uid))
      .then(snap => setUnlockedIds(snap.exists() ? (snap.data().unlockedIds || []) : []))
      .catch(() => setUnlockedIds([]))
      .finally(() => { loadedRef.current = true })
  }, [user])

  useEffect(() => {
    // Wait for the initial Firestore read so a fresh page load doesn't
    // treat "haven't fetched unlockedIds yet" as "everything is new."
    if (!user || !loadedRef.current) return

    const data = {
      streakData, xp, level, testResults,
      exploredCareersCount: getExploredCareersCount(),
      totalCareersCount: TOTAL_CAREERS,
    }
    const satisfied = ACHIEVEMENTS.filter(a => {
      try { return a.check(data) } catch { return false }
    }).map(a => a.id)

    const fresh = satisfied.filter(id => !unlockedIds.includes(id))
    if (fresh.length === 0) return

    const merged = [...unlockedIds, ...fresh]
    setUnlockedIds(merged)
    setNewlyUnlocked(prev => [...prev, ...fresh])
    setDoc(doc(db, 'achievements', user.uid), { unlockedIds: merged, updatedAt: serverTimestamp() }, { merge: true })
      .catch(err => console.error('achievements save error:', err))
    // unlockedIds intentionally excluded — this effect both reads and
    // writes it, and re-running only on the real inputs (streak/xp/tests)
    // avoids an infinite loop from including its own output as a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, streakData, xp, level, testResults])

  // Recheck when the student returns to a tab that could've changed
  // exploredCareersCount (which lives in localStorage, not React state, so
  // nothing above naturally re-triggers this effect when it changes).
  useEffect(() => {
    function onFocus() {
      if (!user || !loadedRef.current) return
      const count = getExploredCareersCount()
      const satisfied = ACHIEVEMENTS.filter(a => {
        try { return a.check({ streakData, xp, level, testResults, exploredCareersCount: count, totalCareersCount: TOTAL_CAREERS }) }
        catch { return false }
      }).map(a => a.id)
      const fresh = satisfied.filter(id => !unlockedIds.includes(id))
      if (fresh.length === 0) return
      const merged = [...unlockedIds, ...fresh]
      setUnlockedIds(merged)
      setNewlyUnlocked(prev => [...prev, ...fresh])
      setDoc(doc(db, 'achievements', user.uid), { unlockedIds: merged, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {})
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [user, streakData, xp, level, testResults, unlockedIds])

  function clearNewlyUnlocked() { setNewlyUnlocked([]) }

  return (
    <AchievementsCtx.Provider value={{ unlockedIds, newlyUnlocked, clearNewlyUnlocked, achievements: ACHIEVEMENTS }}>
      {children}
    </AchievementsCtx.Provider>
  )
}

export function useAchievements() {
  const ctx = useContext(AchievementsCtx)
  if (!ctx) throw new Error('useAchievements must be used inside AchievementsProvider')
  return ctx
}
