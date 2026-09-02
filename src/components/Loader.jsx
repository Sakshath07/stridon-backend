// src/components/Loader.jsx
import Logo from './Logo'

export default function Loader({ text = 'Loading...' }) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-5" style={{ background: '#F7F8FC' }}>
      <Logo size={64} />
      <div className="flex gap-1.5">
        {[0,1,2].map(i => (
          <div key={i} className="w-2 h-2 rounded-full" style={{ background: '#4F6EF7', animation: `dot 1.2s ease-in-out ${i*0.2}s infinite` }} />
        ))}
      </div>
      <p style={{ fontFamily: 'Inter, sans-serif', fontSize: 13, color: '#9CA3AF', letterSpacing: '0.05em' }}>{text}</p>
      <style>{`@keyframes dot { 0%,80%,100%{transform:scale(0.5);opacity:0.3} 40%{transform:scale(1);opacity:1} }`}</style>
    </div>
  )
}

export function ConfigError({ message }) {
  return (
    <div className="fixed inset-0 flex items-center justify-center px-4" style={{ background: '#F7F8FC' }}>
      <div className="w-full max-w-lg card p-8 text-center">
        <div className="text-5xl mb-4">⚠️</div>
        <h2 style={{ fontFamily: 'DM Sans,sans-serif', fontWeight: 700, fontSize: 20, color: '#111827', marginBottom: 12 }}>Firebase Not Configured</h2>
        <p style={{ fontFamily: 'Inter,sans-serif', fontSize: 14, color: '#6B7280', marginBottom: 20, lineHeight: 1.6 }}>{message}</p>
        <div style={{ background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 12, padding: 16, textAlign: 'left' }}>
          {['1. Go to console.firebase.google.com','2. Project Settings → Your Apps → Web App → Copy config','3. Paste values into stridon/.env','4. Enable Email/Password in Authentication → Sign-in methods','5. Create Firestore Database (Build → Firestore → Create)','6. Restart: npm run dev'].map((s,i) => (
            <p key={i} style={{ fontFamily: 'JetBrains Mono,monospace', fontSize: 12, color: '#4B5563', marginBottom: 6 }}>{s}</p>
          ))}
        </div>
      </div>
    </div>
  )
}
