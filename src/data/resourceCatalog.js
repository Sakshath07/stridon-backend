// src/data/resourceCatalog.js
// Client-side mirror of stridon-backend/usage.py's RESOURCE_CATALOG.
//
// The admin dashboard used to fetch this catalog (+ live counts) from a
// backend REST endpoint. Now it reads the counts directly from Firestore's
// `resourceUsage` collection (see firestore.rules — readable by admin,
// written only by the backend's service-account credentials), which means
// the catalog itself — the descriptive metadata that doesn't change per
// request — has to live somewhere the browser can read without a request.
// Keeping it here, rather than fetching it, means the dashboard never
// blocks on backend availability just to render its resource list.
//
// If you add a resource to usage.py's RESOURCE_CATALOG, add the matching
// entry here too — the `key` is what ties a Firestore doc to its metadata.
export const RESOURCE_CATALOG = [
  {
    key: 'firebase_auth',
    name: 'Firebase Authentication',
    category: 'Auth & Identity',
    provider: 'Google Firebase',
    side: 'client',
    purpose: 'Email/password sign-in, session persistence, account creation.',
    env: 'VITE_FIREBASE_API_KEY',
  },
  {
    key: 'firestore',
    name: 'Cloud Firestore',
    category: 'Database',
    provider: 'Google Firebase',
    side: 'both',
    purpose: 'User profiles, test results, streaks, RL state, caches.',
    env: 'VITE_FIREBASE_PROJECT_ID',
  },
  {
    key: 'ml_predict',
    name: 'STRIDON ML model (/predict)',
    category: 'ML / Prediction',
    provider: 'self-hosted (FastAPI + scikit-learn)',
    side: 'server',
    purpose: 'Random Forest stream recommendation with SHAP reasoning.',
    env: null,
  },
  {
    key: 'groq_chat',
    name: 'Groq API',
    category: 'AI Providers',
    provider: 'Groq',
    side: 'client',
    purpose: 'Study Plan / Mentor generation — primary provider.',
    env: 'VITE_GROQ_API_KEY',
  },
  {
    key: 'gemini_chat',
    name: 'Gemini API (browser)',
    category: 'AI Providers',
    provider: 'Google AI Studio',
    side: 'client',
    purpose: 'Study Plan / Mentor generation — fallback provider.',
    env: 'VITE_GEMINI_API_KEY',
  },
  {
    key: 'gemini_questions',
    name: 'Gemini API (server)',
    category: 'AI Providers',
    provider: 'Google AI Studio',
    side: 'server',
    purpose: 'Writes syllabus-grounded MCQs. Key stays server-side.',
    env: 'GEMINI_API_KEY',
  },
  {
    key: 'gemini_chapter_explanation',
    name: 'Gemini Chapter Tutor (server)',
    category: 'AI Providers',
    provider: 'Google AI Studio',
    side: 'server',
    purpose: 'Generates chapter explanations cached in Firestore. Key stays server-side.',
    env: 'GEMINI_API_KEY',
  },
  {
    key: 'syllabus_scrape',
    name: 'Board syllabus fetcher',
    category: 'Content Sources',
    provider: 'cbseacademic.nic.in / cisce.org',
    side: 'server',
    purpose: 'Live curriculum pages per board/class/subject, cached 30 days.',
    env: null,
  },
  {
    key: 'smtp_otp',
    name: 'SMTP email delivery',
    category: 'Messaging',
    provider: 'configured SMTP host',
    side: 'server',
    purpose: 'Sends the 6-digit signup verification code.',
    env: 'SMTP_HOST',
  },
  {
    key: 'live_career_data',
    name: 'Live career data cache',
    category: 'Content Sources',
    provider: 'Firestore (liveCareerData)',
    side: 'client',
    purpose: 'Exam dates + hiring trends, 45-day staleness window.',
    env: null,
  },
]
