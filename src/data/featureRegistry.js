// src/data/featureRegistry.js — single source of truth for every
// student-facing feature: its route, icon, description, and the phrases
// someone might say/type to reach it. Powers three things that all needed
// this same list and would otherwise drift out of sync:
//   1. GlobalAssistant's searchable launcher grid (discoverability)
//   2. Voice/text command navigation ("open my progress", "hey stridon
//      take me to career twin")
//   3. Anywhere else that wants a canonical "what can STRIDON do" list
export const FEATURES = [
  { id: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: '🏠', color: '#4F6EF7', desc: 'Your home base — overview, streaks, quick actions', keywords: ['home', 'dashboard', 'main'] },
  { id: 'tests', label: 'Take a Test', path: '/tests', icon: '◈', color: '#4F6EF7', desc: 'Adaptive subject MCQs with engagement tracking', keywords: ['test', 'quiz', 'exam', 'mcq'] },
  { id: 'learn', label: 'Chapter Tutor', path: '/learn', icon: '📖', color: '#0EA5E9', desc: 'AI explains any chapter + doubt-clearing chat', keywords: ['learn', 'chapter', 'tutor', 'explain', 'doubt', 'study concept'] },
  { id: 'insights', label: 'AI Insights', path: '/stream-explanation', icon: '✨', color: '#EC4899', desc: 'Your stream recommendation, explained', keywords: ['stream', 'recommendation', 'result', 'insights', 'why', 'explanation', 'xai'] },
  { id: 'career-twin', label: 'Career Twin', path: '/career-twin', icon: '🧬', color: '#0EA5E9', desc: 'Your unified profile — stream, skills, history', keywords: ['career twin', 'twin', 'profile summary', 'digital twin'] },
  { id: 'progress', label: 'Progress', path: '/progress', icon: '📈', color: '#4F6EF7', desc: 'Score trends, subject mastery, skill gaps', keywords: ['progress', 'scores', 'trend', 'skills', 'skill gap', 'mastery'] },
  { id: 'guidance', label: 'AI Mentor', path: '/guidance', icon: '🤖', color: '#F97316', desc: 'Chat about anything — career, study, life, voice + multilingual', keywords: ['mentor', 'chat', 'ask', 'counselor', 'counsellor', 'talk'] },
  { id: 'scenario', label: 'Scenario Challenge', path: '/scenario-challenge', icon: '🎮', color: '#7C3AED', desc: 'A gamified way to discover your instincts', keywords: ['game', 'scenario', 'challenge', 'play'] },
  { id: 'plan', label: 'Study Plan', path: '/plan', icon: '📅', color: '#16A34A', desc: 'AI-generated weekly study schedule', keywords: ['study plan', 'schedule', 'planner', 'timetable'] },
  { id: 'achievements', label: 'Achievements', path: '/achievements', icon: '🏆', color: '#F59E0B', desc: 'Badges, streaks, and milestones', keywords: ['achievements', 'badges', 'streak', 'rewards'] },
  { id: 'profile', label: 'Profile', path: '/profile', icon: '👤', color: '#4F6EF7', desc: 'Your details, family code, and classroom', keywords: ['profile', 'account', 'settings', 'family code', 'classroom', 'join class'] },
]

export function findFeatureByQuery(text) {
  const q = (text || '').toLowerCase()
  if (!q.trim()) return null
  // Exact/substring label match first, then keyword match
  const byLabel = FEATURES.find(f => q.includes(f.label.toLowerCase()))
  if (byLabel) return byLabel
  return FEATURES.find(f => f.keywords.some(k => q.includes(k))) || null
}
