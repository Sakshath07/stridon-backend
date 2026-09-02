// src/components/StreakReminderManager.jsx
// Renders nothing — mounted once at the app shell (inside StreakProvider)
// so the opt-in evening reminder can fire no matter which page the student
// is actually on, not just while Dashboard happens to be mounted.
import { useEffect } from 'react'
import { useStreak } from '../context/StreakContext'
import { getReminderPref, hasNotifiedToday, markNotifiedToday } from '../lib/streakReminder'

const CHECK_INTERVAL_MS = 15 * 60 * 1000 // 15 min — cheap enough to just poll

export default function StreakReminderManager() {
  const { streakData, dailyTasks } = useStreak()

  useEffect(() => {
    function check() {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
      if (!getReminderPref() || hasNotifiedToday()) return
      const hour = new Date().getHours()
      const remaining = dailyTasks.filter(t => !t.completed).length
      const streak = streakData?.streak || 0
      if (hour < 18 || remaining === 0 || streak === 0) return

      new Notification('Your streak is at risk 🔥', {
        body: `${remaining} task${remaining !== 1 ? 's' : ''} left to keep your ${streak}-day STRIDON streak alive today.`,
        icon: '/icons/icon-192.png',
        tag: 'stridon-streak-risk', // replaces any earlier one instead of stacking
      })
      markNotifiedToday()
    }

    check() // also check immediately on mount/data-change, not just on the interval
    const id = setInterval(check, CHECK_INTERVAL_MS)
    return () => clearInterval(id)
  }, [streakData, dailyTasks])

  return null
}
