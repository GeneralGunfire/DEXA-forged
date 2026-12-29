import { useEffect, useRef, useState } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { MessageCircle, Phone, Users, UserRound } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { get, loadConvs, loadMembers, set, startLive, stopLive, useStore } from './store'
import { minimise, useCall } from './calls'
import Login from './screens/Login'
import Chats from './screens/Chats'
import Chat from './screens/Chat'
import Calls from './screens/Calls'
import Team from './screens/Team'
import Member from './screens/Member'
import Me from './screens/Me'
import CallScreen, { CallBar } from './screens/CallScreen'
import Incoming from './screens/Incoming'
import { Setup, setupNeeded } from './screens/Permit'

function Tabs() {
  const { pathname } = useLocation()
  const nav = useNavigate()
  const unread = useStore((s) => Object.values(s.convs).reduce((a, c) => a + c.unread, 0))
  const missed = useStore((s) => s.calls.filter((c) => c.status === 'missed' && c.started_by !== s.session?.user.id && Date.now() - Date.parse(c.started_at) < 86400000).length)
  const tabs = [
    { to: '/chats', label: 'Chats', icon: MessageCircle, n: unread },
    { to: '/calls', label: 'Calls', icon: Phone, n: missed },
    { to: '/team', label: 'Team', icon: Users, n: 0 },
    { to: '/me', label: 'You', icon: UserRound, n: 0 },
  ]
  if (!tabs.some((t) => pathname === t.to)) return null
  return (
    <nav className="tabs">
      {tabs.map((t) => (
        <button key={t.to} aria-current={pathname === t.to ? 'page' : undefined} onClick={() => nav(t.to, { replace: true })}>
          <span><t.icon size={22} />{t.n ? <em>{t.n > 99 ? '99+' : t.n}</em> : null}</span>{t.label}
        </button>
      ))}
    </nav>
  )
}

function Shell() {
  const nav = useNavigate()
  const { pathname } = useLocation()
  const call = useCall()
  const incoming = useStore((s) => s.incoming)
  const toastText = useStore((s) => s.toast)
  const setupMissing = useStore((s) => s.setupMissing)
  const showCall = call.call && !call.minimised
  const [setup, setSetup] = useState(setupNeeded)
  useEffect(() => { const open = () => setSetup(true); window.addEventListener('dexa-setup', open); return () => window.removeEventListener('dexa-setup', open) }, [])
  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => { mainRef.current?.scrollTo(0, 0) }, [pathname])

  // the phone's Back button: an open panel first, then the call screen, then up a level, then leave
  useEffect(() => {
    window.__dexaBack = () => {
      if (window.__teamBack?.()) return true
      if (showCall && call.phase !== 'ended') { minimise(true); return true }
      if (['/chats', '/calls', '/team', '/me'].includes(pathname)) { if (pathname !== '/chats') { nav('/chats', { replace: true }); return true } return false }
      nav(-1); return true
    }
  })

  return (
    <div className="app">
      {setupMissing ? <p className="banner">The team database is not set up yet, so chats and calls are off. Rajen needs to approve the setup.</p> : null}
      {call.call && call.minimised ? <CallBar /> : null}
      <main className="main" ref={mainRef}>
        <Routes>
          <Route path="/chats" element={<Chats />} />
          <Route path="/chat/:id" element={<Chat />} />
          <Route path="/calls" element={<Calls />} />
          <Route path="/team" element={<Team />} />
          <Route path="/team/:id" element={<Member />} />
          <Route path="/me" element={<Me />} />
          <Route path="*" element={<Navigate to="/chats" replace />} />
        </Routes>
      </main>
      <Tabs />
      {showCall ? <CallScreen /> : null}
      {incoming && !call.call ? <Incoming call={incoming} /> : null}
      {setup && !call.call && !incoming ? <Setup onDone={() => setSetup(false)} /> : null}
      {toastText ? <p className="toast" role="status">{toastText}</p> : null}
    </div>
  )
}

export default function App() {
  const session = useStore((s) => s.session)
  const ready = useStore((s) => s.ready)
  const [blocked, setBlocked] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => set({ session: data.session, ready: !data.session }))
    const { data } = supabase.auth.onAuthStateChange((_e, sess) => {
      if (sess?.user.id !== get().session?.user.id) set({ session: sess, ready: !sess, convs: {}, messages: {}, calls: [] })
      else set({ session: sess })
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // signed in: load the team and chats, then listen for changes
  const uid = session?.user.id
  useEffect(() => {
    if (!uid) { stopLive(); return }
    let on = true
    ;(async () => {
      try {
        const { data: t } = await supabase.from('team').select('user_id').eq('user_id', uid).maybeSingle()
        if (!t) { setBlocked('This account is not on the DEXA team.'); return }
        await loadMembers()
        if (get().members[uid] && !get().members[uid].active) { setBlocked('Your access has been switched off by an admin.'); return }
        if (!get().setupMissing) { await loadConvs().catch(() => undefined); startLive() }
      } catch { /* offline: show what we have */ }
      if (on) set({ ready: true })
    })()
    const back = () => { if (document.visibilityState === 'visible' && !get().setupMissing) { void loadConvs().catch(() => undefined); void loadMembers().catch(() => undefined) } }
    document.addEventListener('visibilitychange', back)
    window.addEventListener('online', back)
    return () => { on = false; document.removeEventListener('visibilitychange', back); window.removeEventListener('online', back); stopLive() }
  }, [uid])

  if (!ready) return <div className="splash"><img src="./mark.svg" alt="" /></div>
  if (!session) {
    if (!window.DexaNative && /\/team\/?/.test(window.location.pathname)) { window.location.replace('/login?to=team'); return null }
    return <Login />
  }
  if (blocked) return (
    <div className="login"><div className="login-in"><h1>DEXA Team</h1><p className="err">{blocked}</p>
      <button className="btn" onClick={() => { setBlocked(null); void supabase.auth.signOut({ scope: 'local' }) }}>Sign out</button></div></div>
  )
  return <HashRouter><Shell /></HashRouter>
}

declare global { interface Window { __dexaBack?: () => boolean } }
