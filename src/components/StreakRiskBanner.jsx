// src/components/StreakRiskBanner.jsx
// Nothing in the app ever warned a student before their streak silently
// broke overnight — the only feedback was discovering it gone on next
// login. This banner is the always-on, no-permission-needed nudge (shown
// once it's late enough that finishing today's tasks is genuinely at risk).
// The bell button is the opt-in layer on top: a real Notification API
// permission request, so the reminder can still reach them if they've
// wandered off Dashboard to another tab within the app — see
// StreakReminderManager.jsx for the check that actually fires it.
import { useState } from 'react'
import { getReminderPref, setReminderPref } from '../lib/streakReminder'

export default function StreakRiskBanner({ streak, remaining }) {
  const [notifyOn, setNotifyOn] = useState(getReminderPref)
  const [denied, setDenied] = useState(typeof Notification !== 'undefined' && Notification.permission === 'denied')

  async function toggleNotify() {
    if (notifyOn) { setReminderPref(false); setNotifyOn(false); return }
    if (typeof Notification === 'undefined') return
    const perm = await Notification.requestPermission()
    if (perm === 'granted') { setReminderPref(true); setNotifyOn(true) }
    else setDenied(perm === 'denied')
  }

  return (
    <div className="card p-4 mb-4 animate-slide-up" style={{
      display: 'flex', alignItems: 'center', gap: 12,
      border: '1.5px solid var(--warning)', background: 'rgba(245,158,11,0.08)',
    }}>
      <span style={{ fontSize: 22, flexShrink: 0 }} className="animate-float">⏳</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontFamily: 'DM Sans', fontWeight: 700, fontSize: 13.5, color: 'var(--ink)' }}>
          Your {streak}-day streak is at risk 🔥
        </p>
        <p style={{ fontFamily: 'Inter', fontSize: 12, color: 'var(--ink-3)' }}>
          {remaining} task{remaining !== 1 ? 's' : ''} left today — finish before midnight to keep it going.
          {denied && ' (Notifications blocked in your browser settings.)'}
        </p>
      </div>
      {!denied && typeof Notification !== 'undefined' && (
        <button onClick={toggleNotify} title={notifyOn ? 'Reminders on — click to turn off' : 'Get a reminder if you forget'}
                className="flex-shrink-0" style={{
                  width: 32, height: 32, borderRadius: 10, border: '1.5px solid var(--border)', cursor: 'pointer',
                  background: notifyOn ? 'var(--warning)' : 'var(--surface)', fontSize: 15,
                }}>
          {notifyOn ? '🔔' : '🔕'}
        </button>
      )}
      <a href="#daily-tasks-card" className="btn-primary text-xs flex-shrink-0" style={{ padding: '7px 14px' }}>
        View tasks →
      </a>
    </div>
  )
}
