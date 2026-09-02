// src/context/TestResultsContext.jsx
// Real-time test results — uses simple query (no orderBy) to avoid index requirement
// Sorts client-side so it works immediately without deploying indexes

import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { collection, query, where, getDocs, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from './AuthContext'

const TestResultsCtx = createContext(null)

// Simple query — NO orderBy — works without any composite index
const makeQuery = (uid) => query(
  collection(db, 'testResults'),
  where('uid', '==', uid)
)

// Sort results by createdAt descending (client-side)
const sortResults = (docs) =>
  docs.sort((a, b) => {
    const ta = a.createdAt?.seconds ?? a.createdAt?.toMillis?.() / 1000 ?? 0
    const tb = b.createdAt?.seconds ?? b.createdAt?.toMillis?.() / 1000 ?? 0
    return tb - ta
  })

export function TestResultsProvider({ children }) {
  const { user } = useAuth()
  const [results, setResults]       = useState([])
  const [loading, setLoading]       = useState(true)
  const [saveError, setSaveError]   = useState(null)   // visible to UI

  const processSnap = (snap) => {
    const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    return sortResults(docs)
  }

  useEffect(() => {
    if (!user) { setLoading(false); return }

    const q = makeQuery(user.uid)

    // Real-time listener — no orderBy so no index needed
    const unsub = onSnapshot(q,
      (snap) => {
        setResults(processSnap(snap))
        setLoading(false)
        console.log('[STRIDON] Real-time results updated:', snap.docs.length, 'docs')
      },
      (err) => {
        console.error('[STRIDON] onSnapshot error:', err.code, err.message)
        // Fallback: one-time fetch
        getDocs(q)
          .then(snap => {
            setResults(processSnap(snap))
            console.log('[STRIDON] Fallback fetch:', snap.docs.length, 'docs')
          })
          .catch(e => {
            console.error('[STRIDON] Fallback fetch also failed:', e.code, e.message)
            if (e.code === 'permission-denied') {
              setSaveError('permission-denied')
            }
          })
          .finally(() => setLoading(false))
      }
    )

    return unsub
  }, [user])

  // Called by Tests.jsx after a successful save to force immediate refresh
  const refreshNow = useCallback(async () => {
    if (!user) return
    try {
      const snap = await getDocs(makeQuery(user.uid))
      setResults(processSnap(snap))
      console.log('[STRIDON] Manual refresh:', snap.docs.length, 'docs')
    } catch (e) {
      console.error('[STRIDON] refreshNow error:', e.code)
    }
  }, [user])

  const getSubjectHistory  = useCallback((subjectId) => results.filter(r => r.subjectId === subjectId), [results])
  const getLastScore       = useCallback((subjectId) => { const h = results.filter(r => r.subjectId === subjectId); return h.length > 0 ? h[0].percentage : null }, [results])
  const getSeenQuestionIds = useCallback((subjectId) => {
    const ids = new Set()
    results.filter(r => r.subjectId === subjectId).forEach(r => { if (r.questionIds) r.questionIds.forEach(id => ids.add(id)) })
    return [...ids]
  }, [results])

  const avgScore      = results.length ? Math.round(results.reduce((a, r) => a + (r.percentage || 0), 0) / results.length) : null
  const avgEngagement = results.length ? Math.round(results.reduce((a, r) => a + (r.engagementScore || 0), 0) / results.length) : null

  return (
    <TestResultsCtx.Provider value={{
      results, loading, saveError, setSaveError,
      avgScore, avgEngagement,
      getSubjectHistory, getLastScore, getSeenQuestionIds, refreshNow,
    }}>
      {children}
    </TestResultsCtx.Provider>
  )
}

export function useTestResults() {
  const ctx = useContext(TestResultsCtx)
  if (!ctx) throw new Error('useTestResults must be inside TestResultsProvider')
  return ctx
}
