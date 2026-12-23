// src/pages/StreamExplanation.jsx — Phase 6 + 11: Data-Driven Stream Explanation + XAI
// NO external API calls — all explanations generated from local user data
import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import { useTestResults } from '../context/TestResultsContext'
import Navbar from '../components/Navbar'
import TiltCard from '../components/TiltCard'
import { predictStream } from '../lib/mlPredictor'
import { readStoredBackendResult } from '../lib/streamResult'
import { lazy, Suspense } from 'react'
import CareerOrientationModal from '../components/CareerOrientationModal'
import CareerCompareModal from '../components/CareerCompareModal'
const CareerConstellation = lazy(() => import('../components/CareerConstellation'))
import PressureCheck from '../components/PressureCheck'
import { CAREERS, computeCareerFit } from '../data/careerData'
import { readSaved, toggleSaved } from '../lib/savedCareers'
import { markCareerExplored } from '../lib/careerExploration'
import ShareResultButton from '../components/ShareResultButton'
import WhatIfSimulator from '../components/WhatIfSimulator'
import { computeMLFeatures } from '../data/questionnaire'
import { submitPredictionFeedback, hasRatedLocally, markRatedLocally } from '../lib/predictionFeedback'
const STREAM_META = {
  stem:       { name: 'Science (PCM/PCB)', color: '#4F6EF7', emoji: '⚗️', careers: ['Engineering','Medicine','Data Science','Research','Architecture'] },
  arts:       { name: 'Arts', color: '#EC4899', emoji: '🎨', careers: ['Design','Journalism','Psychology','Fine Arts','Media'] },
  commerce:   { name: 'Commerce',          color: '#F97316', emoji: '📈', careers: ['Finance','CA','MBA','Banking','Entrepreneurship'] },
  humanities: { name: 'Humanities',        color: '#16A34A', emoji: '📚', careers: ['Civil Services','Law','Teaching','Research','Diplomacy'] },
}
const LEARN_STYLE = {
  visual:      { name: 'Visual Learner',      icon: '👁️', note: 'diagrams, charts, and colour-coded notes resonate with you' },
  auditory:    { name: 'Auditory Learner',     icon: '🎧', note: 'you absorb information best through listening and discussion' },
  reading:     { name: 'Reading/Writing',      icon: '📖', note: 'written notes and in-depth reading are your natural habitat' },
  kinesthetic: { name: 'Kinesthetic Learner',  icon: '🛠️', note: 'hands-on experiments and problem-solving are where you thrive' },
}
const PERSONALITY = {
  analytical: { name: 'Analytical Thinker', icon: '🔬', note: 'you break every problem into logical, measurable pieces' },
  creative:   { name: 'Creative Mind',       icon: '🎨', note: 'you see solutions others miss using unconventional approaches' },
  methodical: { name: 'Methodical Worker',   icon: '📋', note: 'you build mastery through structured, step-by-step effort' },
  logical:    { name: 'Logical Reasoner',    icon: '🧩', note: 'pattern recognition and deductive reasoning define your thinking' },
  leader:     { name: 'Natural Leader',      icon: '🎯', note: 'you gravitate toward organising, directing, and inspiring others' },
  empathetic: { name: 'Empathetic Helper',   icon: '💙', note: 'your strength lies in understanding and supporting people' },
}

// ── Genuine Factor Analysis ──────────────────────────────────────────────────
// This used to be 5 hardcoded numbers (85/78/72/45/80) shown identically to
// every student no matter what they answered or what the model actually did
// — not real analysis, just decoration. It's now computed from the model's
// actual SHAP output when the Python backend answered (grouping the 17 raw
// features it was trained on into 4 human-readable categories — note "test
// performance" and "goal" aren't in that list because the trained model
// never sees them as inputs at all), or from the local fallback predictor's
// own genuinely-computed featureContributions when the backend was
// unreachable. Either way, every number here traces back to a real
// computation on this student's actual answers.
const prettifyFeature = (f) => f
  .replace('interest_', 'Interest: ')
  .replace('extracurricular_', 'Activity: ')
  .replace('_score', ' score')
  .replace(/_/g, ' ')
  .replace(/\b\w/g, l => l.toUpperCase())

const SHAP_FEATURE_GROUPS = {
  interest:        { label: 'Interest Pattern',       icon: '💡', desc: 'Your interest-question answers (Q17–19), weighted by how strongly the model used them', features: ['interest_science','interest_mathematics','interest_arts_culture','interest_business_economics','interest_social_humanities','interest_technology'] },
  personality:      { label: 'Personality & Soft Skills', icon: '🧠', desc: 'Your Big Five personality answers (Q6–15) as analytical/creative/leadership/etc. scores', features: ['personality','analytical_score','creativity_score','leadership_score','communication_score','problem_solving_score'] },
  learningStyle:    { label: 'Learning Style Match',   icon: '📚', desc: 'Your VARK learning-style answers (Q1–5)', features: ['learning_style'] },
  extracurricular:  { label: 'Extracurricular Signals', icon: '⚡', desc: 'Activity signals derived from your answers (interests, hands-on learning preference)', features: ['extracurricular_sports','extracurricular_music_dance','extracurricular_debate_mun','extracurricular_coding_robotics','extracurricular_ngo_social','extracurricular_science_club'] },
}

function computeXaiFactorsFromShap(featureImportance, streamName) {
  const grandTotalAbs = featureImportance.reduce((s, f) => s + Math.abs(f.shap_value), 0) || 1
  return Object.entries(SHAP_FEATURE_GROUPS).map(([key, group]) => {
    const matched = featureImportance.filter(f => group.features.includes(f.feature))
    const totalAbs = matched.reduce((s, f) => s + Math.abs(f.shap_value), 0)
    const signedSum = matched.reduce((s, f) => s + f.shap_value, 0)
    const weight = Math.round((totalAbs / grandTotalAbs) * 100)
    const score = totalAbs > 0 ? Math.round(50 + (signedSum / totalAbs) * 50) : 50
    const top = matched.length ? matched.reduce((a, b) => Math.abs(a.shap_value) > Math.abs(b.shap_value) ? a : b) : null
    const evidence = top
      ? `${prettifyFeature(top.feature)} (your answer: ${top.actual_value}) ${top.impact === 'positive' ? `pointed toward ${streamName}` : `pointed away from ${streamName}`}`
      : 'No strong signal from this factor in this prediction — the model relied mostly on the other factors.'
    return { key, label: group.label, icon: group.icon, weight, score, evidence, hasSignal: matched.length > 0 }
  })
}

function computeXaiFactorsFromLocal(localMlResult, userProfile, learn, person, avgOverall, testResults) {
  const c = localMlResult?.featureContributions || {}
  const maxContribution = Math.max(...Object.values(c), 1)
  const scaledScore = (v) => Math.round((v / maxContribution) * 100)
  return [
    { key: 'interestArea', label: 'Interest Pattern', icon: '💡', weight: 35, score: scaledScore(c.interestArea || 0),
      evidence: `Interest area "${userProfile?.interestArea || 'stem'}" — local predictor weight ${c.interestArea ?? 0} pts` },
    { key: 'personality', label: 'Personality Alignment', icon: '🧠', weight: 25, score: scaledScore(c.personality || 0),
      evidence: `${person.name}: ${person.note}` },
    { key: 'learningStyle', label: 'Learning Style Match', icon: '📚', weight: 18, score: scaledScore(c.learningStyle || 0),
      evidence: `${learn.name}: ${learn.note}` },
    { key: 'testPerformance', label: 'Subject Performance', icon: '📊', weight: 12, score: scaledScore(c.testPerformance || 0),
      evidence: avgOverall !== null ? `${avgOverall}% avg across ${testResults.length} tests` : 'No tests taken yet' },
    { key: 'goalAlignment', label: 'Goal Alignment', icon: '🎯', weight: 10, score: scaledScore(c.goalAlignment || 0),
      evidence: userProfile?.goal ? `"${userProfile.goal.slice(0,60)}" keyword-matched to this stream` : 'Set your goal in profile to use this factor' },
  ]
}

// ── Data-driven explanation generator ────────────────────────────────────────
// No API calls — builds rich narratives from user data, ML prediction, and test history

