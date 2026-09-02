// src/lib/liveData.js
// Layer that makes career info feel "live" without scraping on every page
// load: read a cached doc from Firestore (liveCareerData/{slug}); if it's
// missing or older than STALE_DAYS, fall back to the bundled seed data
// (src/data/liveDataSeed.js) and flag it as non-live so the UI can be honest
// about freshness instead of pretending everything is current.

import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { LIVE_DATA_SEED, getSeedLiveData } from '../data/liveDataSeed'
import { trackUsage, RESOURCES } from './usageTracker'

const STALE_DAYS = 45

export function slugify(careerName) {
  return careerName.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

function daysSince(dateLike) {
  if (!dateLike) return Infinity
  const then = dateLike?.toDate ? dateLike.toDate() : new Date(dateLike)
  if (Number.isNaN(then.getTime())) return Infinity
  return (Date.now() - then.getTime()) / (1000 * 60 * 60 * 24)
}

/**
 * Returns { examDates, trending, source, lastUpdated, isLive, ageDays }
 * isLive=true  -> came from the Firestore cache and is fresh
 * isLive=false -> fell back to the bundled seed (Firestore empty/stale/unreachable)
 */
export async function getLiveCareerData(careerName) {
  const slug = slugify(careerName)
  try {
    const snap = await getDoc(doc(db, 'liveCareerData', slug))
    if (snap.exists()) {
      const data = snap.data()
      const age = daysSince(data.lastUpdated)
      if (age <= STALE_DAYS) {
        // Counted as a successful use only when the cache actually served
        // live data — a miss or a stale doc means the student saw the
        // bundled seed, which is what the admin dashboard needs to know.
        trackUsage(RESOURCES.LIVE_CAREER_DATA, true)
        return { ...data, isLive: true, ageDays: Math.round(age) }
      }
    }
    trackUsage(RESOURCES.LIVE_CAREER_DATA, false)
  } catch (err) {
    // Firestore unreachable/offline/rules issue — fail soft to seed data
    trackUsage(RESOURCES.LIVE_CAREER_DATA, false)
    console.warn('[liveData] Firestore read failed, using bundled seed:', err.message)
  }

  const seed = getSeedLiveData(careerName)
  if (!seed) return null
  return { ...seed, isLive: false, ageDays: Math.round(daysSince(seed.lastUpdated)) }
}

/**
 * One-off / periodic admin utility: pushes the bundled seed into Firestore so
 * getLiveCareerData() serves the cache instead of falling back every time.
 * Call this from a browser console while signed in (see firestore.rules —
 * write currently requires auth) whenever the seed file has been refreshed.
 */
export async function seedLiveDataToFirestore() {
  const entries = Object.entries(LIVE_DATA_SEED)
  const results = []
  for (const [careerName, data] of entries) {
    const slug = slugify(careerName)
    try {
      await setDoc(doc(db, 'liveCareerData', slug), {
        ...data,
        lastUpdated: data.lastUpdated, // keep explicit date string for display
        seededAt: serverTimestamp(),
      })
      results.push({ careerName, slug, ok: true })
    } catch (err) {
      results.push({ careerName, slug, ok: false, error: err.message })
    }
  }
  console.table(results)
  return results
}

// Expose for manual console use in dev: window.seedLiveData()
if (typeof window !== 'undefined') {
  window.seedLiveData = seedLiveDataToFirestore
}
