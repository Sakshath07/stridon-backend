// src/components/Navbar.jsx
import { useState, useRef, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import Logo from './Logo'
import InviteBell from './InviteBell'

const NAV = [
  { label: 'Dashboard',  path: '/dashboard' },
  { label: 'Tests',      path: '/tests' },
  { label: 'Learn',      path: '/learn' },
  { label: 'AI Insights',path: '/stream-explanation' },
  { label: 'Progress',   path: '/progress' },
  { label: 'Study Plan', path: '/plan' },
  { label: 'Mentor',     path: '/guidance' },
]

export default function Navbar() {
  const { userProfile, logout } = useAuth()
  const { theme, toggleTheme, isDark } = useTheme()
  const navigate  = useNavigate()
  const location  = useLocation()
  const [mobileOpen, setMobileOpen]   = useState(false)
  const [avatarOpen, setAvatarOpen]   = useState(false)
  const avatarRef = useRef(null)

  const initials = userProfile?.name
    ? userProfile.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : '?'

  async function handleLogout() { await logout(); navigate('/login') }

  // Close avatar dropdown on outside click
  useEffect(() => {
    function handleClick(e) {
      if (avatarRef.current && !avatarRef.current.contains(e.target)) setAvatarOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <nav style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, zIndex: 100, transition: 'background 0.25s ease' }}>
      <div className="max-w-6xl mx-auto px-4 flex items-center justify-between h-14 gap-4">

        {/* Logo */}
        <Link to="/dashboard" className="flex items-center gap-2.5 flex-shrink-0" style={{ textDecoration: 'none' }}>
          <Logo size={34} animate={false} />
          <span style={{ fontFamily: 'DM Sans', fontWeight: 700, color: 'var(--ink)', fontSize: 15 }}>STRIDON</span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-1 flex-1 justify-center">
          {NAV.map(n => {
            const active = location.pathname === n.path
            return (
              <Link key={n.path} to={n.path}
                    className="px-3.5 py-2 rounded-lg text-sm transition-all duration-150"
                    style={{
                      fontFamily: 'Inter', fontWeight: active ? 600 : 400, textDecoration: 'none',
                      color: active ? 'var(--primary)' : 'var(--ink-3)',
                      background: active ? 'var(--primary-bg)' : 'transparent',
                    }}
                    onMouseEnter={e => { if (!active) e.currentTarget.style.background = 'var(--surface-2)' }}
                    onMouseLeave={e => { if (!active) e.currentTarget.style.background = 'transparent' }}>
                {n.label}
              </Link>
            )
          })}
        </div>

        {/* Right side: theme toggle + avatar */}
        <div className="flex items-center gap-2 flex-shrink-0">

          <InviteBell />

          {/* Theme toggle */}
          <button onClick={toggleTheme} className="theme-toggle" title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}>
            {isDark ? '☀️' : '🌙'}
          </button>

          {/* Avatar dropdown */}
          <div ref={avatarRef} className="relative">
            <button onClick={() => setAvatarOpen(o => !o)}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-xl transition-all duration-150"
                    style={{ background: avatarOpen ? 'var(--primary-bg)' : 'transparent', border: `1.5px solid ${avatarOpen ? 'var(--primary-border)' : 'var(--border)'}` }}>
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                   style={{ background: 'var(--primary-bg)', color: 'var(--primary)', fontFamily: 'DM Sans', fontSize: 11 }}>
                {initials}
              </div>
              <span className="hidden sm:block text-sm font-medium"
                    style={{ fontFamily: 'Inter', color: 'var(--ink-2)', maxWidth: 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {userProfile?.name?.split(' ')[0] || 'Student'}
              </span>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style={{ color: 'var(--ink-4)', transform: avatarOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>

            {/* Dropdown */}
            {avatarOpen && (
              <div className="absolute right-0 mt-2 w-56 card py-1.5 animate-fade-in"
                   style={{ zIndex: 200, boxShadow: '0 8px 32px rgba(0,0,0,0.12)' }}>
                {/* User info */}
                <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
                  <p style={{ fontFamily: 'DM Sans', fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>
                    {userProfile?.name || 'Student'}
                  </p>
                  <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-4)', marginTop: 1 }}>
                    {userProfile?.email || ''}
                  </p>
                  {userProfile?.class && (
                    <span style={{ display: 'inline-block', marginTop: 6, background: 'var(--primary-bg)', color: 'var(--primary)', border: '1px solid var(--primary-border)', borderRadius: 6, padding: '2px 8px', fontFamily: 'Inter', fontSize: 11, fontWeight: 600 }}>
                      {userProfile.class} · {userProfile.board}
                    </span>
                  )}
                </div>

                {/* Profile link */}
                <Link to="/profile" onClick={() => setAvatarOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 transition-all duration-150"
                      style={{ textDecoration: 'none', color: 'var(--ink-2)', fontFamily: 'Inter', fontSize: 13 }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--surface-2)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <span style={{ fontSize: 15 }}>👤</span> My Profile
                </Link>

                <Link to="/achievements" onClick={() => setAvatarOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 transition-all duration-150"
                      style={{ textDecoration: 'none', color: 'var(--ink-2)', fontFamily: 'Inter', fontSize: 13 }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--surface-2)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <span style={{ fontSize: 15 }}>🏆</span> Achievements
                </Link>

                <Link to="/stream-explanation" onClick={() => setAvatarOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 transition-all duration-150"
                      style={{ textDecoration: 'none', color: 'var(--ink-2)', fontFamily: 'Inter', fontSize: 13 }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--surface-2)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <span style={{ fontSize: 15 }}>🧠</span> My AI Insights
                </Link>
                <Link to="/career-twin" onClick={() => setAvatarOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 transition-all duration-150"
                      style={{ textDecoration: 'none', color: 'var(--ink-2)', fontFamily: 'Inter', fontSize: 13 }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--surface-2)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <span style={{ fontSize: 15 }}>🧬</span> Career Twin
                </Link>
                <Link to="/plan" onClick={() => setAvatarOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 transition-all duration-150"
                      style={{ textDecoration: 'none', color: 'var(--ink-2)', fontFamily: 'Inter', fontSize: 13 }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--surface-2)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <span style={{ fontSize: 15 }}>📅</span> Study Plan
                </Link>

                <div style={{ borderTop: '1px solid var(--border)', margin: '4px 0' }} />

                {/* Theme toggle inside dropdown too */}
                <button onClick={() => { toggleTheme(); setAvatarOpen(false) }}
                        className="flex items-center gap-3 w-full px-4 py-2.5 transition-all duration-150 text-left"
                        style={{ color: 'var(--ink-2)', fontFamily: 'Inter', fontSize: 13, background: 'transparent', border: 'none', cursor: 'pointer' }}
                        onMouseEnter={e => e.currentTarget.style.background = 'var(--surface-2)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <span style={{ fontSize: 15 }}>{isDark ? '☀️' : '🌙'}</span>
                  {isDark ? 'Light Mode' : 'Dark Mode'}
                </button>

                <button onClick={handleLogout}
                        className="flex items-center gap-3 w-full px-4 py-2.5 transition-all duration-150 text-left"
                        style={{ color: 'var(--error)', fontFamily: 'Inter', fontSize: 13, background: 'transparent', border: 'none', cursor: 'pointer' }}
                        onMouseEnter={e => e.currentTarget.style.background = 'var(--error-bg)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <span style={{ fontSize: 15 }}>🚪</span> Sign out
                </button>
              </div>
            )}
          </div>

          {/* Mobile hamburger */}
          <button onClick={() => setMobileOpen(o => !o)} className="md:hidden theme-toggle">
            {mobileOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div style={{ borderTop: '1px solid var(--border)', background: 'var(--surface)', padding: '8px 12px 12px' }}>
          {NAV.map(n => (
            <Link key={n.path} to={n.path} onClick={() => setMobileOpen(false)}
                  className="flex items-center px-3 py-2.5 rounded-xl text-sm mb-1 transition-all"
                  style={{
                    textDecoration: 'none', fontFamily: 'Inter',
                    color: location.pathname === n.path ? 'var(--primary)' : 'var(--ink-3)',
                    background: location.pathname === n.path ? 'var(--primary-bg)' : 'transparent',
                    fontWeight: location.pathname === n.path ? 600 : 400,
                  }}>
              {n.label}
            </Link>
          ))}
          <Link to="/profile" onClick={() => setMobileOpen(false)}
                className="flex items-center px-3 py-2.5 rounded-xl text-sm mb-1"
                style={{ textDecoration: 'none', fontFamily: 'Inter', color: 'var(--ink-3)' }}>
            👤 My Profile
          </Link>
          <Link to="/achievements" onClick={() => setMobileOpen(false)}
                className="flex items-center px-3 py-2.5 rounded-xl text-sm mb-1"
                style={{ textDecoration: 'none', fontFamily: 'Inter', color: 'var(--ink-3)' }}>
            🏆 Achievements
          </Link>
          <Link to="/career-twin" onClick={() => setMobileOpen(false)}
                className="flex items-center px-3 py-2.5 rounded-xl text-sm mb-1"
                style={{ textDecoration: 'none', fontFamily: 'Inter', color: 'var(--ink-3)' }}>
            🧬 Career Twin
          </Link>
          <button onClick={handleLogout}
                  className="flex items-center w-full px-3 py-2.5 rounded-xl text-sm mt-1"
                  style={{ fontFamily: 'Inter', color: 'var(--error)', background: 'var(--error-bg)', border: 'none', cursor: 'pointer', textAlign: 'left' }}>
            🚪 Sign out
          </button>
        </div>
      )}
    </nav>
  )
}
