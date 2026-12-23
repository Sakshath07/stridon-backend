// src/context/ParentAuthContext.jsx — see lib/roleAuth.js for the trust model
import { createContext, useContext, useEffect, useState } from 'react'
import { roleSignup, roleLogin, roleLogout, watchRoleAuth } from '../lib/roleAuth'

const ParentAuthCtx = createContext(null)
const signupParent = roleSignup('parents')
const loginParent = roleLogin('parents')

export function ParentAuthProvider({ children }) {
  const [parent, setParent] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsub = watchRoleAuth('parents', (result) => {
      if (result === undefined) return
      if (result === null) { setParent(null); setProfile(null) } else { setParent(result.user); setProfile(result.profile) }
      setLoading(false)
    })
    return unsub
  }, [])

  async function signup(email, password, name) {
    const { user, profile } = await signupParent(email, password, name)
    setParent(user); setProfile(profile)
    return user
  }
  async function login(email, password) {
    const { user, profile } = await loginParent(email, password)
    setParent(user); setProfile(profile)
    return user
  }
  async function logout() { await roleLogout(); setParent(null); setProfile(null) }

  return (
    <ParentAuthCtx.Provider value={{ parent, profile, loading, signup, login, logout }}>
      {children}
    </ParentAuthCtx.Provider>
  )
}

export function useParentAuth() {
  const ctx = useContext(ParentAuthCtx)
  if (!ctx) throw new Error('useParentAuth must be used inside ParentAuthProvider')
  return ctx
}