function generateDataDrivenExplanation(userProfile, testResults, mlResult, streamMeta, learnInfo, personInfo) {
  const name = userProfile?.name?.split(' ')[0] || 'Student'
  const personality = userProfile?.personality || 'analytical'
  const learningStyle = userProfile?.learningStyle || 'visual'
  const interestArea = userProfile?.interestArea || 'stem'
  const goal = userProfile?.goal || ''
  const favourites = userProfile?.favouriteSubjects || []
  const weakSubjects = userProfile?.weakSubjects || []
  const interests = userProfile?.interests || []
  const studyHours = userProfile?.studyHoursPerDay || 2
  const streamName = streamMeta.name
  const confidence = mlResult?.confidence || 75

  // Compute test performance stats
  const subjectPerf = testResults.reduce((acc, r) => {
    if (!acc[r.subjectLabel]) acc[r.subjectLabel] = []
    acc[r.subjectLabel].push(r.percentage)
    return acc
  }, {})
  const avgBySubject = Object.entries(subjectPerf).map(([s, scores]) => ({
    subject: s, avg: Math.round(scores.reduce((a,b)=>a+b,0)/scores.length),
  })).sort((a,b) => b.avg - a.avg)
  const topSubject = avgBySubject[0]
  const weakestTested = avgBySubject[avgBySubject.length - 1]
  const avgOverall = testResults.length ? Math.round(testResults.reduce((a,r) => a + r.percentage, 0) / testResults.length) : null
  const avgEng = testResults.length ? Math.round(testResults.reduce((a,r) => a + (r.engagementScore||0), 0) / testResults.length) : null

  // ── Paragraph 1: Cognitive profile insight ──────────────────────────────
  const cognitiveOpeners = {
    analytical_visual: `${name}, your mind works like a precision instrument — you instinctively convert abstract ideas into structured visual frameworks. The combination of analytical thinking with visual learning creates a rare cognitive profile: someone who doesn't just see patterns in data, but literally visualises the architecture of problems before solving them.`,
    analytical_auditory: `${name}, there's something distinctive about how your mind processes information — you think in logical chains, yet you absorb understanding most powerfully through conversation and verbal explanation. This analytical-auditory combination means you're the person who asks the question that reframes the entire discussion.`,
    analytical_reading: `${name}, your cognitive fingerprint reveals something powerful: an analytical mind that builds its deepest understanding through written text. While others skim, you extract layered meaning. This makes you someone who doesn't just learn — you construct comprehensive mental models from what you read, then stress-test them with logic.`,
    analytical_kinesthetic: `${name}, you possess an unusual cognitive combination — rigorous analytical thinking paired with a strong need to build and test things physically. You're not satisfied with theory alone; you need to take the equation apart and rebuild it with your hands. This makes you a natural engineer of solutions, not just a solver of problems.`,
    creative_visual: `${name}, your mind is a visual playground — you don't process the world linearly, you see it in compositions, colours, and spatial relationships. Combined with your creative instinct, this means you naturally generate original ideas by connecting visual patterns that others overlook entirely.`,
    creative_auditory: `${name}, creativity flows through you in a uniquely auditory way — you think in rhythms, tones, and conversational sparks. Where others need silence to concentrate, you often find your best ideas emerge through dialogue, brainstorming, or even overhearing an unrelated conversation that triggers a connection.`,
    creative_reading: `${name}, your creative mind draws its fuel from the written word — stories, articles, poetry, and ideas on paper become the raw material for your original thinking. You're the kind of person who reads one paragraph and immediately imagines three different ways it could be reimagined.`,
    creative_kinesthetic: `${name}, your creativity is deeply physical — you think through making, touching, and experimenting. Ideas don't feel real to you until they've been built, sketched, or prototyped. This hands-on creative instinct is exactly what separates innovators from theorists.`,
    methodical_visual: `${name}, you bring an extraordinary precision to everything you do, and your visual learning style means you organise this precision into clear, structured visual systems — charts, timelines, colour-coded plans. You don't just follow steps; you design the steps, and you make them beautiful.`,
    methodical_auditory: `${name}, your methodical nature combined with auditory processing creates someone who learns best through structured verbal instruction — lectures, step-by-step walkthroughs, and systematic discussions. You thrive when knowledge arrives in a clear, ordered sequence you can replay in your mind.`,
    methodical_reading: `${name}, your approach to learning is like a master architect reading blueprints — systematic, thorough, and precise. You don't just read; you annotate, categorise, and build comprehensive written notes that become your personal knowledge system. This methodical-reading combination is exceptionally powerful for deep academic mastery.`,
    methodical_kinesthetic: `${name}, you combine methodical discipline with a hands-on learning drive that produces exceptional results. You build understanding through careful, step-by-step practice — each attempt more refined than the last. Where others rush to finish, you focus on perfecting each stage before moving forward.`,
    logical_visual: `${name}, your mind operates like a visual logic engine — you see cause-and-effect chains as diagrams, and you instinctively map relationships between concepts in spatial terms. This logical-visual combination means you can spot inconsistencies in an argument by literally "seeing" where the structure breaks.`,
    logical_auditory: `${name}, logic is your native language, and you sharpen it through dialogue. You're the student who genuinely learns through debate — testing ideas by voicing them, hearing counterarguments, and refining your position in real time. This makes your reasoning unusually robust.`,
    logical_reading: `${name}, your logical mind finds its strongest fuel in written reasoning — you can trace an argument through ten pages of text and identify exactly where the logic holds and where it fractures. This analytical reading capacity is a genuinely rare skill, one that ${streamName} rewards heavily.`,
    logical_kinesthetic: `${name}, you combine deductive reasoning with a builder's instinct — you don't just theorise about how things work, you construct and test them. Logic tells you what should happen; your kinesthetic drive compels you to verify it physically. This combination produces someone who truly understands systems from the inside out.`,
    leader_visual: `${name}, your leadership instinct is amplified by visual intelligence — you don't just direct others, you paint a picture of where the team is heading. People follow you because you make the destination visible, tangible, and exciting. This visual-leadership combination is exactly what great project leaders need.`,
    leader_auditory: `${name}, your natural leadership style is deeply communicative — you inspire through speaking, listening, and verbal connection. You're the person who pulls a disorganised group together through one clear, motivating conversation. This auditory-leadership combination makes you exceptionally persuasive.`,
    leader_reading: `${name}, your leadership is built on a foundation of deep knowledge — you lead by knowing more, having read more, and understanding the full context of every decision. People trust your direction because they can sense the depth of preparation behind your confidence.`,
    leader_kinesthetic: `${name}, you lead by doing — not by delegation alone, but by jumping in, getting your hands dirty, and showing the way through action. This kinesthetic leadership style earns immediate respect and produces teams that don't just plan but actually build and deliver.`,
    empathetic_visual: `${name}, your empathetic nature combined with visual learning creates a unique sensitivity — you notice the small visual cues that reveal how people are really feeling. You read body language, facial expressions, and environmental details that others miss, making you exceptionally perceptive.`,
    empathetic_auditory: `${name}, empathy flows naturally through your ears — you hear not just words, but the emotions behind them. Tone, hesitation, enthusiasm, doubt — you process all of it. Combined with your deep care for others, this makes you someone people instinctively trust with their concerns.`,
    empathetic_reading: `${name}, your empathy is enriched by a reading mind that absorbs diverse perspectives through written stories and accounts. You understand people not just through direct interaction, but through the literature, case studies, and narratives you've absorbed — giving you a uniquely broad empathetic intelligence.`,
    empathetic_kinesthetic: `${name}, your empathy is action-oriented — you don't just feel for others, you immediately move to help. This kinesthetic empathy means you express care through doing: helping, building, creating solutions for people's problems. It's a powerful combination that drives meaningful impact.`,
  }

  const cogKey = `${personality}_${learningStyle}`
  const para1 = cognitiveOpeners[cogKey] || cognitiveOpeners.analytical_visual

  // ── Paragraph 2: Why this stream ───────────────────────────────────────
  let para2 = ''
  const interestList = interests.slice(0, 3).join(', ')
  const favSubjList = favourites.slice(0, 3).join(', ')

  const testContext = topSubject
    ? `Your ${topSubject.subject} performance — averaging ${topSubject.avg}% across ${subjectPerf[topSubject.subject].length} test${subjectPerf[topSubject.subject].length > 1 ? 's' : ''} — is a clear signal.`
    : `As you take more tests, your subject performance will further validate this recommendation.`

  const engContext = avgEng !== null
    ? ` Your engagement score of ${avgEng}/100 shows you ${avgEng >= 70 ? 'bring genuine focus and sustained attention' : avgEng >= 40 ? 'maintain consistent engagement' : 'have room to build deeper focus'} during assessments.`
    : ''

  const confidenceContext = confidence >= 80
    ? `With ${confidence}% confidence from our analysis, this isn't a tentative suggestion — it's a strong alignment.`
    : confidence >= 60
    ? `At ${confidence}% confidence, the data shows a clear directional match with meaningful alignment across multiple factors.`
    : `While the analysis shows ${confidence}% confidence, multiple factors consistently point in this direction, and the alignment will strengthen as more data is collected.`

  const streamReasons = {
    stem: `Your fascination with ${interestList || 'technology and scientific inquiry'} places you firmly in the scientific domain. ${testContext}${engContext} ${streamName} is built for minds that need to understand *how* things work — not just that they work. ${favSubjList ? `Your strength in ${favSubjList} provides the exact academic foundation this stream demands.` : 'The subjects in this stream are designed to reward exactly your kind of thinking.'} ${confidenceContext}`,
    arts: `Your gravitational pull toward ${interestList || 'creative expression and design'} reveals an artistic sensibility that goes beyond hobby-level interest — it's a cognitive orientation. ${testContext}${engContext} ${streamName} doesn't just accommodate creative minds — it's the only academic path that treats creativity as a primary skill rather than a secondary one. ${favSubjList ? `Your engagement with ${favSubjList} shows you already naturally invest in the areas this stream develops.` : 'This stream channels your creative instincts into structured mastery.'} ${confidenceContext}`,
    commerce: `Your interest in ${interestList || 'business, finance, and strategic thinking'} points to a mind that sees systems, incentives, and opportunity where others see just numbers. ${testContext}${engContext} ${streamName} transforms this instinct into professional expertise — it's where analytical thinking meets real-world impact. ${favSubjList ? `Your proficiency in ${favSubjList} gives you a strong quantitative foundation for commercial thinking.` : 'The subjects in Commerce are designed to convert your strategic thinking into actionable business skills.'} ${confidenceContext}`,
    humanities: `Your drawn to ${interestList || 'understanding people, societies, and the forces that shape human experience'} reflects a mind that thinks in contexts, causes, and consequences. ${testContext}${engContext} ${streamName} is the only academic path where understanding *why* things happen is valued as much as understanding *what* happens. ${favSubjList ? `Your strength in ${favSubjList} demonstrates the kind of contextual intelligence this stream actively rewards.` : 'Humanities subjects are uniquely designed for minds that connect historical patterns with present-day implications.'} ${confidenceContext}`,
  }

  para2 = streamReasons[interestArea] || streamReasons.stem

  // ── Paragraph 3: Weakness reframe + goal inspiration ───────────────────
  const weakSubj = weakSubjects[0] || weakestTested?.subject || 'your challenging areas'
  const weakReframe = weakSubjects.length > 0
    ? `Regarding ${weakSubj} — what feels like a weakness right now is actually untapped potential that ${streamName} will approach from the angle that suits your ${learnInfo.name.toLowerCase()} style best. In ${streamName}, you won't study ${weakSubj} the same way you have before — you'll encounter it through the lens of ${interestArea === 'stem' ? 'applied problem-solving and real-world applications' : interestArea === 'arts' ? 'creative interpretation and expressive analysis' : interestArea === 'commerce' ? 'practical case studies and market scenarios' : 'contextual understanding and societal frameworks'}, which changes everything.`
    : `Every student has areas that feel challenging — in ${streamName}, those challenges are approached through ${interestArea === 'stem' ? 'hands-on experimentation and logical frameworks' : interestArea === 'arts' ? 'creative exploration and personal interpretation' : interestArea === 'commerce' ? 'practical case studies and real scenarios' : 'contextual analysis and real-world connections'} that align with how your mind naturally works.`

  const goalInspiration = goal
    ? ` Your dream of "${goal.length > 80 ? goal.slice(0,80) + '…' : goal}" isn't just compatible with ${streamName} — this stream was specifically designed to build the expertise, discipline, and perspective that makes that dream achievable. Every subject you study, every test you take, and every concept you master is a direct step on that path.`
    : ` ${streamName} opens doors to careers in ${streamMeta.careers.slice(0, 3).join(', ')} — each of which values the exact cognitive strengths your profile reveals. With ${studyHours} hours of daily study and consistent effort, you have the foundation to excel.`

  const para3 = weakReframe + goalInspiration

  return [para1, para2, para3].join('\n\n')
}


