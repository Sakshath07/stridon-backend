// src/context/TeacherAuthContext.jsx — see lib/roleAuth.js for the trust model
import { createContext, useContext, useEffect, useState } from 'react'
import { roleSignup, roleLogin, roleLogout, watchRoleAuth } from '../lib/roleAuth'

const TeacherAuthCtx = createContext(null)
const signupTeacher = roleSignup('teachers')
const loginTeacher = roleLogin('teachers')

export function TeacherAuthProvider({ children }) {
  const [teacher, setTeacher] = useState(null)   // firebase user
  const [profile, setProfile] = useState(null)   // teachers/{uid} doc
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsub = watchRoleAuth('teachers', (result) => {
      if (result === undefined) return // Firestore unreachable — keep last known state
      if (result === null) { setTeacher(null); setProfile(null) } else { setTeacher(result.user); setProfile(result.profile) }
      setLoading(false)
    })
    return unsub
  }, [])

  async function signup(email, password, name, school) {
    const { user, profile } = await signupTeacher(email, password, name, { school: school || '' })
    setTeacher(user); setProfile(profile)
    return user
  }
  async function login(email, password) {
    const { user, profile } = await loginTeacher(email, password)
    setTeacher(user); setProfile(profile)
    return user
  }
  async function logout() { await roleLogout(); setTeacher(null); setProfile(null) }

  return (
    <TeacherAuthCtx.Provider value={{ teacher, profile, loading, signup, login, logout }}>
      {children}
    </TeacherAuthCtx.Provider>
  )
}

export function useTeacherAuth() {
  const ctx = useContext(TeacherAuthCtx)
  if (!ctx) throw new Error('useTeacherAuth must be used inside TeacherAuthProvider')
  return ctx
}
