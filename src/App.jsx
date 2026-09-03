import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { StreakProvider }        from './context/StreakContext'
import { TestResultsProvider }  from './context/TestResultsContext'
import { RLProvider }            from './context/RLContext'
import { AchievementsProvider }  from './context/AchievementsContext'
import ProtectedRoute from './components/ProtectedRoute'
import AdminRoute from './components/AdminRoute'
import Loader, { ConfigError } from './components/Loader'
import AuthAurora from './components/AuthAurora'
import AchievementToast from './components/AchievementToast'
import StreakReminderManager from './components/StreakReminderManager'

import Login             from './pages/Login'
import Signup            from './pages/Signup'
import ProfileSetup      from './pages/ProfileSetup'
import Questionnaire     from './pages/Questionnaire'
import Dashboard         from './pages/Dashboard'
import Profile           from './pages/Profile'
import Tests             from './pages/Tests'
import Progress          from './pages/Progress'
import StreamExplanation from './pages/StreamExplanation'
import StudyPlanner      from './pages/StudyPlanner'
import Guidance          from './pages/Guidance'
import Learn             from './pages/Learn'
import Admin             from './pages/Admin'
import AdminLogin        from './pages/AdminLogin'
import SharedPressureCheck from './pages/SharedPressureCheck'
import Achievements      from './pages/Achievements'
// Placeholders removed — all phases now have full implementations

function AppRoutes() {
  const { loading, configError } = useAuth()
  if (configError) return <ConfigError message={configError} />
  if (loading)     return <Loader />

  return (
    <Routes>
      <Route path="/login"  element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      {/* Admin has its own credential and its own guard — it is deliberately
          NOT wrapped in ProtectedRoute, so it neither requires nor grants a
          student session. See components/AdminRoute.jsx. */}
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin"       element={<AdminRoute><Admin /></AdminRoute>} />

      {/* Public, no auth at all — a parent/counsellor opens this with just
          the link a student shared. See lib/shareLinks.js. */}
      <Route path="/shared/pressure/:token" element={<SharedPressureCheck />} />

      <Route path="/profile-setup"  element={<ProtectedRoute skipProfileCheck><ProfileSetup /></ProtectedRoute>} />
      <Route path="/questionnaire"  element={<ProtectedRoute skipQuestCheck><Questionnaire /></ProtectedRoute>} />

      <Route path="/dashboard"          element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/profile"            element={<ProtectedRoute><Profile /></ProtectedRoute>} />
      <Route path="/tests"              element={<ProtectedRoute><Tests /></ProtectedRoute>} />
      <Route path="/guidance"           element={<ProtectedRoute><Guidance /></ProtectedRoute>} />
      <Route path="/progress"           element={<ProtectedRoute><Progress /></ProtectedRoute>} />
      <Route path="/stream-explanation" element={<ProtectedRoute><StreamExplanation /></ProtectedRoute>} />
      <Route path="/plan"               element={<ProtectedRoute><StudyPlanner /></ProtectedRoute>} />
      <Route path="/learn"              element={<ProtectedRoute><Learn /></ProtectedRoute>} />
      <Route path="/achievements"       element={<ProtectedRoute><Achievements /></ProtectedRoute>} />

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

function InnerApp() {
  const { loading } = useAuth()
  if (loading) return null
  // Always render the same provider tree shape regardless of auth state —
  // the providers below already no-op internally when there's no user
  // (see e.g. StreakContext's `if (!user) return`). Branching the tree
  // shape here caused React to unmount/remount AppRoutes (and everything
  // under it, including Signup's in-progress OTP stage) the instant
  // Firebase logged the new user in right after signup.
  return (
    <TestResultsProvider>
      <StreakProvider>
        <StreakReminderManager />
        <RLProvider>
          <AchievementsProvider>
            {/* Mounted once at the app shell so it persists across every tab
                instead of paying a fresh WebGL/canvas cost per route. Pages
                leave their outer background transparent so this shows through
                in the margins/gaps around cards. */}
            <AuthAurora density={22} opacity={0.4} />
            <AchievementToast />
            <div style={{ position: 'relative', zIndex: 1 }}>
              <AppRoutes />
            </div>
          </AchievementsProvider>
        </RLProvider>
      </StreakProvider>
    </TestResultsProvider>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <InnerApp />
      </AuthProvider>
    </BrowserRouter>
  )
}
