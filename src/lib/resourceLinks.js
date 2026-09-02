// src/lib/resourceLinks.js
// Extracted from StudyPlanner.jsx (Phase B of the "syllabus + adaptive
// tests" build) so Daily Tasks can use the exact same, already-proven
// approach instead of a second implementation.
//
// Deliberately search-URLs, not a specific video/page: the AI is never
// trusted to invent a real, working URL (it can't verify one exists), and
// there's no YouTube Data API key/quota wired into this project. A search
// link for "{subject} {topic}" is guaranteed to resolve to something real
// and on-topic, even though it isn't a single curated resource.
export function buildResourceLinks(subject, topic) {
  const q = encodeURIComponent(`${subject} ${topic}`.trim())
  const isCoding = /computer|programming|python|coding|html|css|javascript/i.test(subject)
  const links = [
    { label: 'YouTube', icon: '▶️', color: '#EF4444', url: `https://www.youtube.com/results?search_query=${q}` },
    { label: 'Khan Academy', icon: '🎓', color: '#14BF96', url: `https://www.khanacademy.org/search?page_search_query=${q}` },
  ]
  if (isCoding) {
    links.push({ label: 'freeCodeCamp', icon: '💻', color: '#0A0A23', url: `https://www.freecodecamp.org/news/search/?query=${q}` })
  } else {
    links.push({ label: 'NCERT (official)', icon: '📘', color: '#4F6EF7', url: `https://ncert.nic.in/textbook.php` })
  }
  links.push({ label: 'Wikipedia', icon: '📖', color: '#6B7280', url: `https://en.wikipedia.org/w/index.php?search=${q}` })
  return links
}