export default function StreamExplanation() {
  const { userProfile } = useAuth()
  const { results: testResults } = useTestResults()
  const [activeTab, setActiveTab] = useState('overview')
  const [animIn, setAnimIn]       = useState(false)
  const [selectedCareer, setSelectedCareer] = useState(null)
  const [mapView, setMapView] = useState('3d')
  const [compareList, setCompareList] = useState([])
  const [showCompare, setShowCompare] = useState(false)
  const [savedList, setSavedList] = useState(() => readSaved())

  // The ⭐ save toggle lives inside CareerOrientationModal — refresh our
  // local copy whenever that modal closes (it's the only place saves change).
  function openCareer(name) {
    markCareerExplored(name)
    setSelectedCareer(name)
  }
  function closeCareerModal() {
    setSelectedCareer(null)
    setSavedList(readSaved())
  }

  useEffect(() => { setTimeout(() => setAnimIn(true), 80) }, [])

  const learn   = LEARN_STYLE[userProfile?.learningStyle] || LEARN_STYLE.visual
  const person  = PERSONALITY[userProfile?.personality] || PERSONALITY.analytical

  const subjectPerf = testResults.reduce((acc, r) => {
    if (!acc[r.subjectLabel]) acc[r.subjectLabel] = []
    acc[r.subjectLabel].push(r.percentage)
    return acc
  }, {})
  const avgBySubject = Object.entries(subjectPerf).map(([s, scores]) => ({
    subject: s, avg: Math.round(scores.reduce((a,b)=>a+b,0)/scores.length), attempts: scores.length,
  })).sort((a,b) => b.avg - a.avg)
  const topSubject = avgBySubject[0]?.subject
  const avgOverall = testResults.length ? Math.round(testResults.reduce((a,r)=>a+r.percentage,0)/testResults.length) : null
  const avgEng     = testResults.length ? Math.round(testResults.reduce((a,r)=>a+(r.engagementScore||0),0)/testResults.length) : null

  // ML result: prefer Python backend result (stored in localStorage after
  // questionnaire), falling back to the local rule-based predictor if the
  // backend was unavailable. The normalize/read logic lives in
  // lib/streamResult.js so PressureCheck resolves the exact same result
  // instead of re-deriving its own (which is how the headline and the
  // Pressure Check card ended up naming two different streams).
  const [mlResult] = useState(readStoredBackendResult)

  // Fallback to local predictor if no backend result
  const localMlResult = predictStream(userProfile, testResults)
  const effectiveMlResult = mlResult || localMlResult || {
    recommended: 'stem', confidence: 70,
    probabilities: { stem: 70, arts: 10, commerce: 15, humanities: 5 },
    modelInfo: 'Default', fromBackend: false,
  }

  // The headline stream must be the model's actual prediction
  // (effectiveMlResult.recommended) — this used to read userProfile.interestArea
  // instead (the raw majority-vote interest-question bucket), which is a much
  // weaker signal the trained model only partially agrees with. That mismatch
  // is why the stream name shown here could disagree with the Mentor sidebar
  // and Dashboard, which already read the real prediction correctly.
  const stream = STREAM_META[effectiveMlResult.recommended] || STREAM_META.stem

  // What-If Simulator's baseline — the exact same feature derivation the
  // questionnaire itself used (computeMLFeatures), recomputed from the raw
  // stored answers so sliders start at the student's real values, not a
  // guess. Only meaningful when the backend actually answered (see
  // WhatIfSimulator.jsx's header comment on why the local predictor isn't a
  // valid substitute here).
  const whatIfBaseline = useMemo(() => (
    userProfile?.questionnaireAnswers ? computeMLFeatures(userProfile.questionnaireAnswers) : null
  ), [userProfile])

  // Generate explanation from data (memoized — recalculates only when inputs change)
  const explanation = useMemo(() =>
    generateDataDrivenExplanation(userProfile, testResults, effectiveMlResult, stream, learn, person),
    [userProfile, testResults, effectiveMlResult, stream, learn, person]
  )

  const xaiFactors = useMemo(() => {
    if (effectiveMlResult.fromBackend && effectiveMlResult.feature_importance?.length > 0) {
      return computeXaiFactorsFromShap(effectiveMlResult.feature_importance, stream.name)
    }
    return computeXaiFactorsFromLocal(localMlResult, userProfile, learn, person, avgOverall, testResults)
  }, [effectiveMlResult, localMlResult, userProfile, learn, person, avgOverall, testResults, stream])

  const tabs = [
    { id:'overview',     label:'🧠 Overview' },
    { id:'explanation',  label:'✨ Stream Analysis' },
    { id:'xai',          label:'🔬 Why This Stream' },
    { id:'careers',      label:'🧭 Explore Careers' },
    { id:'saved',        label:`⭐ Saved${savedList.length ? ` (${savedList.length})` : ''}` },
    { id:'pressure',     label:'🪞 Pressure Check' },
    { id:'profile',      label:'👤 Profile Factors' },
  ]

  if (!userProfile?.questionnaireCompleted) return (
    <div style={{ minHeight:'100vh', background:'var(--bg)' }}>
      <Navbar />
      <main className="max-w-lg mx-auto px-4 pt-24 text-center">
        <div style={{ fontSize:60, marginBottom:16 }} className="animate-float">🔒</div>
        <h2 style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:22, color:'var(--ink)', marginBottom:8 }}>
          Complete your assessment first
        </h2>
        <p style={{ fontFamily:'Inter', fontSize:14, color:'var(--ink-3)', marginBottom:24, lineHeight:1.6 }}>
          Your AI stream explanation is built from your 23-question behavioural assessment. Complete it once to unlock this page permanently.
        </p>
        <a href="/questionnaire" className="btn-primary text-sm px-6 py-3 inline-flex">Take Assessment →</a>
      </main>
    </div>
  )

  return (
    <div style={{ minHeight:'100vh', background:'var(--bg)', overflow:'hidden' }}>
      <Navbar />
      {/* Ambient background */}
      <div style={{ position:'fixed', inset:0, pointerEvents:'none', zIndex:0, overflow:'hidden' }}>
        <div style={{ position:'absolute', top:'5%', left:'2%', width:500, height:500, borderRadius:'50%', background:`radial-gradient(circle,${stream.color}10 0%,transparent 70%)`, animation:'floatOrb 9s ease-in-out infinite' }} />
        <div style={{ position:'absolute', bottom:'5%', right:'2%', width:350, height:350, borderRadius:'50%', background:`radial-gradient(circle,${stream.color}07 0%,transparent 70%)`, animation:'floatOrb 11s ease-in-out infinite reverse' }} />
      </div>
      <style>{`
        @keyframes floatOrb{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-28px) scale(1.04)}}
        @keyframes shimText{0%{background-position:-200% center}100%{background-position:200% center}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
        .fade-up{animation:fadeUp .45s ease both}
        .d1{animation-delay:.05s}.d2{animation-delay:.10s}.d3{animation-delay:.16s}.d4{animation-delay:.22s}
      `}</style>

      <main className="relative z-10 max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className={`mb-6 fade-up ${animIn?'':'opacity-0'}`}>
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <div className="badge">✨ Personalised for you</div>
          </div>
          <h1 style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:34, lineHeight:1.15, marginBottom:8 }}>
            <span style={{ color:'var(--ink)' }}>Your </span>
            <span style={{ background:`linear-gradient(135deg,${stream.color},#7C3AED)`, WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', backgroundSize:'200% auto', animation:'shimText 4s linear infinite' }}>
              AI Stream Explanation
            </span>
          </h1>
          <p style={{ fontFamily:'Inter', fontSize:14, color:'var(--ink-3)', maxWidth:520 }}>
            Deeply personalised analysis of why <strong>{stream.name}</strong> aligns with your unique cognitive profile, backed by transparent AI reasoning.
          </p>
        </div>

        {/* Stream hero card */}
        <TiltCard className="card depth-card p-5 mb-5 fade-up d1" max={5} style={{ borderLeft:`4px solid ${stream.color}` }}>
          <div className="flex items-center gap-4 flex-wrap">
            <div style={{ fontSize:48 }} className="animate-float">{stream.emoji}</div>
            <div style={{ flex:1 }}>
              <p style={{ fontFamily:'Inter', fontSize:10, fontWeight:700, color:stream.color, textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4 }}>Recommended Stream</p>
              <h2 style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:26, color:'var(--ink)', marginBottom:6 }}>{stream.name}</h2>
              <div className="flex flex-wrap gap-2">
                {stream.careers.map(c => (
                  <button key={c} onClick={() => openCareer(c)} style={{ background:`${stream.color}15`, border:`1px solid ${stream.color}35`, color:stream.color, borderRadius:999, padding:'3px 12px', fontFamily:'Inter', fontSize:12, fontWeight:600, cursor:'pointer', transition:'transform .15s' }}
                    onMouseEnter={e=>e.currentTarget.style.transform='translateY(-1px)'} onMouseLeave={e=>e.currentTarget.style.transform='translateY(0)'}>
                    {c} →
                  </button>
                ))}
              </div>
              <p style={{ fontFamily:'Inter', fontSize:10.5, color:'var(--ink-4)', marginTop:6 }}>Tap a career for a full orientation — roadmap, exams, salary & fit</p>
            </div>
            <div style={{ textAlign:'right' }}>
              <p style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:36, color:stream.color, lineHeight:1 }}>{effectiveMlResult.confidence}%</p>
              <p style={{ fontFamily:'Inter', fontSize:11, color:stream.color, fontWeight:600 }}>{effectiveMlResult.confidence >= 75 ? 'Strong Match' : effectiveMlResult.confidence >= 55 ? 'Good Match' : 'Possible Match'}</p>
            </div>
          </div>
          <div className="flex justify-end mt-3 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
            <ShareResultButton
              name={userProfile?.name?.split(' ')[0] || 'Student'}
              headline={`${stream.name} — ${effectiveMlResult.confidence}% Match`}
              subheadline={userProfile?.goal ? `Goal: ${userProfile.goal}` : 'AI-powered stream recommendation'}
              statLabel="Confidence"
              statValue={`${effectiveMlResult.confidence}%`}
              filename="stridon-stream-match"
              className="btn-ghost text-xs"
              style={{ padding: '6px 14px' }}
            />
          </div>
        </TiltCard>

        {/* Tabs */}
        <div className="flex gap-1 mb-5 p-1 rounded-xl w-fit fade-up d2" style={{ background:'var(--surface-2)', border:'1px solid var(--border)', flexWrap:'wrap' }}>
          {tabs.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
              fontFamily:'Inter', fontSize:12, fontWeight:activeTab===tab.id?600:400,
              color:activeTab===tab.id?'var(--primary)':'var(--ink-3)',
              background:activeTab===tab.id?'var(--surface)':'transparent',
              border:activeTab===tab.id?'1px solid var(--primary-border)':'1px solid transparent',
              borderRadius:10, padding:'6px 12px', cursor:'pointer', transition:'all .15s',
            }}>{tab.label}</button>
          ))}
        </div>

        {/* ── OVERVIEW ── */}
        {activeTab === 'overview' && (
          <div className="animate-fade-in space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { icon:learn.icon, label:'Learning Style', value:learn.name, note:learn.note, color:'#0EA5E9' },
                { icon:person.icon, label:'Personality',   value:person.name, note:person.note, color:'#7C3AED' },
                { icon:'🎯', label:'Your Goal', value:userProfile?.goal?`"${userProfile.goal.slice(0,50)}${userProfile.goal.length>50?'…':''}"`:'Not set yet', note:`${userProfile?.class||''} · ${userProfile?.board||''}`, color:stream.color },
              ].map((card,i) => (
                <TiltCard key={i} className="card depth-card p-5" style={{ borderTop:`3px solid ${card.color}`, animation:`fadeUp .4s ease ${i*.08}s both` }}>
                  <div style={{ fontSize:26, marginBottom:8 }}>{card.icon}</div>
                  <p style={{ fontFamily:'Inter', fontSize:10, fontWeight:600, color:card.color, textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:4 }}>{card.label}</p>
                  <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:15, color:'var(--ink)', marginBottom:4 }}>{card.value}</p>
                  <p style={{ fontFamily:'Inter', fontSize:12, color:'var(--ink-3)', lineHeight:1.5 }}>{card.note}</p>
                </TiltCard>
              ))}
            </div>

            {/* Close-call uncertainty banner — shown when the top two streams
                are within 15 points of each other, so the student doesn't
                mistake a genuinely close model output for a confident one. */}
            {effectiveMlResult.fromBackend && effectiveMlResult.reasoning?.close_call && (
              <div className="card p-4" style={{ background:'#FFFBEB', border:'1px solid #FDE68A' }}>
                <div className="flex items-start gap-3">
                  <span style={{ fontSize:20 }}>⚖️</span>
                  <div>
                    <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:13, color:'#92400E', marginBottom:3 }}>
                      This is a close call — only {effectiveMlResult.reasoning.close_call_gap} points apart
                    </p>
                    <p style={{ fontFamily:'Inter', fontSize:12.5, color:'#92400E', lineHeight:1.6 }}>
                      {effectiveMlResult.reasoning.alternative_streams}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Stream match breakdown */}
            <div className="card p-5">
              <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:14, color:'var(--ink)', marginBottom:12 }}>🎯 Stream Match Breakdown</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(effectiveMlResult.probabilities).map(([s, pct]) => {
                  const colors = { stem:'#4F6EF7', arts:'#EC4899', commerce:'#F97316', humanities:'#16A34A' }
                  const labels = { stem:'Science', arts:'Arts', commerce:'Commerce', humanities:'Humanities' }
                  const isTop = s === effectiveMlResult.recommended
                  return (
                    <div key={s} className="text-center p-3 rounded-xl" style={{ background: isTop ? `${colors[s]}12` : 'var(--surface-2)', border: isTop ? `2px solid ${colors[s]}40` : '1px solid var(--border)' }}>
                      <p style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:22, color:colors[s], lineHeight:1 }}>{pct}%</p>
                      <p style={{ fontFamily:'Inter', fontSize:11, color:'var(--ink-4)', marginTop:4 }}>{labels[s]}</p>
                      {isTop && <p style={{ fontFamily:'Inter', fontSize:9, color:colors[s], fontWeight:700, marginTop:2 }}>RECOMMENDED</p>}
                    </div>
                  )
                })}
              </div>
            </div>

            {testResults.length > 0 && (
              <div className="card p-5">
                <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:14, color:'var(--ink)', marginBottom:12 }}>📊 Performance Snapshot</p>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label:'Tests Taken',  value:testResults.length,     color:'var(--primary)' },
                    { label:'Avg Score',    value:`${avgOverall}%`,       color:avgOverall>=70?'#16A34A':'#F59E0B' },
                    { label:'Avg Engagement', value:`${avgEng}/100`,      color:'#7C3AED' },
                  ].map((s,i) => (
                    <div key={i} className="text-center p-3 rounded-xl" style={{ background:'var(--surface-2)', border:'1px solid var(--border)' }}>
                      <p style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:22, color:s.color, lineHeight:1 }}>{s.value}</p>
                      <p style={{ fontFamily:'Inter', fontSize:11, color:'var(--ink-4)', marginTop:4 }}>{s.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <PredictionFeedbackWidget
              uid={userProfile?.uid}
              recommendedStream={effectiveMlResult.recommended_stream || effectiveMlResult.recommended}
              confidence={effectiveMlResult.confidence}
            />
          </div>
        )}

        {/* ── STREAM ANALYSIS (formerly AI Explanation) ── */}
        {activeTab === 'explanation' && (
          <div className="animate-fade-in">
            <div className="card p-7 mb-4 relative overflow-hidden">
              <div style={{ position:'absolute', top:0, left:0, right:0, height:3, background:`linear-gradient(90deg,${stream.color},#7C3AED,#EC4899)` }} />
              <div className="flex items-center gap-3 mb-5">
                <div style={{ width:38, height:38, borderRadius:10, background:`${stream.color}20`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:18 }}>🧬</div>
                <div>
                  <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:14, color:'var(--ink)' }}>Personalised for {userProfile?.name?.split(' ')[0]}</p>
                  <p style={{ fontFamily:'Inter', fontSize:11, color:'var(--ink-4)' }}>
                    {effectiveMlResult.confidence}% match confidence
                  </p>
                </div>
              </div>

              {/* ── ML Backend reasoning (rich structured output) ── */}
              {effectiveMlResult.fromBackend && effectiveMlResult.reasoning ? (
                <div className="space-y-5">
                  {/* Summary pill */}
                  <div className="p-4 rounded-xl" style={{ background:`${stream.color}10`, border:`1px solid ${stream.color}30` }}>
                    <p style={{ fontFamily:'Inter', fontSize:14, color:'var(--ink)', lineHeight:1.7 }}>
                      {effectiveMlResult.reasoning.summary}
                    </p>
                  </div>

                  {/* Stream overview */}
                  <div>
                    <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:13, color:'var(--ink)', marginBottom:6 }}>📚 About {effectiveMlResult.recommended_stream} Stream</p>
                    <p style={{ fontFamily:'Inter', fontSize:14, color:'var(--ink-2)', lineHeight:1.8 }}>{effectiveMlResult.reasoning.stream_overview}</p>
                  </div>

                  {/* Personality insight */}
                  <div>
                    <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:13, color:'var(--ink)', marginBottom:6 }}>🧠 Your Personality & Learning Profile</p>
                    <p style={{ fontFamily:'Inter', fontSize:14, color:'var(--ink-2)', lineHeight:1.8 }}>{effectiveMlResult.reasoning.personality_insight}</p>
                  </div>

                  {/* Key strengths */}
                  {effectiveMlResult.reasoning.key_strengths?.length > 0 && (
                    <div>
                      <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:13, color:'var(--ink)', marginBottom:8 }}>✅ Key Strengths</p>
                      <div className="space-y-2">
                        {effectiveMlResult.reasoning.key_strengths.map((s, i) => (
                          <div key={i} className="flex items-start gap-2 p-3 rounded-lg" style={{ background:'#F0FDF4', border:'1px solid #BBF7D0' }}>
                            <span style={{ color:'#16A34A', fontSize:14, marginTop:1 }}>✦</span>
                            <p style={{ fontFamily:'Inter', fontSize:13, color:'#166534', lineHeight:1.6 }}>{s}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Career paths */}
                  <div>
                    <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:13, color:'var(--ink)', marginBottom:8 }}>💼 Recommended Career Paths</p>
                    <div className="flex flex-wrap gap-2">
                      {effectiveMlResult.reasoning.career_paths?.map((c, i) => (
                        <button key={i} onClick={() => setSelectedCareer(c)} style={{ background:`${stream.color}15`, border:`1px solid ${stream.color}35`, color:stream.color, borderRadius:999, padding:'5px 14px', fontFamily:'Inter', fontSize:13, fontWeight:600, cursor:'pointer' }}>{c} →</button>
                      ))}
                    </div>
                  </div>

                  {/* Areas to develop */}
                  {effectiveMlResult.reasoning.areas_to_develop?.length > 0 && (
                    <div>
                      <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:13, color:'var(--ink)', marginBottom:8 }}>🔧 Areas to Work On</p>
                      <div className="space-y-2">
                        {effectiveMlResult.reasoning.areas_to_develop.map((a, i) => (
                          <div key={i} className="flex items-start gap-2 p-3 rounded-lg" style={{ background:'#FFFBEB', border:'1px solid #FDE68A' }}>
                            <span style={{ color:'#D97706', fontSize:14, marginTop:1 }}>⚡</span>
                            <p style={{ fontFamily:'Inter', fontSize:13, color:'#92400E', lineHeight:1.6 }}>{a}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Alternative stream note */}
                  {effectiveMlResult.reasoning.alternative_streams && (
                    <div className="p-4 rounded-xl" style={{ background:'var(--surface-2)', border:'1px solid var(--border)' }}>
                      <p style={{ fontFamily:'Inter', fontSize:13, color:'var(--ink-3)', lineHeight:1.7 }}>
                        🔀 {effectiveMlResult.reasoning.alternative_streams}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                /* ── Local predictor fallback ── */
                explanation.split('\n\n').filter(p=>p.trim()).map((para,i) => (
                  <p key={i} style={{ fontFamily:'Inter', fontSize:15, color:'var(--ink-2)', lineHeight:1.9, marginBottom:i<2?20:0, animation:`fadeUp .5s ease ${i*.12}s both` }}>{para.trim()}</p>
                ))
              )}
            </div>

            {/* Data points used */}
            <div className="card p-5">
              <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:13, color:'var(--ink)', marginBottom:10 }}>📋 Data Points Used in This Analysis</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { label: 'Personality', value: person.name, present: !!userProfile?.personality },
                  { label: 'Learning Style', value: learn.name, present: !!userProfile?.learningStyle },
                  { label: 'Interest Area', value: userProfile?.interestArea || '—', present: !!userProfile?.interestArea },
                  { label: 'Favourite Subjects', value: `${(userProfile?.favouriteSubjects||[]).length} selected`, present: (userProfile?.favouriteSubjects||[]).length > 0 },
                  { label: 'Test Performance', value: avgOverall !== null ? `${avgOverall}% avg` : 'No tests', present: testResults.length > 0 },
                  { label: 'Engagement Score', value: avgEng !== null ? `${avgEng}/100` : 'No data', present: avgEng !== null },
                  { label: 'Career Goal', value: userProfile?.goal ? '✓ Set' : 'Not set', present: !!userProfile?.goal },
                  { label: 'Weak Subjects', value: `${(userProfile?.weakSubjects||[]).length} identified`, present: (userProfile?.weakSubjects||[]).length > 0 },
                  { label: 'Study Hours', value: `${userProfile?.studyHoursPerDay || '—'} hrs/day`, present: !!userProfile?.studyHoursPerDay },
                ].map(d => (
                  <div key={d.label} className="flex items-center gap-2 p-2 rounded-lg" style={{ background:'var(--surface-2)', border:'1px solid var(--border)' }}>
                    <span style={{ fontSize:10, color: d.present ? 'var(--success)' : 'var(--ink-4)' }}>{d.present ? '●' : '○'}</span>
                    <div>
                      <p style={{ fontFamily:'Inter', fontSize:10, color:'var(--ink-4)' }}>{d.label}</p>
                      <p style={{ fontFamily:'DM Sans', fontSize:12, fontWeight:600, color:'var(--ink-2)' }}>{d.value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── XAI ── */}
        {activeTab === 'xai' && (
          <div className="animate-fade-in space-y-4">
            <div className="card p-6" style={{ background:`linear-gradient(135deg,${stream.color}06,rgba(124,58,237,.04))`, borderColor:`${stream.color}30` }}>
              <h3 style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:16, color:'var(--ink)', marginBottom:6 }}>🔬 How was this recommendation made?</h3>
              <p style={{ fontFamily:'Inter', fontSize:13, color:'var(--ink-3)', lineHeight:1.65 }}>
                Your stream recommendation comes from 5 weighted factors pulled from your profile and activity. Here's exactly what mattered, and how much each one counted.
              </p>
            </div>
            <div className="card p-6">
              <div className="flex items-center justify-between mb-1">
                <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:15, color:'var(--ink)' }}>Factor Analysis</p>
                <span style={{ fontFamily:'Inter', fontSize:10.5, color:'var(--ink-4)', display:'flex', alignItems:'center', gap:5 }}>
                  <span style={{ width:6, height:6, borderRadius:'50%', background: effectiveMlResult.fromBackend ? '#22C55E' : '#94A3B8' }} />
                  {effectiveMlResult.fromBackend ? 'From SHAP explainability on the trained model' : 'From local predictor (backend unreachable)'}
                </span>
              </div>
              <p style={{ fontFamily:'Inter', fontSize:11.5, color:'var(--ink-4)', marginBottom:16 }}>
                "counts for" = how much of the model's actual decision signal came from this group of answers. Score = whether that signal pointed toward {stream.name} or away from it.
              </p>
              <div className="space-y-5">
                {xaiFactors.map((factor, i) => {
                  const barColor = factor.score >= 75 ? '#16A34A' : factor.score >= 50 ? stream.color : '#F59E0B'
                  return (
                    <div key={factor.key} style={{ animation:`fadeUp .4s ease ${i*.07}s both`, opacity: factor.hasSignal === false ? 0.55 : 1 }}>
                      <div className="flex items-start justify-between mb-1.5 gap-3">
                        <div className="flex items-start gap-2.5 flex-1">
                          <span style={{ fontSize:18, flexShrink:0, marginTop:1 }}>{factor.icon}</span>
                          <div>
                            <p style={{ fontFamily:'DM Sans', fontWeight:600, fontSize:13, color:'var(--ink)', lineHeight:1 }}>{factor.label}</p>
                            <p style={{ fontFamily:'Inter', fontSize:11, color:'var(--ink-4)', marginTop:2, lineHeight:1.4 }}>{factor.evidence}</p>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:18, color:barColor, lineHeight:1 }}>{factor.score}%</p>
                          <p style={{ fontFamily:'Inter', fontSize:9, color:'var(--ink-4)', marginTop:1 }}>counts for {factor.weight}%</p>
                        </div>
                      </div>
                      <div style={{ height:7, borderRadius:99, background:'var(--border)', overflow:'hidden' }}>
                        <div style={{ height:'100%', borderRadius:99, width:`${factor.score}%`, background:`linear-gradient(90deg,${barColor},${barColor}88)`, transition:'width 1s ease' }} />
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="mt-5 p-4 rounded-xl" style={{ background:`${stream.color}10`, border:`1px solid ${stream.color}30` }}>
                <div className="flex items-center justify-between">
                  <div>
                    <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:14, color:'var(--ink)' }}>Overall Confidence</p>
                    <p style={{ fontFamily:'Inter', fontSize:12, color:'var(--ink-3)', marginTop:2 }}>
                      {effectiveMlResult.fromBackend ? "The trained model's own probability for this stream" : "The local predictor's own probability for this stream"}
                    </p>
                  </div>
                  <div style={{ textAlign:'right' }}>
                    <p style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:30, color:stream.color, lineHeight:1 }}>{effectiveMlResult.confidence}%</p>
                    <p style={{ fontFamily:'Inter', fontSize:11, color:stream.color, fontWeight:600 }}>{effectiveMlResult.confidence >= 75 ? 'Strong Match' : effectiveMlResult.confidence >= 55 ? 'Good Match' : 'Possible Match'}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Feature-level signal breakdown */}
            {effectiveMlResult.fromBackend && effectiveMlResult.feature_importance?.length > 0 && (
              <div className="card p-6">
                <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:15, color:'var(--ink)', marginBottom:4 }}>🔍 What Mattered Most</p>
                <p style={{ fontFamily:'Inter', fontSize:12, color:'var(--ink-3)', marginBottom:16, lineHeight:1.5 }}>
                  These are the specific signals from your profile that shaped this recommendation, ranked by how strongly each one pointed toward {effectiveMlResult.recommended_stream}.
                </p>
                <div className="space-y-4">
                  {effectiveMlResult.feature_importance.map((f, i) => {
                    const absVal = Math.abs(f.shap_value)
                    const maxShap = Math.max(...effectiveMlResult.feature_importance.map(x => Math.abs(x.shap_value)))
                    const barPct = Math.round((absVal / maxShap) * 100)
                    const isPos = f.impact === 'positive'
                    const barColor = isPos ? '#16A34A' : '#EF4444'
                    const featureLabel = f.feature
                      .replace('interest_', 'Interest: ')
                      .replace('extracurricular_', 'Activity: ')
                      .replace('_score', ' score')
                      .replace(/_/g, ' ')
                      .replace(/\b\w/g, l => l.toUpperCase())
                    return (
                      <div key={i} style={{ animation:`fadeUp .4s ease ${i*.05}s both` }}>
                        <div className="flex items-center justify-between mb-1.5 gap-3">
                          <div className="flex items-center gap-2 flex-1">
                            <span style={{ fontSize:11, color: isPos ? '#16A34A' : '#EF4444', fontWeight:700 }}>{isPos ? '▲' : '▼'}</span>
                            <p style={{ fontFamily:'Inter', fontSize:13, color:'var(--ink-2)' }}>{featureLabel}</p>
                          </div>
                          <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:12, color:'var(--ink-4)', flexShrink:0 }}>
                            {isPos ? 'Helped' : 'Held back'}
                          </p>
                        </div>
                        <div style={{ height:6, borderRadius:99, background:'var(--border)', overflow:'hidden' }}>
                          <div style={{ height:'100%', borderRadius:99, width:`${barPct}%`, background:barColor, transition:'width .8s ease' }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
                <p style={{ fontFamily:'Inter', fontSize:11, color:'var(--ink-4)', marginTop:12 }}>
                  ▲ Pointed toward {effectiveMlResult.recommended_stream} &nbsp;·&nbsp; ▼ Pointed toward a different stream
                </p>
              </div>
            )}

            {/* Model agreement — STRIDON's prediction is a soft-voting ensemble
                of two independent models (RandomForest, weighted 2x, and
                GradientBoosting, weighted 1x), not one opaque black box. This
                is a genuinely different transparency signal than SHAP/feature
                importance: it shows whether the two algorithms themselves
                actually agree, or whether the ensemble is resolving a split
                vote — data the backend always computed but never surfaced. */}
            {effectiveMlResult.fromBackend && effectiveMlResult.model_votes && (
              <div className="card p-6">
                <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:15, color:'var(--ink)', marginBottom:4 }}>🗳️ Model Agreement</p>
                <p style={{ fontFamily:'Inter', fontSize:12, color:'var(--ink-3)', marginBottom:16, lineHeight:1.5 }}>
                  STRIDON's prediction is a weighted vote between two independent models, not one black box. Here's how each voted before being combined.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  {[
                    { key:'random_forest', label:'Random Forest', icon:'🌲', vote:effectiveMlResult.model_votes.random_forest },
                    { key:'gradient_boosting', label:'Gradient Boosting', icon:'📈', vote:effectiveMlResult.model_votes.gradient_boosting },
                  ].map(m => (
                    <div key={m.key} className="p-4 rounded-xl" style={{ background:'var(--surface-2)', border:'1px solid var(--border)' }}>
                      <div className="flex items-center justify-between mb-2">
                        <span style={{ fontFamily:'Inter', fontSize:12, color:'var(--ink-3)' }}>{m.icon} {m.label}</span>
                        <span style={{ fontFamily:'Inter', fontSize:10, color:'var(--ink-4)', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:99, padding:'1px 8px' }}>weight ×{m.vote.weight}</span>
                      </div>
                      <p style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:18, color:'var(--ink)' }}>{m.vote.stream}</p>
                      <p style={{ fontFamily:'Inter', fontSize:11, color:'var(--ink-4)', marginTop:2 }}>{Math.round(m.vote.confidence*100)}% confidence</p>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 p-3 rounded-lg" style={{ background: effectiveMlResult.model_votes.agreement ? '#F0FDF4' : '#FFFBEB', border: `1px solid ${effectiveMlResult.model_votes.agreement ? '#BBF7D0' : '#FDE68A'}` }}>
                  <span style={{ fontSize:14 }}>{effectiveMlResult.model_votes.agreement ? '✅' : '↔️'}</span>
                  <p style={{ fontFamily:'Inter', fontSize:12.5, color: effectiveMlResult.model_votes.agreement ? '#166534' : '#92400E' }}>
                    {effectiveMlResult.model_votes.agreement
                      ? 'Both models independently agree on this stream — a strong signal.'
                      : `The models disagree — Random Forest is weighted higher (×2 vs ×1) and its ${effectiveMlResult.model_votes.random_forest.stream} vote is why the final call leans that way.`}
                  </p>
                </div>
              </div>
            )}

            {/* What-If Simulator — only when the trained model actually answered;
                see whatIfBaseline's comment above and WhatIfSimulator.jsx */}
            {effectiveMlResult.fromBackend && whatIfBaseline && (
              <WhatIfSimulator
                baselineFeatures={whatIfBaseline}
                studentName={userProfile?.name}
                studentId={userProfile?.uid}
                actualStream={effectiveMlResult.recommended_stream}
                actualConfidence={effectiveMlResult.confidence}
              />
            )}

            {/* Stream-by-stream match */}
            <div className="card p-6">
              <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:15, color:'var(--ink)', marginBottom:6 }}>📊 Stream-by-Stream Match</p>
              <p style={{ fontFamily:'Inter', fontSize:12, color:'var(--ink-3)', marginBottom:14 }}>
                How closely your profile matches each of the four streams.
              </p>
              <div className="space-y-3">
                {Object.entries(effectiveMlResult.probabilities).map(([s, pct]) => {
                  const colors = { stem:'#4F6EF7', arts:'#EC4899', commerce:'#F97316', humanities:'#16A34A' }
                  const labels = { stem:'Science (PCM/PCB)', arts:'Arts', commerce:'Commerce', humanities:'Humanities' }
                  const col = colors[s] || 'var(--primary)'
                  return (
                    <div key={s}>
                      <div className="flex justify-between mb-1">
                        <span style={{ fontFamily:'Inter', fontSize:13, color:'var(--ink-2)' }}>{labels[s]}</span>
                        <span style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:14, color:col }}>{pct}%</span>
                      </div>
                      <div style={{ height:6, borderRadius:99, background:'var(--border)', overflow:'hidden' }}>
                        <div style={{ height:'100%', borderRadius:99, width:`${pct}%`, background:col, transition:'width .8s ease' }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* How we got here */}
            <div className="card p-6">
              <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:15, color:'var(--ink)', marginBottom:14 }}>🛤️ How We Got Here</p>
              <div className="space-y-3">
                {[
                  { step:'1', desc:`Started with your interest area: ${userProfile?.interestArea||'stem'} → identified initial stream candidates`, color:'var(--ink-4)' },
                  { step:'2', desc:`Refined using your personality type "${person.name}" → narrowed to streams matching how you think`, color:'#7C3AED' },
                  { step:'3', desc:`Checked against your learning style "${learn.name}" → confirmed alignment with ${stream.name}`, color:'var(--primary)' },
                  { step:'4', desc:testResults.length>0?`Validated with your test performance, averaging ${avgOverall}%`:'No tests yet — recommendation is based on your profile so far', color:'#F59E0B' },
                  { step:'5', desc:`Arrived at ${stream.name} — ${effectiveMlResult.confidence}% match`, color:'#16A34A' },
                ].map((item,i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span style={{ background:i===4?'#16A34A':item.color==='var(--ink-4)'?'var(--surface-2)':'var(--primary-bg)', color:i===4?'white':item.color, borderRadius:999, width:22, height:22, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:'DM Sans', fontSize:11, fontWeight:700, flexShrink:0 }}>{item.step}</span>
                    <p style={{ fontFamily:'Inter', fontSize:13, color:'var(--ink-2)', lineHeight:1.5 }}>{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── PROFILE FACTORS ── */}
        {activeTab === 'profile' && (
          <div className="animate-fade-in space-y-4">
            <div className="card p-6">
              <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:15, color:'var(--ink)', marginBottom:12 }}>📋 Profile Summary</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label:'Class',       value:userProfile?.class||'—' },
                  { label:'Board',       value:userProfile?.board||'—' },
                  { label:'District',    value:userProfile?.district||userProfile?.city||'—' },
                  { label:'Study/day',   value:userProfile?.studyHoursPerDay?`${userProfile.studyHoursPerDay} hrs`:'—' },
                  { label:'Learning',    value:learn.name },
                  { label:'Personality', value:person.name },
                ].map(f => (
                  <div key={f.label} className="p-3 rounded-xl" style={{ background:'var(--surface-2)', border:'1px solid var(--border)' }}>
                    <p style={{ fontFamily:'Inter', fontSize:10, fontWeight:600, color:'var(--ink-4)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:3 }}>{f.label}</p>
                    <p style={{ fontFamily:'DM Sans', fontWeight:600, fontSize:14, color:'var(--ink)' }}>{f.value}</p>
                  </div>
                ))}
              </div>
            </div>

            {userProfile?.oceanProfile && (
              <div className="card p-6">
                <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:15, color:'var(--ink)', marginBottom:4 }}>🧬 Your Big Five Personality Traits</p>
                <p style={{ fontFamily:'Inter', fontSize:12, color:'var(--ink-3)', marginBottom:14, lineHeight:1.5 }}>
                  Based on your 10-question personality assessment — the same framework (OCEAN) used in most modern psychology research.
                </p>
                <div className="space-y-3">
                  {[
                    { key:'openness', label:'Openness', desc:'curiosity & imagination', color:'#7C3AED' },
                    { key:'conscientiousness', label:'Conscientiousness', desc:'organisation & discipline', color:'#4F6EF7' },
                    { key:'extraversion', label:'Extraversion', desc:'sociability & energy', color:'#F97316' },
                    { key:'agreeableness', label:'Agreeableness', desc:'warmth & empathy', color:'#16A34A' },
                    { key:'neuroticism', label:'Neuroticism', desc:'stress sensitivity', color:'#EF4444' },
                  ].map(t => (
                    <div key={t.key}>
                      <div className="flex justify-between items-baseline mb-1">
                        <span style={{ fontFamily:'Inter', fontSize:13, color:'var(--ink-2)', fontWeight:500 }}>{t.label} <span style={{ color:'var(--ink-4)', fontWeight:400 }}>· {t.desc}</span></span>
                        <span style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:13, color:t.color }}>{userProfile.oceanProfile[t.key]}%</span>
                      </div>
                      <div style={{ height:6, borderRadius:99, background:'var(--border)', overflow:'hidden' }}>
                        <div style={{ height:'100%', borderRadius:99, width:`${userProfile.oceanProfile[t.key]}%`, background:t.color, transition:'width .8s ease' }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {userProfile?.favouriteSubjects?.length > 0 && (
              <div className="card p-5">
                <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:14, color:'var(--ink)', marginBottom:10 }}>✅ Strong Subjects</p>
                <div className="flex flex-wrap gap-2">
                  {userProfile.favouriteSubjects.map(s => <span key={s} style={{ background:'var(--primary-bg)', border:'1px solid var(--primary-border)', color:'var(--primary)', borderRadius:8, padding:'4px 12px', fontFamily:'Inter', fontSize:12, fontWeight:500 }}>{s}</span>)}
                </div>
              </div>
            )}
            {userProfile?.weakSubjects?.length > 0 && (
              <div className="card p-5">
                <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:14, color:'var(--ink)', marginBottom:6 }}>⚡ Needs Strengthening</p>
                <p style={{ fontFamily:'Inter', fontSize:12, color:'var(--ink-3)', marginBottom:10 }}>Not weaknesses — doors not yet opened fully. In {stream.name} you will revisit these from the right angle.</p>
                <div className="flex flex-wrap gap-2">
                  {userProfile.weakSubjects.map(s => <span key={s} style={{ background:'rgba(245,158,11,0.08)', border:'1px solid rgba(245,158,11,0.25)', color:'#B45309', borderRadius:8, padding:'4px 12px', fontFamily:'Inter', fontSize:12, fontWeight:500 }}>{s}</span>)}
                </div>
              </div>
            )}
            {avgBySubject.length > 0 && (
              <div className="card p-5">
                <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:14, color:'var(--ink)', marginBottom:12 }}>📊 Subject Test Performance</p>
                <div className="space-y-3">
                  {avgBySubject.map(s => {
                    const c = s.avg>=75?'#16A34A':s.avg>=50?'var(--primary)':'#EF4444'
                    return (
                      <div key={s.subject}>
                        <div className="flex justify-between mb-1">
                          <span style={{ fontFamily:'Inter', fontSize:13, color:'var(--ink-2)' }}>{s.subject}</span>
                          <span style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:14, color:c }}>{s.avg}%</span>
                        </div>
                        <div style={{ height:5, borderRadius:99, background:'var(--border)' }}>
                          <div style={{ height:5, borderRadius:99, width:`${s.avg}%`, background:c, transition:'width .8s ease' }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}
        {/* ── EXPLORE CAREERS (extraordinary addition) ── */}
        {activeTab === 'careers' && (
          <div className="animate-fade-in space-y-4">
            <div className="card p-5">
              <div className="flex items-center justify-between gap-3 flex-wrap mb-1">
                <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:14, color:'var(--ink)' }}>🧭 Full Career Explorer</p>
                <div className="flex items-center gap-1 p-1 rounded-full" style={{ background:'var(--surface-2)', border:'1px solid var(--border)' }}>
                  <button onClick={() => setMapView('3d')} style={{
                    fontFamily:'Inter', fontSize:11.5, fontWeight:600, padding:'5px 12px', borderRadius:999, border:'none', cursor:'pointer',
                    background: mapView === '3d' ? '#7C3AED' : 'transparent', color: mapView === '3d' ? 'white' : 'var(--ink-3)',
                  }}>🌌 3D Map</button>
                  <button onClick={() => setMapView('list')} style={{
                    fontFamily:'Inter', fontSize:11.5, fontWeight:600, padding:'5px 12px', borderRadius:999, border:'none', cursor:'pointer',
                    background: mapView === 'list' ? '#7C3AED' : 'transparent', color: mapView === 'list' ? 'white' : 'var(--ink-3)',
                  }}>☰ List</button>
                </div>
              </div>
              <p style={{ fontFamily:'Inter', fontSize:12.5, color:'var(--ink-3)', lineHeight:1.6, marginBottom:14 }}>
                Every career below is scored against your personality and learning-style profile — not just the ones tied to your recommended stream. {mapView === '3d' ? 'Click a node' : 'Tap a card'} for the full orientation.
              </p>

              {mapView === '3d' && (
                <Suspense fallback={
                  <div style={{ height: 460, borderRadius: 16, background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Inter', fontSize: 12.5, color: 'var(--ink-4)' }}>
                    Loading 3D career map…
                  </div>
                }>
                  {/* CareerConstellation tracks exploration internally (its own
                      click handler wraps onSelect), so plain setSelectedCareer here. */}
                  <CareerConstellation userProfile={userProfile} onSelect={setSelectedCareer} />
                </Suspense>
              )}

              {mapView === 'list' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.entries(CAREERS)
                  .map(([name, c]) => ({ name, c, fit: computeCareerFit(userProfile, c) }))
                  .sort((a,b) => b.fit.score - a.fit.score)
                  .map(({ name, c, fit }) => {
                    const sColor = STREAM_META[c.stream]?.color || 'var(--primary)'
                    const inCompare = compareList.includes(name)
                    return (
                      <div key={name} className="hover-lift" style={{
                        display:'flex', alignItems:'center', gap:12, padding:'12px 14px', borderRadius:14,
                        background:'var(--surface)', border: inCompare ? '1px solid #7C3AED' : '1px solid var(--border)',
                      }}>
                        <button onClick={() => openCareer(name)} className="text-left" style={{ flex:1, minWidth:0, display:'flex', alignItems:'center', gap:12, background:'transparent', border:'none', cursor:'pointer', padding:0 }}>
                          <div style={{ fontSize:24 }}>{c.emoji}</div>
                          <div style={{ flex:1, minWidth:0 }}>
                            <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:13.5, color:'var(--ink)' }}>{name}</p>
                            <p style={{ fontFamily:'Inter', fontSize:11, color:'var(--ink-4)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{STREAM_META[c.stream]?.name}</p>
                          </div>
                          <div style={{ textAlign:'center', flexShrink:0 }}>
                            <p style={{ fontFamily:'DM Sans', fontWeight:800, fontSize:15, color:sColor }}>{fit.score}%</p>
                            <p style={{ fontFamily:'Inter', fontSize:9, color:'var(--ink-4)' }}>fit</p>
                          </div>
                        </button>
                        <button
                          onClick={() => setCompareList(prev => inCompare ? prev.filter(n => n !== name) : (prev.length >= 3 ? prev : [...prev, name]))}
                          title={inCompare ? 'Remove from compare' : 'Add to compare'}
                          style={{
                            flexShrink:0, width:26, height:26, borderRadius:8, cursor:'pointer',
                            border: inCompare ? '1px solid #7C3AED' : '1px solid var(--border)',
                            background: inCompare ? '#7C3AED' : 'var(--surface-2)',
                            color: inCompare ? 'white' : 'var(--ink-4)', fontSize:13, lineHeight:1,
                          }}>{inCompare ? '✓' : '+'}</button>
                      </div>
                    )
                  })}
              </div>
              )}
            </div>
          </div>
        )}
        {activeTab === 'saved' && (
          <div className="animate-fade-in">
            {savedList.length === 0 ? (
              <div className="card p-8 text-center">
                <div style={{ fontSize: 44, marginBottom: 12 }} className="animate-float">⭐</div>
                <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 16, color: 'var(--ink)', marginBottom: 6 }}>No saved careers yet</p>
                <p style={{ fontFamily: 'Inter', fontSize: 13, color: 'var(--ink-3)', maxWidth: 380, margin: '0 auto' }}>
                  Open any career from the Explore Careers tab and tap the star to shortlist it here for quick access later.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedList.map(name => {
                  const c = CAREERS[name]
                  if (!c) return null
                  const fit = computeCareerFit(userProfile, c)
                  const sColor = STREAM_META[c.stream]?.color || 'var(--primary)'
                  return (
                    <TiltCard key={name} className="card depth-card p-4" max={5}>
                      <div className="flex items-center gap-3">
                        <div style={{ fontSize: 26 }}>{c.emoji}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>{name}</p>
                          <p style={{ fontFamily: 'Inter', fontSize: 11, color: 'var(--ink-4)' }}>{STREAM_META[c.stream]?.name} · {fit.score}% fit</p>
                        </div>
                        <button onClick={() => setSavedList(toggleSaved(name))} title="Remove from saved"
                                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, color: 'var(--warning)', flexShrink: 0 }}>
                          ★
                        </button>
                      </div>
                      <button onClick={() => openCareer(name)} className="btn-ghost text-xs w-full mt-3 py-2">View full orientation →</button>
                    </TiltCard>
                  )
                })}
              </div>
            )}
          </div>
        )}
        {activeTab === 'pressure' && (
          <div className="animate-fade-in">
            <PressureCheck userProfile={userProfile} testResults={testResults} streamMeta={STREAM_META} baseline={effectiveMlResult} />
          </div>
        )}
      </main>

      {compareList.length >= 2 && !selectedCareer && (
        <div style={{ position:'fixed', bottom:20, left:'50%', transform:'translateX(-50%)', zIndex:90, display:'flex', alignItems:'center', gap:10, background:'var(--bg)', border:'1px solid var(--border)', borderRadius:999, padding:'8px 10px 8px 16px', boxShadow:'0 8px 32px rgba(0,0,0,0.18)' }}>
          <span style={{ fontFamily:'Inter', fontSize:12.5, color:'var(--ink-2)', fontWeight:600 }}>{compareList.length} careers selected</span>
          <button onClick={() => setShowCompare(true)} className="btn-primary text-sm" style={{ padding:'6px 16px' }}>Compare →</button>
          <button onClick={() => setCompareList([])} style={{ background:'transparent', border:'none', color:'var(--ink-4)', fontSize:13, cursor:'pointer', padding:'4px 6px' }}>✕</button>
        </div>
      )}

      {showCompare && compareList.length >= 2 && (
        <CareerCompareModal careerNames={compareList} userProfile={userProfile} onClose={() => setShowCompare(false)} />
      )}

      {selectedCareer && (
        <CareerOrientationModal
          careerName={selectedCareer}
          streamColor={stream.color}
          userProfile={userProfile}
          onClose={closeCareerModal}
        />
      )}
    </div>
  )
}

