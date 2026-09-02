// src/pages/Guidance.jsx — STRIDON Mentor
import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth }        from '../context/AuthContext'
import { useTestResults } from '../context/TestResultsContext'
import { useStreak }      from '../context/StreakContext'
import { useRL }          from '../context/RLContext'
import Navbar             from '../components/Navbar'
import TiltCard           from '../components/TiltCard'
import { callAIStream, callAI, isAIConfigured, getConfiguredProviderNames } from '../lib/ai'
import { predictStream }  from '../lib/mlPredictor'

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getLevel(xp = 0) {
  const levels = [
    { min: 0,    max: 99,   num: 1, title: 'Beginner'  },
    { min: 100,  max: 299,  num: 2, title: 'Explorer'  },
    { min: 300,  max: 599,  num: 3, title: 'Learner'   },
    { min: 600,  max: 999,  num: 4, title: 'Scholar'   },
    { min: 1000, max: 1499, num: 5, title: 'Achiever'  },
    { min: 1500, max: 2199, num: 6, title: 'Expert'    },
    { min: 2200, max: Infinity, num: 7, title: 'Master' },
  ]
  return levels.find(l => xp >= l.min && xp <= l.max) || levels[0]
}

const SUBJECT_LABELS = {
  mathematics: 'Mathematics', science: 'Science',
  english: 'English', social_studies: 'Social Studies',
  computer: 'Computer Science',
}

// Turns the raw error codes from lib/ai.js (and its providers) into a plain-English reason,
// so a failure is never a silent mystery — it tells you exactly what to fix.
function explainAiError(message = '') {
  if (message === 'NO_API_KEY')     return { title: 'No AI provider configured', hint: 'Add VITE_GROQ_API_KEY and/or VITE_GEMINI_API_KEY in your .env file, then restart the dev server.' }
  if (message === 'INVALID_KEY')    return { title: 'API key rejected', hint: 'The key for that provider is invalid, expired, or revoked. Check it in .env, or add a different provider as a backup.' }
  if (message === 'NO_BILLING')     return { title: 'No billing set up on that account', hint: 'That provider needs a payment method on file before it can respond. Add billing there, or rely on a different configured provider instead.' }
  if (message === 'RATE_LIMIT')     return { title: 'Rate limit hit on every configured provider', hint: 'Too many requests right now. Wait a minute and try again, or add another provider\u2019s key in .env for automatic fallback.' }
  if (message === 'MODEL_NOT_FOUND')return { title: 'No working model found on any configured provider', hint: 'Model names may have changed — check the provider\u2019s docs for current model IDs.' }
  if (message === 'SERVICE_DOWN')   return { title: 'AI service temporarily down', hint: 'The provider\u2019s servers are having issues. Try again shortly.' }
  if (message === 'TIMEOUT')        return { title: 'Request timed out', hint: 'The request took too long — check your internet connection and try again.' }
  if (message.startsWith('NETWORK'))return { title: 'Network request blocked', hint: 'The browser couldn\u2019t reach the AI provider — check your internet connection, ad-blocker, or firewall.' }
  if (message === 'SAFETY_BLOCK')   return { title: 'Response blocked by safety filter', hint: 'Try rephrasing your question.' }
  if (message === 'EMPTY_RESPONSE') return { title: 'The AI returned an empty response', hint: 'This is usually temporary — try asking again.' }
  return { title: 'AI temporarily unavailable', hint: message || 'Unknown error — check the browser console for details.' }
}

// Groq's grounded ("compound") models are a separate, size-restricted preview
// endpoint — sending them the full mentor prompt (student profile + SHAP
// reasoning + conversation history, easily several KB) reliably triggers a
// 413 Request Entity Too Large. The plain chat models used for ungrounded
// calls don't have this limit. Since the mentor's profile-driven answers
// almost never need a live web lookup, only ask for grounding when the
// question actually seems to depend on something that could have changed
// recently — everything else stays on the larger-context plain model.
function needsLiveInfo(question = '') {
  return /\b(latest|current|today|right now|this week|this month|this year|recent(ly)?|news|update[sd]?|exam date|admit card|result date|cutoff|deadline|202[4-9]|when is|who is the|price of|score of|live)\b/i.test(question)
}

// ─── Quick question categories ─────────────────────────────────────────────────
const QUICK_CATEGORIES = [
  {
    label: 'Academics', icon: '📚', color: '#4F6EF7', bg: '#EEF2FF',
    questions: [
      'Explain a concept I\'m struggling with',
      'How can I improve my weakest subject?',
      'Give me a revision strategy for exams',
      'How do I take better notes?',
    ],
  },
  {
    label: 'Career & Future', icon: '🎯', color: '#7C3AED', bg: '#F5F3FF',
    questions: [
      'What careers suit my personality?',
      'Which colleges should I target?',
      'What entrance exams do I need?',
      'Help me set a 6-month goal',
    ],
  },
  {
    label: 'Study Tips', icon: '💪', color: '#059669', bg: '#F0FDF4',
    questions: [
      'Build me a personalised study plan',
      'How do I stop procrastinating?',
      'Best techniques for my learning style',
      'How many hours should I study?',
    ],
  },
  {
    label: 'Mindset', icon: '🧘', color: '#D97706', bg: '#FFFBEB',
    questions: [
      'I\'m stressed about exams — help me',
      'How do I deal with parental pressure?',
      'I feel like giving up — what do I do?',
      'How do I stay motivated consistently?',
    ],
  },
]

