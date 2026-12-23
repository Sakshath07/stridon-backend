// src/lib/messaging.js — lightweight 1:1 messaging between teachers and
// parents (teacher↔teacher, parent↔teacher). Not a full chat product: a
// capped-array-per-thread doc, same pattern as lib/streamHistory.js, sized
// for short check-in conversations rather than high-volume chat.
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'

const MAX_MESSAGES = 100

export function threadIdFor(uidA, uidB) {
  return [uidA, uidB].sort().join('_')
}

export async function sendMessage(myUid, otherUid, text, myName) {
  if (!text?.trim()) return
  const threadId = threadIdFor(myUid, otherUid)
  const ref = doc(db, 'messageThreads', threadId)
  const snap = await getDoc(ref)
  const existing = snap.exists() ? (snap.data().messages || []) : []
  const next = [...existing, { senderId: myUid, senderName: myName || '', text: text.trim(), sentAt: new Date().toISOString() }].slice(-MAX_MESSAGES)
  await setDoc(ref, {
    participants: [myUid, otherUid],
    messages: next,
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

export function subscribeThread(myUid, otherUid, callback, onError) {
  const threadId = threadIdFor(myUid, otherUid)
  return onSnapshot(doc(db, 'messageThreads', threadId),
    snap => callback(snap.exists() ? (snap.data().messages || []) : []),
    err => onError?.(err))
}
