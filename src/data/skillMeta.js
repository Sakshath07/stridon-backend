// src/data/skillMeta.js — shared metadata for the 5 soft skills tracked in
// lib/confidence.js. Split out so both Progress.jsx's Skill Gap tab and
// pages/CareerTwin.jsx's skill snapshot render identical labels/colors
// instead of two copies silently drifting apart.
export const SKILL_META = {
  analytical:      { label: 'Analytical Thinking', icon: '🔬', color: '#4F6EF7' },
  creativity:      { label: 'Creativity',          icon: '🎨', color: '#EC4899' },
  leadership:      { label: 'Leadership',          icon: '🎯', color: '#F97316' },
  communication:   { label: 'Communication',       icon: '💬', color: '#0EA5E9' },
  problem_solving: { label: 'Problem Solving',     icon: '🧩', color: '#7C3AED' },
}
export const SKILL_TARGET = 75