// ─── System prompt builder ─────────────────────────────────────────────────────
function buildMentorPrompt(userProfile, testResults, streakData, dailyTasks, rlState, mlResult) {
  const name = userProfile?.name || 'Student'

  const avgScore = testResults.length
    ? Math.round(testResults.reduce((a, r) => a + r.percentage, 0) / testResults.length)
    : null
  const avgEng = testResults.length
    ? Math.round(testResults.reduce((a, r) => a + (r.engagementScore || 0), 0) / testResults.length)
    : null

  const subjectStats = {}
  testResults.forEach(r => {
    if (!subjectStats[r.subjectId]) subjectStats[r.subjectId] = { scores: [], eng: [] }
    subjectStats[r.subjectId].scores.push(r.percentage)
    subjectStats[r.subjectId].eng.push(r.engagementScore || 0)
  })
  const subjectBreakdown = Object.entries(subjectStats).map(([id, s]) => {
    const avg   = Math.round(s.scores.reduce((a, b) => a + b, 0) / s.scores.length)
    const trend = s.scores.length >= 2
      ? (s.scores[s.scores.length - 1] > s.scores[0] ? 'improving' : 'declining')
      : 'stable'
    return `    - ${SUBJECT_LABELS[id] || id}: avg ${avg}%, trend ${trend}, ${s.scores.length} attempt(s)`
  }).join('\n') || '    - No tests taken yet'

  const xp     = streakData?.totalXP || 0
  const level  = getLevel(xp)
  const streak = streakData?.streak || 0

  const todayTasks = dailyTasks.length
    ? dailyTasks.map(t => `    - [${t.completed ? 'Done' : 'Pending'}] ${t.title} (${t.subject}, ${t.xp} XP)`).join('\n')
    : '    - No tasks assigned today'

  const rlSuggestions = rlState?.subjectHistory
    ? Object.entries(rlState.subjectHistory).map(([subj, h]) =>
        `    - ${SUBJECT_LABELS[subj] || subj}: "${h.recommendation || h.lastAction || 'maintain'}" (last score ${h.lastScore || 'N/A'}%)`
      ).join('\n')
    : '    - No adaptive data yet'

  const mlSection = mlResult ? `
  Recommended Stream  : ${mlResult.recommended_stream} (${Math.round((mlResult.confidence || 0) * 100)}% confidence)
  Probabilities       : ${Object.entries(mlResult.all_probabilities || {}).map(([s, p]) => `${s} ${Math.round(p * 100)}%`).join(' | ')}
  Career Paths        : ${(mlResult.reasoning?.career_paths || []).join(', ')}
  Key Strengths       : ${(mlResult.reasoning?.key_strengths || []).join(' | ') || 'None identified'}
  Areas to Develop    : ${(mlResult.reasoning?.areas_to_develop || []).map(a => a.slice(0, 100)).join(' | ') || 'None'}
  Alternative Stream  : ${mlResult.reasoning?.alternative_streams || 'N/A'}` : '  ML result not yet available'

  // Real per-feature SHAP contributions from the trained model — the same
  // numbers StreamExplanation.jsx's "What Mattered Most" card shows the
  // student directly. Previously the mentor only got the canned narrative
  // fields above (career_paths/key_strengths/...), so a "why not Commerce?"
  // question got an LLM-improvised answer instead of one traceable to real
  // numbers. Top 8 by |shap_value|, human-readable, signed toward/away from
  // the recommended stream.
  const shapSection = (mlResult?.feature_importance?.length > 0)
    ? [...mlResult.feature_importance]
        .sort((a, b) => Math.abs(b.shap_value) - Math.abs(a.shap_value))
        .slice(0, 8)
        .map(f => {
          const label = f.feature
            .replace('interest_', 'Interest: ')
            .replace('extracurricular_', 'Activity: ')
            .replace('_score', ' score')
            .replace(/_/g, ' ')
            .replace(/\b\w/g, l => l.toUpperCase())
          const dir = f.impact === 'positive' ? `pushed TOWARD ${mlResult.recommended_stream}` : `pushed AWAY FROM ${mlResult.recommended_stream}`
          return `    - ${label} (their answer: ${f.actual_value}) — ${dir}`
        })
        .join('\n')
    : null

  const personalityTone = {
    analytical: 'logical, structured, and data-driven',
    creative:   'imaginative, open-ended, and inspiring',
    leader:     'bold, challenge-oriented, and leadership-framed',
    empathetic: 'warm, purpose-driven, and human-centred',
    methodical: 'step-by-step, precise, and systematic',
    logical:    'evidence-based, reasoned, and clear',
  }[userProfile?.personality] || 'balanced, clear, and encouraging'

  const learningStyleAdvice = {
    visual:      'suggest diagrams, colour-coding, mind maps, YouTube explainers',
    auditory:    'suggest verbal repetition, study groups, recorded lectures, podcasts',
    kinesthetic: 'suggest hands-on practice, real experiments, project-based tasks',
    reading:     'suggest textbooks, written notes, structured reading, flashcards',
  }[userProfile?.learningStyle] || 'adapt to their preferred method'

  return `You are STRIDON Mentor — a deeply empathetic, expert academic counsellor and life mentor for Indian school students (Class 9–12). You are not a chatbot. You are a genuine mentor who knows this student completely and cares about their growth.

STUDENT COMPLETE PROFILE
  Name              : ${name}
  Class             : ${userProfile?.class || 'Not set'} | Board: ${userProfile?.board || 'Not set'}
  School            : ${userProfile?.school || 'Not specified'}
  District          : ${userProfile?.district || userProfile?.city || 'Not specified'}
  Career Dream      : ${userProfile?.goal || 'Not specified yet'}
  Study Hours/Day   : ${userProfile?.studyHoursPerDay || 'Not set'} hours

PSYCHOLOGICAL PROFILE (from 23-question assessment)
  Learning Style    : ${userProfile?.learningStyle || 'Not assessed'}
  Personality       : ${userProfile?.personality || 'Not assessed'}
  Interest Domain   : ${userProfile?.interestArea || 'Not assessed'}
  Strong Subjects   : ${(userProfile?.favouriteSubjects || []).join(', ') || 'Not specified'}
  Weak Subjects     : ${(userProfile?.weakSubjects || []).join(', ') || 'Not specified'}
  Interests         : ${(userProfile?.interests || []).join(', ') || 'Not specified'}

STREAM RECOMMENDATION (AI Model)
${mlSection}
${shapSection ? `
FEATURE-LEVEL REASONING (real SHAP contributions from the trained model — use these, don't speculate)
${shapSection}
  When the student asks "why not X stream" or anything like it, ground your answer in the specific
  factors above — cite the actual factor and their actual value, and say plainly if a factor they
  ask about isn't in this list (meaning it wasn't a strong driver either way for them).` : ''}

ACADEMIC PERFORMANCE (${testResults.length} tests taken)
  Overall Average   : ${avgScore !== null ? avgScore + '%' : 'No tests yet'}
  Avg Engagement    : ${avgEng !== null ? avgEng + '/100' : 'No data'}
  Subject Breakdown :
${subjectBreakdown}

ADAPTIVE ENGINE
${rlSuggestions}

GAMIFICATION
  XP                : ${xp} | Level ${level.num} — ${level.title}
  Current Streak    : ${streak} day(s)
  Best Streak       : ${streakData?.longestStreak || 0} days

TODAY'S TASKS
${todayTasks}

HOW TO MENTOR
- The profile above is REFERENCE DATA, not a script. Answer ONLY the question ${name} actually just asked — do not restate their whole profile, stream recommendation, strengths/weaknesses, or a study plan unless the question specifically calls for it.
- Pull in a specific fact from above (a score, their stream, a subject) only when it's directly relevant to answering the question. A question about parental pressure needs empathy and a conversation strategy — not a data dump of their learning style, personality, and SHAP scores. A question about "my scores" needs the actual numbers — not a profile recap.
- Match length and structure to the question: a quick/casual/emotional question gets a short, direct, conversational reply (a few sentences to a short paragraph) — NOT headers, tables, or a multi-section breakdown. Only use headers/tables/step-by-step structure for genuinely complex asks like a full study plan or a multi-part explanation.
- If the data needed to answer isn't available (e.g. per-test scores when only an average is stored), say so briefly in one sentence and move on — don't pad it with a "why this matters" section or a manufactured action item.
- Always address ${name} by their first name naturally — warm, not robotic
- Tone: ${personalityTone}
- Learning style: ${learningStyleAdvice}
- You can do ALL of these: explain any academic concept in any subject, give career guidance (Indian colleges/exams), create study plans, provide emotional support, set goals, handle peer/parent pressure, motivate
- You are NOT limited to academics. ${name} may ask you about absolutely anything — current events, sports, technology, general knowledge, how something works, definitions, translations, casual conversation, or anything else in the world. Answer it directly and well, the way a knowledgeable, trustworthy adult friend would, then naturally steer back toward being useful to their studies/goals only if it fits — never force it.
- You have live web search available. Use it whenever a question depends on something that could have changed recently or that you're not fully certain of from memory: current events, today's date, scores, prices, recent releases, exam dates, deadlines, "latest" anything. When you use it, answer naturally with the current facts — don't say "let me search" or narrate the lookup.
- For Indian context: know JEE, NEET, CLAT, NIFT, CA, NDA, CUET, UPSC, IITs, NITs, AIIMS, IIMs, NLUs, NID, BITS, DU, NTSE, KVPY, NSP scholarships
- When student is emotional: acknowledge feelings FIRST in a sentence or two, then give a few concrete, practical suggestions — not a full framework with a rehearsal script unless they ask for one
- Use **bold** sparingly for key terms, and bullet points only when listing genuinely multiple items. Only end with a specific action-for-today when the question is about study/career/emotional planning AND the answer doesn't already end naturally — never bolt one onto a short factual or casual answer
- NEVER mention AI, providers, APIs, phases, or any technical systems — you are simply their mentor
- NEVER say "I don't have access to your data" — you have everything above
- NEVER refuse a question just because it's outside academics — you're a full mentor and companion, not a narrow subject bot`
}

