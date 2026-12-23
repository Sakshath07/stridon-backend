// src/context/StreakContext.jsx
// Manages daily streaks, XP, task completion — all persisted in Firestore

import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from './AuthContext'
import { generateDailyTasks } from '../data/dailyTasks'
import { fetchSyllabus } from '../lib/dynamicQuestions'
import { buildResourceLinks } from '../lib/resourceLinks'

const StreakCtx = createContext(null)

export function StreakProvider({ children }) {
  const { user, userProfile } = useAuth()
  const [streakData, setStreakData] = useState(null)
  const [dailyTasks, setDailyTasks] = useState([])
  const [loading, setLoading] = useState(true)

  const todayKey = new Date().toISOString().slice(0, 10) // YYYY-MM-DD

  const loadStreak = useCallback(async () => {
    if (!user) { setLoading(false); return }
    try {
      const ref  = doc(db, 'streaks', user.uid)
      const snap = await getDoc(ref)
      const data = snap.exists() ? snap.data() : null

      let streak = data?.streak || 0
      let longestStreak = data?.longestStreak || 0
      let lastActiveDate = data?.lastActiveDate || null
      let totalXP = data?.totalXP || 0
      let completedDays = data?.completedDays || []
      let totalTasksCompleted = data?.totalTasksCompleted || 0

      // Check if streak should continue or reset
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      const yesterdayKey = yesterday.toISOString().slice(0, 10)

      if (lastActiveDate && lastActiveDate !== todayKey && lastActiveDate !== yesterdayKey) {
        streak = 0 // streak broken
      }

      // Load today's tasks (from Firestore or generate fresh)
      const taskRef  = doc(db, 'dailyTasks', user.uid)
      const taskSnap = await getDoc(taskRef)
      let tasks = []

      if (taskSnap.exists() && taskSnap.data().date === todayKey) {
        tasks = taskSnap.data().tasks
      } else {
        // Generate new tasks for today — syllabus-grounded per the
        // student's real board/class where possible (see dailyTasks.js)
        const generated = await generateDailyTasks(
          userProfile?.board, userProfile?.class,
          userProfile?.weakSubjects || [],
          userProfile?.favouriteSubjects || [],
          { fetchSyllabus, buildResourceLinks },
        )
        tasks = generated.map(t => ({ ...t, completed: false, completedAt: null }))

        await setDoc(taskRef, { date: todayKey, tasks, uid: user.uid, updatedAt: serverTimestamp() })
      }

      setStreakData({ streak, longestStreak, totalXP, lastActiveDate, completedDays, totalTasksCompleted })
      setDailyTasks(tasks)
    } catch (err) {
      console.error('loadStreak error:', err)
    } finally {
      setLoading(false)
    }
  }, [user, userProfile])

  useEffect(() => { loadStreak() }, [loadStreak])

  // ── Complete a task ──────────────────────────────────────────────────────
  // `meta` (from TaskTimer.jsx's focus-lock — see Phase C) carries whether
  // the student left the tab beyond the one expected transition of opening
  // the resource itself. Recorded alongside completion, never blocking it.
  async function completeTask(taskId, meta = {}) {
    if (!user) return
    const updated = dailyTasks.map(t =>
      t.id === taskId ? { ...t, completed: true, completedAt: new Date().toISOString(), distracted: !!meta.distracted, violations: meta.violations || 0 } : t
    )
    setDailyTasks(updated)

    const completedTask = updated.find(t => t.id === taskId)
    const earnedXP = completedTask?.xp || 0
    const allDone  = updated.every(t => t.completed)

    // Update streak if all tasks done today
    let newStreak = streakData?.streak || 0
    let newLongest = streakData?.longestStreak || 0
    let completedDays = streakData?.completedDays || []

    if (allDone && !completedDays.includes(todayKey)) {
      newStreak = newStreak + 1
      newLongest = Math.max(newStreak, newLongest)
      completedDays = [...completedDays.slice(-29), todayKey]
    }

    const newXP = (streakData?.totalXP || 0) + earnedXP
    const newTotalTasks = (streakData?.totalTasksCompleted || 0) + 1
    const newStreakData = {
      streak: newStreak,
      longestStreak: newLongest,
      totalXP: newXP,
      lastActiveDate: todayKey,
      completedDays,
      totalTasksCompleted: newTotalTasks,
      updatedAt: serverTimestamp(),
    }

    setStreakData(newStreakData)

    try {
      await setDoc(doc(db, 'streaks', user.uid), newStreakData, { merge: true })
      await setDoc(doc(db, 'dailyTasks', user.uid), {
        date: todayKey, tasks: updated, uid: user.uid, updatedAt: serverTimestamp()
      }, { merge: true })
    } catch (err) { console.error('completeTask save error:', err) }
  }

  // Awards XP outside the daily-task flow (e.g. finishing the Scenario
  // Challenge game) — completeTask() above is tightly coupled to a specific
  // task's completion/streak bookkeeping, so a bare XP bump needed its own
  // path rather than being shoehorned through that one.
  async function awardBonusXP(amount) {
    if (!user || !amount) return
    const newXP = (streakData?.totalXP || 0) + amount
    const newStreakData = { ...(streakData || {}), totalXP: newXP, updatedAt: serverTimestamp() }
    setStreakData(newStreakData)
    try {
      await setDoc(doc(db, 'streaks', user.uid), { totalXP: newXP, updatedAt: serverTimestamp() }, { merge: true })
    } catch (err) { console.error('awardBonusXP save error:', err) }
  }

  // ── XP Level calculation ─────────────────────────────────────────────────
  function getLevel(xp = 0) {
    if (xp < 100)  return { level: 1, title: 'Beginner',    next: 100,  color: '#9CA3AF' }
    if (xp < 300)  return { level: 2, title: 'Explorer',    next: 300,  color: '#22C55E' }
    if (xp < 600)  return { level: 3, title: 'Learner',     next: 600,  color: '#4F6EF7' }
    if (xp < 1000) return { level: 4, title: 'Scholar',     next: 1000, color: '#7C3AED' }
    if (xp < 1500) return { level: 5, title: 'Achiever',    next: 1500, color: '#F97316' }
    if (xp < 2200) return { level: 6, title: 'Expert',      next: 2200, color: '#EF4444' }
    return { level: 7,                title: 'Master',      next: 9999, color: '#F59E0B' }
  }

  const xp    = streakData?.totalXP || 0
  const level = getLevel(xp)

  return (
    <StreakCtx.Provider value={{
      streakData, dailyTasks, loading,
      completeTask, awardBonusXP, getLevel, xp, level,
      todayKey,
      completedToday: streakData?.completedDays?.includes(todayKey),
      refresh: loadStreak,
    }}>
      {children}
    </StreakCtx.Provider>
  )
}

export function useStreak() {
  const ctx = useContext(StreakCtx)
  if (!ctx) throw new Error('useStreak must be used inside StreakProvider')
  return ctx
}