// ── Recommendation Feedback Loop ─────────────────────────────────────────
// A model that never learns whether its own output matched a real
// student's sense of themselves has no way to improve — this closes that
// loop by logging structured, honest feedback (see lib/predictionFeedback.js)
// instead of only ever assuming the recommendation landed correctly.
function PredictionFeedbackWidget({ uid, recommendedStream, confidence }) {
  const [rated, setRated] = useState(() => hasRatedLocally(recommendedStream, confidence))
  const [pendingRating, setPendingRating] = useState(null)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!recommendedStream) return null

  async function submit(rating) {
    if (rating !== 'accurate' && pendingRating !== rating) { setPendingRating(rating); return }
    setSubmitting(true)
    try {
      await submitPredictionFeedback(uid, { recommendedStream, confidence, rating, comment })
      markRatedLocally(recommendedStream, confidence)
      setRated(true)
    } catch (err) {
      console.warn('[PredictionFeedback] submit failed:', err.message)
    } finally { setSubmitting(false) }
  }

  if (rated) return (
    <div className="card p-4 text-center">
      <p style={{ fontFamily:'Inter', fontSize:12.5, color:'var(--ink-3)' }}>🙏 Thanks — your feedback helps STRIDON improve.</p>
    </div>
  )

  const OPTIONS = [
    { key:'accurate', label:'👍 Accurate', color:'#16A34A' },
    { key:'somewhat', label:'🤔 Somewhat', color:'#D97706' },
    { key:'inaccurate', label:'👎 Not really', color:'#DC2626' },
  ]

  return (
    <div className="card p-5">
      <p style={{ fontFamily:'DM Sans', fontWeight:700, fontSize:13.5, color:'var(--ink)', marginBottom:10 }}>Did this recommendation feel accurate?</p>
      <div className="flex gap-2 flex-wrap mb-3">
        {OPTIONS.map(o => (
          <button key={o.key} disabled={submitting} onClick={() => submit(o.key)} style={{
            fontFamily:'Inter', fontSize:12.5, fontWeight:600, color:o.color,
            background: pendingRating === o.key ? `${o.color}18` : 'var(--surface-2)',
            border:`1px solid ${pendingRating === o.key ? `${o.color}55` : 'var(--border)'}`,
            borderRadius:999, padding:'7px 14px', cursor:'pointer', transition:'all .15s',
          }}>{o.label}</button>
        ))}
      </div>
      {pendingRating && pendingRating !== 'accurate' && (
        <div className="flex gap-2 flex-wrap items-center">
          <input value={comment} onChange={e => setComment(e.target.value)} placeholder="What felt off? (optional)" className="input-field" style={{ margin:0, flex:1, minWidth:200 }} />
          <button disabled={submitting} onClick={() => submit(pendingRating)} className="btn-primary text-xs px-4 py-2">{submitting ? 'Sending…' : 'Submit'}</button>
        </div>
      )}
    </div>
  )
}