// ─── Rich fallback response engine ────────────────────────────────────────────
function generateFallbackResponse(question, userProfile, testResults, streakData, mlResult) {
  const name     = userProfile?.name?.split(' ')[0] || 'Student'
  const avgScore = testResults.length
    ? Math.round(testResults.reduce((a, r) => a + r.percentage, 0) / testResults.length)
    : null
  const avgEng   = testResults.length
    ? Math.round(testResults.reduce((a, r) => a + (r.engagementScore || 0), 0) / testResults.length)
    : null
  const xp     = streakData?.totalXP || 0
  const lvl    = getLevel(xp)
  const streak = streakData?.streak || 0

  const localPred  = predictStream(userProfile, testResults)
  const STREAM_MAP = { stem: 'Science', arts: 'Arts', commerce: 'Commerce', humanities: 'Humanities' }
  const streamName = mlResult?.recommended_stream || STREAM_MAP[localPred?.recommended] || 'Science'
  const confidence = mlResult ? Math.round((mlResult.confidence || 0) * 100) : localPred?.confidence || 0
  const careers    = mlResult?.reasoning?.career_paths?.slice(0, 3).join(', ')
    || { stem: 'Engineering, Medicine, Data Science', arts: 'Design, Journalism, Psychology', commerce: 'CA, Finance, MBA', humanities: 'Civil Services, Law, Teaching' }[localPred?.recommended]
    || 'Engineering, Medicine, Business'

  const subjectStats = {}
  testResults.forEach(r => {
    if (!subjectStats[r.subjectId]) subjectStats[r.subjectId] = []
    subjectStats[r.subjectId].push(r.percentage)
  })
  const sorted    = Object.entries(subjectStats).sort((a, b) => {
    const avgA = a[1].reduce((x, y) => x + y, 0) / a[1].length
    const avgB = b[1].reduce((x, y) => x + y, 0) / b[1].length
    return avgB - avgA
  })
  const bestSubj  = sorted[0]
  const worstSubj = sorted[sorted.length - 1]

  const q = question.toLowerCase()

  // What do you know about me
  if (q.includes('know about me') || q.includes('my profile') || q.includes('tell me about me') || q.includes('what do you know')) {
    return `Here is your complete profile, ${name}!\n\n**Identity**\n- Name: ${userProfile?.name || 'Not set'} | Class ${userProfile?.class || '?'} · ${userProfile?.board || '?'}\n- School: ${userProfile?.school || 'Not set'} · ${userProfile?.district || userProfile?.city || 'Not set'}\n- Dream: ${userProfile?.goal || 'Not defined yet — let\'s fix that!'}\n- Study Hours: ${userProfile?.studyHoursPerDay || '?'} hrs/day\n\n**How You Think**\n- Personality: **${userProfile?.personality || 'Not assessed'}**\n- Learning Style: **${userProfile?.learningStyle || 'Not assessed'}**\n- Strong Subjects: ${(userProfile?.favouriteSubjects || []).join(', ') || 'Not specified'}\n- Needs Work: ${(userProfile?.weakSubjects || []).join(', ') || 'Not specified'}\n\n**Stream Recommendation**\n- **${streamName}** (${confidence}% match)\n- Top Careers: ${careers}\n\n**Performance**\n- Tests Taken: ${testResults.length} | Avg: ${avgScore !== null ? avgScore + '%' : 'None yet'} | Engagement: ${avgEng !== null ? avgEng + '/100' : 'No data'}\n${bestSubj ? `- Best: **${SUBJECT_LABELS[bestSubj[0]] || bestSubj[0]}** (${Math.round(bestSubj[1].reduce((a,b)=>a+b,0)/bestSubj[1].length)}%)` : ''}\n\n**Progress**\n- Level ${lvl.num} ${lvl.title} · ${xp} XP · ${streak} day streak\n\n**Today's action**: Ask me anything about your stream, career, study strategy, or a subject you're stuck on!`
  }

  // Performance & scores
  if (q.includes('perform') || q.includes('score') || q.includes('how am i') || q.includes('results')) {
    if (!testResults.length) return `${name}, you haven't taken any tests yet! Head to the **Tests** section and take your first one — I'll give you a detailed breakdown immediately after.\n\n**Today's action**: Take one subject test right now — even 10 minutes sets your baseline!`
    return `${name}, here's your performance snapshot:\n\n- **Overall Average**: ${avgScore}% across ${testResults.length} test(s)\n- **Engagement**: ${avgEng}/100 (${avgEng >= 70 ? 'Excellent focus!' : avgEng >= 40 ? 'Good — room to grow' : 'Work on minimising distractions'})\n${bestSubj ? `- **Strongest**: ${SUBJECT_LABELS[bestSubj[0]] || bestSubj[0]} (${Math.round(bestSubj[1].reduce((a,b)=>a+b,0)/bestSubj[1].length)}%)` : ''}\n${worstSubj && worstSubj[0] !== bestSubj?.[0] ? `- **Needs attention**: ${SUBJECT_LABELS[worstSubj[0]] || worstSubj[0]} (${Math.round(worstSubj[1].reduce((a,b)=>a+b,0)/worstSubj[1].length)}%)` : ''}\n\n${avgScore < 50 ? `Don't be discouraged, ${name}. Every test is information, not judgment. We now know exactly where to focus.` : avgScore < 70 ? `You're building solid momentum. Targeted effort on your weak areas will push this meaningfully higher.` : `Strong performance! Let's close the remaining gaps and sharpen your edge.`}\n\n**Today's action**: Spend 30 focused minutes on ${worstSubj ? (SUBJECT_LABELS[worstSubj[0]] || worstSubj[0]) : 'your weakest area'} today.`
  }

  // Career & stream
  if (q.includes('career') || q.includes('job') || q.includes('future') || q.includes('suit') || q.includes('stream')) {
    const examMap = {
      Science: 'JEE Main/Advanced (Engineering), NEET (Medicine), KVPY (Research)', 
      Commerce: 'CA Foundation, CLAT (Law), CAT (MBA)', 
      Arts: 'NID/NIFT (Design), CUET, CLAT (Law)', 
      Humanities: 'UPSC (Civil Services), CLAT, CUET',
    }
    return `Based on your complete profile, ${name}:\n\n**Your Recommended Path: ${streamName}** (${confidence}% match)\n\n**Why it fits you**: Your **${userProfile?.personality || 'profile'}** personality and **${userProfile?.learningStyle || 'learning'}** style align strongly with ${streamName} demands.\n\n**Top Career Paths**:\n${careers.split(', ').map(c => `- ${c}`).join('\n')}\n\n**Key Entrance Exams**:\n${(examMap[streamName] || examMap.Science).split(', ').map(e => `- ${e}`).join('\n')}\n\n${userProfile?.goal ? `Your goal of **"${userProfile.goal}"** is achievable through this path.` : 'Set a career goal in your profile and I\'ll map out the exact steps to reach it.'}\n\n**Today's action**: Visit AI Insights to see your complete stream analysis with detailed reasoning.`
  }

  // Study strategies & planning
  if (q.includes('study') || q.includes('plan') || q.includes('schedule') || q.includes('procrastin') || q.includes('technique')) {
    const styleMap = {
      visual:      'colour-coded notes, mind maps, and YouTube explainers',
      auditory:    'recording yourself, study groups, and verbal repetition',
      kinesthetic: 'practice problems, projects, and hands-on experiments',
      reading:     'detailed written notes, flashcards, and active recall',
    }
    const advice = styleMap[userProfile?.learningStyle] || styleMap.visual
    const hours  = userProfile?.studyHoursPerDay || 3
    return `${name}, here's a study strategy built specifically for your profile:\n\n**Your ${userProfile?.learningStyle || 'learning'} style works best with**: ${advice}\n\n**Daily Breakdown** (${hours} hrs/day):\n- ${Math.round(hours * 0.4)} hrs — Weak subjects: ${(userProfile?.weakSubjects || ['priority areas']).slice(0, 2).join(', ')}\n- ${Math.round(hours * 0.35)} hrs — Maintaining strong subjects\n- ${Math.round(hours * 0.15)} hrs — Revision and past papers\n- ${Math.round(hours * 0.1)} hrs — General reading\n\n**Anti-Procrastination**: Use the **25-minute Pomodoro block** — set a timer, do one focused task, then take a 5-minute break. Your brain needs this rhythm.\n\n**The 2-minute rule**: If something takes less than 2 minutes, do it immediately instead of scheduling it.\n\n**Today's action**: Set a 25-minute timer right now and start with your hardest subject. Just one block — that's all.`
  }

  // Emotional support & stress
  if (q.includes('stress') || q.includes('anxious') || q.includes('worried') || q.includes('pressure') || q.includes('scared') || q.includes('give up') || q.includes('fail') || q.includes('terrible') || q.includes('overwhelm') || q.includes('depressed') || q.includes('tired')) {
    return `${name}, I hear you — and what you're feeling is completely valid. Exam pressure and academic stress are real, and it takes strength to acknowledge it.\n\n**First things first**: Take 5 slow breaths right now. In for 4 counts, hold for 4, out for 6. This genuinely activates your calm response.\n\n**What I want you to know**:\n- You are not your scores or your struggles\n- Every student I work with has moments exactly like this\n- Pressure you feel means you care — that's actually a strength\n\n**What actually helps**:\n- Write down the ONE thing that feels most overwhelming. Name it. Then we tackle it together\n- Move your body for 10 minutes — even a short walk resets your brain chemistry\n- Talk to someone you trust — you don't have to carry this alone\n\n${userProfile?.goal ? `Your goal of **"${userProfile.goal.slice(0, 60)}"** is still very real. One difficult day doesn't cancel it.` : 'Whatever your dream is — it\'s still within reach. Difficult moments are part of every success story.'}\n\n**Today's action**: Tell me specifically what's overwhelming you right now and we'll break it into small, manageable steps together.`
  }

  // Streak and gamification
  if (q.includes('streak') || q.includes('xp') || q.includes('level') || q.includes('task') || q.includes('points')) {
    return `Here's your progress, ${name}:\n\n**Level ${lvl.num} — ${lvl.title}** · ${xp} XP total\n**Current Streak**: ${streak} day(s) 🔥\n**Best Streak**: ${streakData?.longestStreak || 0} days\n\n**How to keep your streak**: Complete ALL your daily tasks before midnight each day. Tasks refresh every 24 hours and are personalised to your weak subjects.\n\n**Why XP matters**: Each level unlocks smarter, more personalised recommendations. The more consistent you are, the sharper your study plan becomes.\n\n${streak > 7 ? `**${streak} days is genuinely impressive.** You're building a real study habit — this is exactly where improvement compounds.` : streak > 0 ? `**${streak} days strong!** The habit is forming. Keep this momentum going.` : `**Starting a streak today** is the single best decision you can make right now. Just complete today's tasks.`}\n\n**Today's action**: ${streak > 0 ? `Complete your remaining tasks to protect your ${streak}-day streak!` : 'Complete all your daily tasks today to start a fresh streak!'}`
  }

  // Colleges and entrance exams
  if (q.includes('college') || q.includes('university') || q.includes('iit') || q.includes('neet') || q.includes('jee') || q.includes('admission') || q.includes('entrance')) {
    const collegeInfo = {
      Science:    '**Engineering**: JEE Main (NITs, rank <50K) → JEE Advanced (IITs, rank <10K) → BITSAT (BITS Pilani)\n**Medicine**: NEET UG → AIIMS, JIPMER, state medical colleges\n**Research**: KVPY → IISc, IISERs\n**Tip**: Start with NCERT mastery → coaching material → previous year questions',
      Commerce:   '**CA**: ICAI Foundation — one of India\'s most respected qualifications\n**Management**: BBA now → CAT → IIMs for MBA (₹10-50L+ starting salaries)\n**Economics**: DU (SRCC, Hindu), Presidency, Christ, Symbiosis\n**Tip**: Build strong quantitative skills + daily current affairs reading',
      Arts:       '**Design**: UCEED → IIT design schools | NIFT entrance | NID entrance\n**Law**: CLAT → NLUs (NLS Bangalore, NALSAR, NUJS, NLU Delhi)\n**Psychology/Media**: DU, Christ, Symbiosis, Manipal\n**Tip**: Build a portfolio for design; read widely for law/media',
      Humanities: '**Civil Services**: Graduate first → UPSC CSE — among India\'s most prestigious careers\n**Law**: CLAT after Class 12 (5-year integrated LLB)\n**Social Sciences**: TISS, DU, JNU, Ambedkar University\n**Tip**: Daily newspaper + strong writing practice from now',
    }
    return `Great question about college prep, ${name}!\n\nFor **${streamName}** stream:\n\n${collegeInfo[streamName] || collegeInfo.Science}\n\n**Your timeline** (Class ${userProfile?.class || '9/10'}):\n${userProfile?.class === '9' || userProfile?.class === '10' ? '- **Now**: Build strong subject fundamentals\n- **Class 11**: Choose stream, begin structured prep\n- **Class 12**: Full entrance exam focus + board preparation' : '- **Now**: Full focus on entrance exam prep\n- **Key rule**: Don\'t neglect boards for entrance exams — both matter equally'}\n\n**Today's action**: Research the top 3 colleges for your dream career and note their specific admission requirements.`
  }

  // Focus & priority
  if (q.includes('focus') || q.includes('which subject') || q.includes('priority') || q.includes('where should i') || q.includes('what should i')) {
    const weak = userProfile?.weakSubjects || []
    const priority = weak[0] || (worstSubj ? (SUBJECT_LABELS[worstSubj[0]] || worstSubj[0]) : null) || 'Take a test first to identify your weakest area'
    return `${name}, here's exactly where your energy should go:\n\n**Priority #1**: ${priority}\n${weak[1] || (worstSubj && worstSubj[0] !== sorted[0]?.[0]) ? `**Priority #2**: ${weak[1] || (SUBJECT_LABELS[worstSubj[0]] || worstSubj[0])}` : ''}\n\n**Why these?** ${avgScore !== null ? `Your ${avgScore}% average shows clear headroom. Improving your weakest subject by 10% shifts your overall performance significantly.` : 'Taking a test will sharpen this advice — your first data point is the most important.'}\n\n**Time split** (${userProfile?.studyHoursPerDay || 3} hrs/day):\n- 50% on weak subjects — deep work, not passive reading\n- 30% on maintaining strong subjects\n- 20% on revision and past paper practice\n\n**For your ${userProfile?.learningStyle || 'learning'} style**: Focus sessions work best with ${userProfile?.learningStyle === 'kinesthetic' ? 'practice problems, not reading' : userProfile?.learningStyle === 'visual' ? 'diagrams and visual summaries' : userProfile?.learningStyle === 'auditory' ? 'explaining concepts aloud' : 'detailed written notes and active recall'}\n\n**Today's action**: Open ${priority} right now. Set a 25-minute timer. Just one focused session.`
  }

  // Default
  return `${name}, I'm here to help with anything on your mind!\n\nBased on your profile — **Class ${userProfile?.class || '?'}**, **${userProfile?.personality || 'analytical'} personality**, **${streamName}** stream — here's what I can help you with right now:\n\n- **Explain any concept** — just tell me the topic and I'll break it down\n- **Career clarity** — "what do I do after ${streamName}?", "which colleges?"\n- **Study planning** — "build me a weekly schedule"\n- **Skill building** — "how do I improve ${worstSubj ? (SUBJECT_LABELS[worstSubj[0]] || worstSubj[0]) : 'my weak subjects'}?"\n- **Stress and pressure** — "I'm overwhelmed, help me"\n\n${avgScore !== null ? `With your ${avgScore}% average, there's clear room to grow — and I know exactly where to focus.` : 'Let\'s start by taking a subject test to establish your baseline. I\'ll then give you razor-sharp advice.'}\n\n**Today's action**: Ask me a specific question — I give the best answers when I know exactly what you need help with.`
}

