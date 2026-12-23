// src/components/RoleRoute.jsx — guard for /teacher/* and /parent/* routes
import { Navigate } from 'react-router-dom'
import { useTeacherAuth } from '../context/TeacherAuthContext'
import { useParentAuth } from '../context/ParentAuthContext'

export function TeacherRoute({ children }) {
  const { teacher, profile, loading } = useTeacherAuth()
  if (loading) return null
  if (!teacher || !profile) return <Navigate to="/teacher" replace />
  return children
}

export function ParentRoute({ children }) {
  const { parent, profile, loading } = useParentAuth()
  if (loading) return null
  if (!parent || !profile) return <Navigate to="/parent" replace />
  return children
}
