// src/components/ProtectedRoute.jsx
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute({ children, skipProfileCheck = false, skipQuestCheck = false }) {
  const { user, userProfile } = useAuth()

  if (!user) return <Navigate to="/login" replace />

  if (skipProfileCheck || skipQuestCheck) return children

  if (!userProfile?.profileCompleted) return <Navigate to="/profile-setup" replace />
  if (!userProfile?.questionnaireCompleted) return <Navigate to="/questionnaire" replace />

  return children
}