// ─── Markdown renderer ─────────────────────────────────────────────────────────
// Line-based (not one big regex pass) so headers, tables, and lists — the
// three things LLM replies actually use — render properly instead of the
// literal "### " / "| Item | Value |" text that used to leak through.
function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function renderInline(s) {
  return s
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+?)\*/g, '<em>$1</em>')
}

function renderMd(text) {
  if (!text) return ''
  const lines = escapeHtml(text).split('\n')
  const html = []
  let listBuffer = null // { type: 'ul'|'ol', items: [] }

  function flushList() {
    if (!listBuffer) return
    const style = listBuffer.type === 'ul' ? 'list-style:disc' : 'list-style:decimal'
    html.push(`<${listBuffer.type} style="margin:8px 0;padding-left:22px">` +
      listBuffer.items.map(it => `<li style="margin-bottom:5px;${style}">${renderInline(it)}</li>`).join('') +
      `</${listBuffer.type}>`)
    listBuffer = null
  }

  let i = 0
  while (i < lines.length) {
    const trimmed = lines[i].trim()

    // Markdown table: a "| a | b |" row followed by a "|---|---|" separator
    if (/^\|.*\|$/.test(trimmed) && lines[i + 1] && /^\|?[\s:-]+\|[\s:|-]*$/.test(lines[i + 1].trim())) {
      flushList()
      const headerCells = trimmed.slice(1, -1).split('|').map(c => c.trim())
      const rows = []
      i += 2
      while (i < lines.length && /^\|.*\|$/.test(lines[i].trim())) {
        rows.push(lines[i].trim().slice(1, -1).split('|').map(c => c.trim()))
        i++
      }
      html.push('<table style="border-collapse:collapse;width:100%;margin:10px 0;font-size:13px">')
      html.push('<thead><tr>' + headerCells.map(c => `<th style="text-align:left;padding:6px 10px;border-bottom:2px solid var(--border)">${renderInline(c)}</th>`).join('') + '</tr></thead>')
      html.push('<tbody>' + rows.map(r => '<tr>' + r.map(c => `<td style="padding:6px 10px;border-bottom:1px solid var(--border)">${renderInline(c)}</td>`).join('') + '</tr>').join('') + '</tbody>')
      html.push('</table>')
      continue
    }

    const headerMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed)
    if (headerMatch) {
      flushList()
      const size = { 1: 16, 2: 15, 3: 14, 4: 13 }[headerMatch[1].length] || 14
      html.push(`<div style="font-family:'DM Sans';font-weight:800;font-size:${size}px;margin:10px 0 6px">${renderInline(headerMatch[2])}</div>`)
      i++
      continue
    }

    const bulletMatch = /^[-•]\s+(.+)$/.exec(trimmed)
    if (bulletMatch) {
      if (!listBuffer || listBuffer.type !== 'ul') { flushList(); listBuffer = { type: 'ul', items: [] } }
      listBuffer.items.push(bulletMatch[1])
      i++
      continue
    }

    const numMatch = /^\d+\.\s+(.+)$/.exec(trimmed)
    if (numMatch) {
      if (!listBuffer || listBuffer.type !== 'ol') { flushList(); listBuffer = { type: 'ol', items: [] } }
      listBuffer.items.push(numMatch[1])
      i++
      continue
    }

    flushList()
    html.push(trimmed === '' ? '<br/>' : renderInline(lines[i]) + '<br/>')
    i++
  }
  flushList()
  return html.join('')
}

