// src/data/achievements.js
// Every achievement a student can unlock. `check(data)` receives a snapshot
// built by AchievementsContext — { streakData, xp, level, testResults,
// exploredCareersCount, totalCareersCount } — and returns whether it's
// currently satisfied. Streak achievements read `longestStreak` (not the
// live `streak`) so they stay permanently earned even after a streak later
// breaks — you don't lose a badge you already earned.

function avgOf(results, field) {
  if (!results?.length) return 0
  return Math.round(results.reduce((a, r) => a + (r[field] || 0), 0) / results.length)
}

function hasMasteredSubject(results) {
  if (!results?.length) return false
  const bySubject = {}
  results.forEach(r => { (bySubject[r.subjectId] ||= []).push(r.percentage || 0) })
  return Object.values(bySubject).some(scores =>
    scores.length >= 3 && scores.reduce((a, b) => a + b, 0) / scores.length >= 75
  )
}

export const ACHIEVEMENTS = [
  // ── Consistency (streaks) ──────────────────────────────────────────────
  { id: 'streak_3',   category: 'Consistency', icon: '🔥', title: 'Warming Up',       desc: 'Reach a 3-day streak',   check: d => (d.streakData?.longestStreak || 0) >= 3 },
  { id: 'streak_7',   category: 'Consistency', icon: '🔥', title: 'One Week Strong',  desc: 'Reach a 7-day streak',   check: d => (d.streakData?.longestStreak || 0) >= 7 },
  { id: 'streak_14',  category: 'Consistency', icon: '🔥', title: 'Two-Week Habit',   desc: 'Reach a 14-day streak',  check: d => (d.streakData?.longestStreak || 0) >= 14 },
  { id: 'streak_30',  category: 'Consistency', icon: '🔥', title: 'Monthly Momentum', desc: 'Reach a 30-day streak',  check: d => (d.streakData?.longestStreak || 0) >= 30 },
  { id: 'streak_100', category: 'Consistency', icon: '🔥', title: 'Unstoppable',      desc: 'Reach a 100-day streak', check: d => (d.streakData?.longestStreak || 0) >= 100 },

  // ── Tasks ───────────────────────────────────────────────────────────────
  { id: 'tasks_10',  category: 'Tasks', icon: '✅', title: 'Getting Things Done', desc: 'Complete 10 daily tasks',  check: d => (d.streakData?.totalTasksCompleted || 0) >= 10 },
  { id: 'tasks_50',  category: 'Tasks', icon: '✅', title: 'Task Machine',        desc: 'Complete 50 daily tasks',  check: d => (d.streakData?.totalTasksCompleted || 0) >= 50 },
  { id: 'tasks_100', category: 'Tasks', icon: '✅', title: 'Century Club',        desc: 'Complete 100 daily tasks', check: d => (d.streakData?.totalTasksCompleted || 0) >= 100 },

  // ── Growth (XP levels) ─────────────────────────────────────────────────
  { id: 'level_2', category: 'Growth', icon: '🌿', title: 'Explorer', desc: 'Reach Level 2',           check: d => (d.level?.level || 1) >= 2 },
  { id: 'level_3', category: 'Growth', icon: '📚', title: 'Learner',  desc: 'Reach Level 3',           check: d => (d.level?.level || 1) >= 3 },
  { id: 'level_4', category: 'Growth', icon: '🎓', title: 'Scholar',  desc: 'Reach Level 4',           check: d => (d.level?.level || 1) >= 4 },
  { id: 'level_5', category: 'Growth', icon: '⭐', title: 'Achiever', desc: 'Reach Level 5',           check: d => (d.level?.level || 1) >= 5 },
  { id: 'level_6', category: 'Growth', icon: '🏆', title: 'Expert',   desc: 'Reach Level 6',           check: d => (d.level?.level || 1) >= 6 },
  { id: 'level_7', category: 'Growth', icon: '👑', title: 'Master',   desc: 'Reach Level 7 — the top', check: d => (d.level?.level || 1) >= 7 },

  // ── Tests ───────────────────────────────────────────────────────────────
  { id: 'first_test',      category: 'Tests', icon: '🎯', title: 'First Steps',    desc: 'Complete your first test',                  check: d => (d.testResults?.length || 0) >= 1 },
  { id: 'tests_10',        category: 'Tests', icon: '🎯', title: 'Test Veteran',   desc: 'Complete 10 tests',                         check: d => (d.testResults?.length || 0) >= 10 },
  { id: 'tests_25',        category: 'Tests', icon: '🎯', title: 'Test Master',    desc: 'Complete 25 tests',                         check: d => (d.testResults?.length || 0) >= 25 },
  { id: 'perfect_score',   category: 'Tests', icon: '💯', title: 'Perfect Score',  desc: 'Score 100% on a test',                      check: d => (d.testResults || []).some(r => r.percentage === 100) },
  { id: 'high_engagement', category: 'Tests', icon: '🧠', title: 'Locked In',      desc: 'Average 80+ engagement across 5+ tests',    check: d => (d.testResults?.length || 0) >= 5 && avgOf(d.testResults, 'engagementScore') >= 80 },
  { id: 'subject_master',  category: 'Tests', icon: '🥇', title: 'Subject Master', desc: 'Average 75%+ in one subject across 3+ tries', check: d => hasMasteredSubject(d.testResults) },

  // ── Exploration (career constellation) ─────────────────────────────────
  { id: 'careers_5',   category: 'Exploration', icon: '🌌', title: 'Career Curious',  desc: 'Explore 5 careers in the 3D map', check: d => (d.exploredCareersCount || 0) >= 5 },
  { id: 'careers_10',  category: 'Exploration', icon: '🌌', title: 'Career Explorer', desc: 'Explore 10 careers',              check: d => (d.exploredCareersCount || 0) >= 10 },
  { id: 'careers_all', category: 'Exploration', icon: '🌠', title: 'Galaxy Mapped',   desc: 'Explore every career in the constellation', check: d => (d.exploredCareersCount || 0) > 0 && d.exploredCareersCount >= (d.totalCareersCount || Infinity) },
]
