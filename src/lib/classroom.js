// src/lib/classroom.js — school-based student discovery, invitations,
// shared materials, and meeting scheduling (the "Google Classroom" layer on
// top of the code-join flow already in lib/roleAuth.js).
import {
  doc, getDoc, setDoc, addDoc, updateDoc, deleteDoc, collection, query,
  where, getDocs, onSnapshot, serverTimestamp,
} from 'firebase/firestore'
import { db } from '../firebase'

// ── School directory (written by the student, read by teachers) ─────────

export async function upsertSchoolDirectory(uid, { name, school, class: klass, board }) {
  if (!uid || !school) return
  await setDoc(doc(db, 'schoolDirectory', uid), {
    uid, name, school, class: klass || '', board: board || '', updatedAt: serverTimestamp(),
  }, { merge: true })
}

export async function getStudentsAtSchool(school) {
  if (!school) return []
  const q = query(collection(db, 'schoolDirectory'), where('school', '==', school))
  const snap = await getDocs(q)
  return snap.docs.map(d => d.data())
}

// ── Class invites (teacher → student, student must accept) ──────────────

export async function sendClassInvite(teacherId, classId, className, student) {
  await addDoc(collection(db, 'classInvites'), {
    teacherId, classId, className,
    studentUid: student.uid, studentName: student.name,
    status: 'pending', createdAt: serverTimestamp(),
  })
}

export async function getPendingInvitesForStudent(studentUid) {
  const q = query(collection(db, 'classInvites'), where('studentUid', '==', studentUid), where('status', '==', 'pending'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

// Live version of getPendingInvitesForStudent, for a Navbar badge — a
// polled/one-shot fetch buried the invite inside the Profile page, easy to
// never notice; a live count in the nav is what actually surfaces it.
export function subscribePendingInvites(studentUid, callback, onError) {
  const q = query(collection(db, 'classInvites'), where('studentUid', '==', studentUid), where('status', '==', 'pending'))
  return onSnapshot(q,
    snap => callback(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
    err => onError?.(err))
}

export async function getInvitesSentByTeacher(teacherId, classId) {
  const q = query(collection(db, 'classInvites'), where('teacherId', '==', teacherId), where('classId', '==', classId))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function respondToInvite(inviteId, accept, studentUid) {
  const ref = doc(db, 'classInvites', inviteId)
  const snap = await getDoc(ref)
  if (!snap.exists()) return
  await updateDoc(ref, { status: accept ? 'accepted' : 'declined', respondedAt: serverTimestamp() })
  if (accept) {
    await setDoc(doc(db, 'users', studentUid), { classId: snap.data().classId }, { merge: true })
  }
}

// ── Class materials (links/notes, per the app's link-only scope decision) ─

export async function addClassMaterial(teacherId, classId, { title, type, content }) {
  await addDoc(collection(db, 'classMaterials'), {
    teacherId, classId, title, type, content, createdAt: serverTimestamp(),
  })
}

export async function getClassMaterials(classId) {
  const q = query(collection(db, 'classMaterials'), where('classId', '==', classId))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
}

export async function deleteClassMaterial(materialId) {
  await deleteDoc(doc(db, 'classMaterials', materialId))
}

// ── Meetings (external link, per the app's calling scope decision) ──────

export async function scheduleMeeting(teacherId, classId, { title, scheduledAt, link }) {
  await addDoc(collection(db, 'meetings'), {
    teacherId, classId, title, scheduledAt, link, createdAt: serverTimestamp(),
  })
}

export async function getClassMeetings(classId) {
  const q = query(collection(db, 'meetings'), where('classId', '==', classId))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))
}

export async function deleteMeeting(meetingId) {
  await deleteDoc(doc(db, 'meetings', meetingId))
}

// ── Test activity for a linked/enrolled student (teacher Inspect panel,
// parent dashboard) — relies on testResults' extended read rule (see
// firestore.rules' isTeacherOfStudent()/isLinkedParent() there). ─────────
export async function getTestResultsForStudent(uid) {
  const q = query(collection(db, 'testResults'), where('uid', '==', uid))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
}

// ── Assigned tasks (teacher → class, only reachable once enrolled) ──────

export async function assignTask(teacherId, classId, { title, description, dueDate }) {
  await addDoc(collection(db, 'assignedTasks'), {
    teacherId, classId, title, description: description || '', dueDate: dueDate || null, createdAt: serverTimestamp(),
  })
}

export async function getClassTasks(classId) {
  const q = query(collection(db, 'assignedTasks'), where('classId', '==', classId))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
}

export async function deleteTask(taskId) {
  await deleteDoc(doc(db, 'assignedTasks', taskId))
}

export async function markTaskComplete(taskId, uid) {
  await setDoc(doc(db, 'taskCompletions', `${taskId}_${uid}`), { taskId, uid, completedAt: serverTimestamp() })
}

export async function getTaskCompletionsForTask(taskId) {
  const q = query(collection(db, 'taskCompletions'), where('taskId', '==', taskId))
  const snap = await getDocs(q)
  return snap.docs.map(d => d.data())
}

export async function isTaskCompletedByMe(taskId, uid) {
  const snap = await getDoc(doc(db, 'taskCompletions', `${taskId}_${uid}`))
  return snap.exists()
}

// ── Daily activity digest (parent dashboard, teacher roster) ────────────
// Pulls exactly what StreakContext/DailyTaskCheckModal already write for a
// student, read-only, for whoever has been granted access (see
// firestore.rules' extended streaks/dailyTasks/testResults rules).
export async function getDailyActivity(uid) {
  const todayKey = new Date().toISOString().slice(0, 10)
  const [streakSnap, tasksSnap, tests] = await Promise.all([
    getDoc(doc(db, 'streaks', uid)),
    getDoc(doc(db, 'dailyTasks', uid)),
    getTestResultsForStudent(uid),
  ])
  const streak = streakSnap.exists() ? streakSnap.data() : null
  const tasksDoc = tasksSnap.exists() ? tasksSnap.data() : null
  const todayTasks = tasksDoc?.date === todayKey ? (tasksDoc.tasks || []) : []
  const testsToday = tests.filter(t => {
    const ms = t.createdAt?.toMillis?.()
    return ms && new Date(ms).toISOString().slice(0, 10) === todayKey
  })
  const activeToday = !!streak?.completedDays?.includes(todayKey) || todayTasks.some(t => t.completed) || testsToday.length > 0
  return {
    todayKey,
    activeToday,
    tasksDoneToday: todayTasks.filter(t => t.completed).length,
    tasksTotalToday: todayTasks.length,
    testsToday: testsToday.length,
    streak: streak?.streak || 0,
    totalXP: streak?.totalXP || 0,
  }
}

// ── Colleague directory — teachers at the same school, for messaging ─────
export async function getTeachersAtSchool(school, excludeUid) {
  if (!school) return []
  const q = query(collection(db, 'teachers'), where('school', '==', school))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ uid: d.id, ...d.data() })).filter(t => t.uid !== excludeUid)
}

// ── For a parent/teacher looking up "which teacher teaches this student" ─

export async function getTeacherForClass(classId) {
  if (!classId) return null
  const classSnap = await getDoc(doc(db, 'classes', classId))
  if (!classSnap.exists()) return null
  const teacherSnap = await getDoc(doc(db, 'teachers', classSnap.data().teacherId))
  return teacherSnap.exists() ? { uid: classSnap.data().teacherId, className: classSnap.data().name, ...teacherSnap.data() } : null
}