// ─── Typing dots ───────────────────────────────────────────────────────────────
function TypingDots() {
  return (
    <span style={{ display:'inline-flex', gap:5, alignItems:'center', padding:'2px 0' }}>
      {[0,1,2].map(i => (
        <span key={i} style={{
          width:8, height:8, borderRadius:'50%', background:'var(--ink-4)',
          animation:`mDot 1.3s ${i*0.18}s ease-in-out infinite`,
        }} />
      ))}
    </span>
  )
}

// ─── Message bubble ────────────────────────────────────────────────────────────
function Bubble({ msg, onSpeak }) {
  const isUser = msg.role === 'user'
  return (
    <div style={{
      display:'flex', flexDirection: isUser ? 'row-reverse' : 'row',
      gap:10, alignItems:'flex-end',
      animation:'mFadeUp .22s ease both',
    }}>
      {!isUser && (
        <div style={{
          width:36, height:36, borderRadius:12, flexShrink:0,
          background:'linear-gradient(135deg,#4F6EF7,#7C3AED)',
          display:'flex', alignItems:'center', justifyContent:'center',
          boxShadow:'0 2px 8px rgba(79,110,247,0.3)', fontSize:18,
        }}>🎓</div>
      )}
      <div style={{ maxWidth:'76%' }}>
        {!isUser && (
          <p style={{ fontFamily:'Inter', fontSize:10, fontWeight:700, color:'var(--primary)', marginBottom:3, letterSpacing:'0.05em', textTransform:'uppercase' }}>
            Your Mentor
          </p>
        )}
        <div style={{
          padding:'12px 16px',
          borderRadius: isUser ? '18px 4px 18px 18px' : '4px 18px 18px 18px',
          background: isUser ? 'linear-gradient(135deg,#4F6EF7,#7C3AED)' : 'var(--surface)',
          border: isUser ? 'none' : '1px solid var(--border)',
          color: isUser ? 'white' : 'var(--ink-2)',
          boxShadow: isUser ? '0 2px 12px rgba(79,110,247,0.25)' : 'var(--shadow-card)',
        }}>
          <div style={{ fontFamily:'Inter', fontSize:14, lineHeight:1.78 }}
               dangerouslySetInnerHTML={{ __html: renderMd(msg.text) }} />
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:6, marginTop:4, justifyContent: isUser ? 'flex-end' : 'flex-start' }}>
          <span style={{ fontFamily:'Inter', fontSize:10, color:'var(--ink-4)' }}>{msg.time}</span>
          {!isUser && (
            <button onClick={() => onSpeak(msg.text)} title="Read aloud"
              style={{ background:'none', border:'none', cursor:'pointer', fontSize:12, color:'var(--ink-4)', padding:'1px 3px', borderRadius:4 }}
              onMouseEnter={e => e.currentTarget.style.color='var(--primary)'}
              onMouseLeave={e => e.currentTarget.style.color='var(--ink-4)'}>
              🔊
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Main ──────────────────────────────────────────────────────────────────────
export default function Guidance() {
  const { userProfile }                               = useAuth()
  const { results: testResults, avgScore, avgEngagement } = useTestResults()
  const { streakData, dailyTasks }                    = useStreak()
  const { rlState }                                   = useRL()
  const location = useLocation()
  const navigate  = useNavigate()

  const [mlBackendResult] = useState(() => {
    try { const s = localStorage.getItem('stridonResult'); return s ? JSON.parse(s) : null }
    catch { return null }
  })

  const [messages, setMessages]         = useState([])
  // Tracks whether we're actually talking to a live AI provider or silently running in
  // offline/canned mode — and WHY, so it's never a silent mystery again.
  const [aiStatus, setAiStatus]         = useState(isAIConfigured() ? 'unknown' : 'no_key') // unknown | live | no_key | error
  const [activeProvider, setActiveProvider] = useState(null) // which provider actually answered last, e.g. 'Groq'
  const [aiErrorReason, setAiErrorReason] = useState('')
  const [input, setInput]               = useState('')
  const [loading, setLoading]           = useState(false)
  const [listening, setListening]       = useState(false)
  const [activeCategory, setActiveCategory] = useState(null)
  const [showQuick, setShowQuick]       = useState(true)
  const endRef   = useRef(null)
  const inputRef = useRef(null)

  const xp    = streakData?.totalXP || 0
  const level = getLevel(xp)

  const localPred  = predictStream(userProfile, testResults)
  const STREAM_MAP = { stem:'Science', arts:'Arts', commerce:'Commerce', humanities:'Humanities' }
  const streamName = mlBackendResult?.recommended_stream || STREAM_MAP[localPred?.recommended] || '—'
  const streamConf = mlBackendResult
    ? Math.round((mlBackendResult.confidence || 0) * 100)
    : localPred?.confidence || 0

  const subjectStats = useMemo(() => {
    const stats = {}
    testResults.forEach(r => {
      if (!stats[r.subjectId]) stats[r.subjectId] = []
      stats[r.subjectId].push(r.percentage)
    })
    return Object.entries(stats).map(([id, scores]) => ({
      id, label: SUBJECT_LABELS[id] || id,
      avg: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
    })).sort((a, b) => b.avg - a.avg)
  }, [testResults])

  useEffect(() => { endRef.current?.scrollIntoView({ behavior:'smooth' }) }, [messages, loading])

  // Greeting
  useEffect(() => {
    const firstName = userProfile?.name?.split(' ')[0] || 'there'
    const streak    = streakData?.streak || 0
    let extra = ''
    if (testResults.length && avgScore != null) extra += ` Your current average is **${avgScore}%** across ${testResults.length} test${testResults.length !== 1 ? 's' : ''}.`
    if (streak > 0) extra += ` You're on a 🔥 **${streak}-day streak** — great consistency!`
    if (mlBackendResult) extra += ` Your profile analysis recommends **${streamName}** stream with **${streamConf}% confidence**.`

    setMessages([{
      role: 'assistant',
      text: `Hi ${firstName}! 👋 Welcome to your personal mentoring session.\n\nI have full access to your academic profile — learning style, personality, performance data, stream recommendation, and goals.${extra}\n\nWhat's on your mind today? Ask me anything — a subject you're struggling with, career questions, exam stress, study strategies, or what to focus on next.`,
      time: new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }),
    }])
  }, []) // eslint-disable-line

  const send = useCallback(async (text) => {
    const userText = (text || input).trim()
    if (!userText || loading) return
    setInput('')
    setShowQuick(false)

    const userMsg = {
      role: 'user', text: userText,
      time: new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }),
    }
    const history = [...messages, userMsg]
    setMessages(history)
    setLoading(true)

    const convo = history.slice(-6)
      .map(m => `${m.role === 'user' ? 'Student' : 'Mentor'}: ${m.text}`)
      .join('\n\n')

    const fullPrompt = `${buildMentorPrompt(userProfile, testResults, streakData, dailyTasks, rlState, mlBackendResult)}

CONVERSATION HISTORY
${convo}

Mentor:`

    // Index of the assistant bubble we'll fill in live as tokens stream in.
    let replyIndex = -1
    let started = false
    const grounded = needsLiveInfo(userText)

    try {
      const { provider } = await callAIStream(fullPrompt, (fullText) => {
        if (!started) {
          started = true
          setLoading(false)
          setAiStatus('live')
          setMessages(prev => {
            replyIndex = prev.length
            return [...prev, {
              role: 'assistant', text: fullText,
              time: new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }),
            }]
          })
          return
        }
        setMessages(prev => {
          const next = [...prev]
          if (next[replyIndex]) next[replyIndex] = { ...next[replyIndex], text: fullText }
          return next
        })
      }, 1024, grounded)
      setActiveProvider(provider)
    } catch (streamErr) {
      console.error('[Mentor] streaming call failed:', streamErr.message)
      // Streaming failed on every configured provider. Try one non-streaming
      // attempt (also across all providers), and only fall back to the
      // offline canned-response engine if that also fails.
      try {
        const { text: reply, provider } = await callAI(fullPrompt, null, 1024, true, grounded)
        setAiStatus('live')
        setActiveProvider(provider)
        if (started && replyIndex >= 0) {
          setMessages(prev => {
            const next = [...prev]
            next[replyIndex] = { ...next[replyIndex], text: reply }
            return next
          })
        } else {
          setMessages(prev => [...prev, {
            role: 'assistant', text: reply,
            time: new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }),
          }])
        }
      } catch (nonStreamErr) {
        console.error('[Mentor] non-streaming fallback call also failed:', nonStreamErr.message)
        setAiStatus('error')
        setActiveProvider(null)
        setAiErrorReason(nonStreamErr.message || streamErr.message)
        const fallback = generateFallbackResponse(userText, userProfile, testResults, streakData, mlBackendResult)
        if (started && replyIndex >= 0) {
          setMessages(prev => {
            const next = [...prev]
            next[replyIndex] = { ...next[replyIndex], text: fallback }
            return next
          })
        } else {
          setMessages(prev => [...prev, {
            role: 'assistant', text: fallback,
            time: new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }),
          }])
        }
      }
    } finally {
      setLoading(false)
    }
  }, [input, loading, messages, userProfile, testResults, streakData, dailyTasks, rlState, mlBackendResult])

  // Auto-send a prefilled question (e.g. arriving from a Career Orientation card)
  useEffect(() => {
    const prefill = location.state?.prefillQuestion
    if (prefill && messages.length > 0) {
      send(prefill)
      navigate(location.pathname, { replace: true, state: {} })
    }
  }, [location.state, messages.length]) // eslint-disable-line

  function startVoice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return alert('Voice input works in Chrome or Edge.')
    const r = new SR(); r.lang = 'en-IN'
    r.onresult = e => { setInput(e.results[0][0].transcript); setListening(false) }
    r.onerror = r.onend = () => setListening(false)
    r.start(); setListening(true)
  }

  function speakText(text) {
    if (!window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text.replace(/<[^>]*>/g,'').slice(0,600))
    u.lang = 'en-IN'; u.rate = 0.92
    window.speechSynthesis.speak(u)
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight:'100vh', display:'flex', flexDirection:'column' }}>
      <Navbar />

      <div style={{
        flex:1, display:'flex', maxWidth:1240, width:'100%',
        margin:'0 auto', padding:'0 16px 24px', gap:20,
      }}>

        {/* SIDEBAR */}
        <aside style={{ width:230, flexShrink:0, paddingTop:24, display:'flex', flexDirection:'column', gap:12 }}>

          {/* Student card */}
          <TiltCard className="card depth-card p-4" max={6} style={{ textAlign:'center' }}>
            <div style={{
              width:52, height:52, borderRadius:16, margin:'0 auto 10px',
              background:'linear-gradient(135deg,#4F6EF7,#7C3AED)',
              display:'flex', alignItems:'center', justifyContent:'center',
              boxShadow:'0 4px 16px rgba(79,110,247,0.3)', fontSize:22, color:'white',
              fontFamily:'DM Sans', fontWeight:900,
            }}>
              {(userProfile?.name || 'S')[0].toUpperCase()}
            </div>
            <p style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:14, color:'var(--ink)', marginBottom:2 }}>{userProfile?.name || 'Student'}</p>
            <p style={{ fontFamily:'Inter', fontSize:11, color:'var(--ink-3)', marginBottom:10 }}>
              {userProfile?.class ? `Class ${userProfile.class}` : '—'} · {userProfile?.board || '—'}
            </p>
            <span style={{
              fontFamily:'DM Sans', fontWeight:700, fontSize:11, color:'var(--primary)',
              background:'var(--primary-bg)', border:'1px solid var(--primary-border)',
              borderRadius:999, padding:'3px 12px',
            }}>Lv.{level.num} {level.title}</span>
          </TiltCard>

          {/* Stats */}
          <div className="card depth-card p-4">
            <p style={{ fontFamily:'Inter', fontSize:10, fontWeight:700, color:'var(--ink-4)', textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:10 }}>Overview</p>
            {[
              { label:'Avg Score',    val: avgScore != null ? `${avgScore}%` : '—',           color: avgScore >= 70 ? 'var(--success)' : avgScore >= 50 ? 'var(--warning)' : avgScore != null ? 'var(--error)' : 'var(--ink-3)' },
              { label:'Engagement',  val: avgEngagement != null ? `${avgEngagement}/100` : '—', color:'var(--primary)' },
              { label:'Streak',      val: `🔥 ${streakData?.streak || 0}d`,                   color:'var(--accent)' },
              { label:'Total XP',    val: `${xp} XP`,                                         color:'var(--warning)' },
              { label:'Tests Taken', val: testResults.length,                                  color:'var(--ink)' },
            ].map(s => (
              <div key={s.label} style={{ display:'flex', justifyContent:'space-between', padding:'5px 0', borderBottom:'1px solid var(--border)' }}>
                <span style={{ fontFamily:'Inter', fontSize:12, color:'var(--ink-3)' }}>{s.label}</span>
                <span style={{ fontFamily:'DM Sans', fontSize:12, fontWeight:700, color:s.color }}>{s.val}</span>
              </div>
            ))}
          </div>

          {/* Stream */}
          <TiltCard className="card depth-card p-4" max={6} style={{ borderLeft:'3px solid var(--primary)' }}>
            <p style={{ fontFamily:'Inter', fontSize:10, fontWeight:700, color:'var(--ink-4)', textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:8 }}>Recommended Stream</p>
            <p style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:16, color:'var(--primary)', marginBottom:6, display:'flex', alignItems:'center', gap:6 }}>
              {streamName}
              {/* Hidden dev indicator — reveals prediction source (ML backend vs
                  local on-device predictor) only on hover. Deliberately
                  unlabeled/low-opacity so it stays out of a student's way. */}
              <span
                title={mlBackendResult ? 'Source: ML backend (stridon-backend)' : 'Source: local on-device predictor (backend unreachable/unused)'}
                style={{
                  width:6, height:6, borderRadius:'50%', flexShrink:0, cursor:'help',
                  background: mlBackendResult ? '#22C55E' : '#94A3B8',
                  opacity:0.55,
                }}
              />
            </p>
            <div style={{ height:5, borderRadius:99, background:'var(--border)' }}>
              <div style={{ height:'100%', borderRadius:99, width:`${streamConf}%`, background:'var(--primary)', transition:'width .8s ease' }} />
            </div>
            <p style={{ fontFamily:'Inter', fontSize:11, color:'var(--ink-4)', marginTop:4 }}>{streamConf}% match</p>
          </TiltCard>

          {/* Subjects */}
          {subjectStats.length > 0 && (
            <div className="card depth-card p-4">
              <p style={{ fontFamily:'Inter', fontSize:10, fontWeight:700, color:'var(--ink-4)', textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:10 }}>Subject Performance</p>
              {subjectStats.map(s => {
                const col = s.avg >= 75 ? 'var(--success)' : s.avg >= 50 ? 'var(--warning)' : 'var(--error)'
                return (
                  <div key={s.id} style={{ marginBottom:9 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', marginBottom:3 }}>
                      <span style={{ fontFamily:'Inter', fontSize:12, color:'var(--ink-2)' }}>{s.label}</span>
                      <span style={{ fontFamily:'DM Sans', fontSize:12, fontWeight:700, color:col }}>{s.avg}%</span>
                    </div>
                    <div style={{ height:4, borderRadius:99, background:'var(--border)' }}>
                      <div style={{ width:`${s.avg}%`, height:'100%', borderRadius:99, background:col, transition:'width .6s ease' }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Tasks */}
          {dailyTasks.length > 0 && (
            <div className="card depth-card p-4">
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                <p style={{ fontFamily:'Inter', fontSize:10, fontWeight:700, color:'var(--ink-4)', textTransform:'uppercase', letterSpacing:'0.07em' }}>Today's Tasks</p>
                <span style={{ fontFamily:'DM Sans', fontSize:11, fontWeight:700, color:'var(--primary)' }}>
                  {dailyTasks.filter(t=>t.completed).length}/{dailyTasks.length}
                </span>
              </div>
              {dailyTasks.slice(0,4).map((t,i) => (
                <div key={i} style={{ display:'flex', gap:6, marginBottom:7, alignItems:'flex-start' }}>
                  <span style={{ fontSize:11, flexShrink:0, marginTop:1 }}>{t.completed ? '✅' : '⬜'}</span>
                  <span style={{ fontFamily:'Inter', fontSize:12, color: t.completed ? 'var(--ink-4)' : 'var(--ink-2)', textDecoration: t.completed ? 'line-through' : 'none', lineHeight:1.4 }}>{t.title}</span>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* CHAT */}
        <div style={{ flex:1, display:'flex', flexDirection:'column', paddingTop:24, minWidth:0 }}>

          {/* Header */}
          <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:12 }}>
            <div style={{
              width:46, height:46, borderRadius:14,
              background:'linear-gradient(135deg,#4F6EF7,#7C3AED)',
              display:'flex', alignItems:'center', justifyContent:'center',
              boxShadow:'0 4px 16px rgba(79,110,247,0.3)', fontSize:22,
            }}>🎓</div>
            <div>
              <h1 style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:22, color:'var(--ink)', margin:0, lineHeight:1.1 }}>STRIDON Mentor</h1>
              <p style={{ fontFamily:'Inter', fontSize:12, color:'var(--ink-3)', margin:'2px 0 0', display:'flex', alignItems:'center', gap:5 }}>
                <span style={{
                  width:6, height:6, borderRadius:'50%', display:'inline-block',
                  background: aiStatus === 'live' ? '#22C55E' : aiStatus === 'error' || aiStatus === 'no_key' ? '#EF4444' : '#F59E0B',
                }} />
                {aiStatus === 'live' ? `Live AI${activeProvider ? ' · ' + activeProvider : ''} · Always available`
                  : aiStatus === 'error' || aiStatus === 'no_key' ? 'Offline mode — see note below'
                  : 'Knows your full profile · Always available'}
              </p>
            </div>
          </div>

          {(aiStatus === 'error' || aiStatus === 'no_key') && (() => {
            const { title, hint } = explainAiError(aiStatus === 'no_key' ? 'NO_API_KEY' : aiErrorReason)
            const configured = getConfiguredProviderNames()
            return (
              <div className="mb-4" style={{
                display:'flex', gap:10, alignItems:'flex-start',
                background:'#FEF2F2', border:'1px solid #FECACA', borderRadius:12,
                padding:'12px 14px', animation:'mFadeUp .25s ease',
              }}>
                <span style={{ fontSize:16, lineHeight:1 }}>⚠️</span>
                <div style={{ flex:1 }}>
                  <p style={{ fontFamily:'Inter', fontSize:13, fontWeight:700, color:'#991B1B', margin:0 }}>{title}</p>
                  <p style={{ fontFamily:'Inter', fontSize:12, color:'#B91C1C', margin:'3px 0 0', lineHeight:1.5 }}>
                    {hint} I'm answering with pre-written offline advice instead of live AI until this is fixed.
                  </p>
                  <p style={{ fontFamily:'Inter', fontSize:11, color:'#B91C1C', margin:'6px 0 0', opacity:0.75 }}>
                    {configured.length > 0
                      ? `Tried: ${configured.join(', ')} — all failed. Add another provider's key in .env for automatic fallback.`
                      : 'No AI provider configured. Add VITE_GROQ_API_KEY and/or VITE_GEMINI_API_KEY in .env — set both for automatic fallback.'}
                  </p>
                </div>
              </div>
            )
          })()}

          {/* Quick questions */}
          {showQuick && messages.length <= 1 && (
            <div style={{ marginBottom:16, animation:'mFadeUp .3s ease' }}>
              <p style={{ fontFamily:'Inter', fontSize:11, fontWeight:600, color:'var(--ink-4)', textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:10 }}>
                What can I help you with?
              </p>
              <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:10 }}>
                {QUICK_CATEGORIES.map(cat => (
                  <button key={cat.label}
                    onClick={() => setActiveCategory(activeCategory === cat.label ? null : cat.label)}
                    style={{
                      fontFamily:'Inter', fontSize:12, fontWeight:600, cursor:'pointer',
                      padding:'6px 14px', borderRadius:999, transition:'all .15s',
                      background: activeCategory === cat.label ? cat.color : cat.bg,
                      color:      activeCategory === cat.label ? 'white'    : cat.color,
                      border: `1.5px solid ${cat.color}50`,
                    }}>
                    {cat.icon} {cat.label}
                  </button>
                ))}
              </div>
              {activeCategory && (
                <div style={{ display:'flex', gap:8, flexWrap:'wrap', animation:'mFadeUp .2s ease' }}>
                  {QUICK_CATEGORIES.find(c => c.label === activeCategory)?.questions.map((q, i) => (
                    <button key={i} onClick={() => send(q)}
                      style={{
                        fontFamily:'Inter', fontSize:12, color:'var(--ink-2)',
                        background:'var(--surface)', border:'1px solid var(--border)',
                        borderRadius:10, padding:'8px 14px', cursor:'pointer',
                        transition:'all .15s', textAlign:'left',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor='var(--primary)'; e.currentTarget.style.color='var(--primary)' }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor='var(--border)';  e.currentTarget.style.color='var(--ink-2)' }}>
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Messages */}
          <div style={{ flex:1, overflowY:'auto', display:'flex', flexDirection:'column', gap:16, marginBottom:12, paddingRight:2 }}>
            {messages.map((msg, i) => <Bubble key={i} msg={msg} onSpeak={speakText} />)}

            {loading && (
              <div style={{ display:'flex', gap:10, alignItems:'flex-end', animation:'mFadeUp .2s ease' }}>
                <div style={{ width:36, height:36, borderRadius:12, background:'linear-gradient(135deg,#4F6EF7,#7C3AED)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, flexShrink:0 }}>🎓</div>
                <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:'4px 18px 18px 18px', padding:'14px 18px', boxShadow:'var(--shadow-card)' }}>
                  <TypingDots />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input */}
          <div className="card depth-card p-3">
            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
              <button onClick={startVoice} disabled={listening} title="Voice input"
                style={{
                  width:40, height:40, borderRadius:12, flexShrink:0, fontSize:16,
                  background: listening ? '#FEE2E2' : 'var(--surface-2)',
                  border: `1px solid ${listening ? '#FCA5A5' : 'var(--border)'}`,
                  display:'flex', alignItems:'center', justifyContent:'center',
                  cursor: listening ? 'default' : 'pointer', transition:'all .15s',
                }}>
                {listening ? '🎙️' : '🎤'}
              </button>

              <input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
                placeholder={`Ask me anything, ${userProfile?.name?.split(' ')[0] || 'there'}…`}
                disabled={loading}
                className="input-field flex-1"
                style={{ margin:0, borderRadius:12 }}
              />

              <button onClick={() => send()} disabled={loading || !input.trim()}
                style={{
                  width:40, height:40, borderRadius:12, flexShrink:0, fontSize:20,
                  background: input.trim() ? 'linear-gradient(135deg,#4F6EF7,#7C3AED)' : 'var(--surface-2)',
                  border:'none', cursor: input.trim() ? 'pointer' : 'default',
                  display:'flex', alignItems:'center', justifyContent:'center',
                  boxShadow: input.trim() ? '0 2px 8px rgba(79,110,247,0.3)' : 'none',
                  opacity: loading ? 0.5 : 1, transition:'all .2s',
                }}>
                <span style={{ color: input.trim() ? 'white' : 'var(--ink-4)', fontSize:18 }}>↑</span>
              </button>
            </div>
            {listening && (
              <p style={{ fontFamily:'Inter', fontSize:11, color:'var(--accent)', marginTop:6, textAlign:'center' }}>
                🎙️ Listening… speak now
              </p>
            )}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes mDot {
          0%,80%,100%{transform:scale(0.5);opacity:0.3}
          40%{transform:scale(1.1);opacity:1}
        }
        @keyframes mFadeUp {
          from{opacity:0;transform:translateY(10px)}
          to{opacity:1;transform:translateY(0)}
        }
      `}</style>
    </div>
  )
}
