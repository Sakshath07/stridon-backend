// src/data/languages.js — shared voice/chat language list, used by both
// Guidance.jsx (AI Mentor) and GlobalAssistant.jsx (the floating "Hey
// Stridon" assistant) so a language picked in one place is respected in the
// other (both read/write the same 'stridonMentorLang' localStorage key).
// Free browser Web Speech API — no new keys/cost. `speech` is the BCP-47 tag
// SpeechRecognition/SpeechSynthesis expect; `promptName` is what we ask the
// LLM to reply in. Quality for non-English Indian languages varies by
// browser/OS (best on Chrome desktop/Android) — inherent to the free
// browser API, not something STRIDON controls.
export const LANGUAGES = [
  { code: 'en', label: 'English',  speech: 'en-IN', promptName: 'English' },
  { code: 'hi', label: 'हिंदी',     speech: 'hi-IN', promptName: 'Hindi' },
  { code: 'kn', label: 'ಕನ್ನಡ',    speech: 'kn-IN', promptName: 'Kannada' },
  { code: 'ta', label: 'தமிழ்',    speech: 'ta-IN', promptName: 'Tamil' },
  { code: 'te', label: 'తెలుగు',   speech: 'te-IN', promptName: 'Telugu' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ',   speech: 'pa-IN', promptName: 'Punjabi' },
]

export function getLanguage(code) {
  return LANGUAGES.find(l => l.code === code) || LANGUAGES[0]
}
