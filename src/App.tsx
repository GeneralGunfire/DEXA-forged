import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import Landing from './pages/Landing'

// The public marketing site: its own download, and it never waits for (or touches) the Forged sign-in check.
const Site = lazy(() => import('./site/Site'))

// New Forge and its sign-in page are only downloaded when needed. The old workspace (src/pages/app) stays in the
// repository but is no longer routed: its old addresses redirect to the matching New Forge page.
const NewForge = lazy(() => import('./new/NewForge'))
const Login = lazy(() => import('./new/pages/login/Login'))

/** Old /app/... page names and the New Forge page that replaced each one. Anything not listed goes to /new. */
const OLD_TO_NEW: Record<string, string> = {
  databases: '/new/documentation/databases',
  documents: '/new/documentation/documents',
  reports: '/new/documentation/reports',
  schedule: '/new/admin/calendar',
  messages: '/new/admin/announcements',
  branding: '/new/admin/branding',
  feedback: '/new/admin/feedback',
  settings: '/new/admin/settings',
}

function OldApp() {
  const { '*': rest = '' } = useParams()
  const { search } = useLocation()
  const [page, id] = rest.split('/').filter(Boolean)
  const base = page ? OLD_TO_NEW[page] : undefined
  // a database record keeps its id; every other page goes to its new home
  const to = !base ? '/new' : page === 'databases' && id ? `${base}/${encodeURIComponent(id)}${search}` : base
  return <Navigate to={to} replace />
}

function ForgedApp() {
  const [session, setSession] = useState<Session | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setChecking(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  if (checking) return null

  const signIn = <Navigate to="/login" replace />
  return (
    <Routes>
        {/* "/" is the app: signed in goes to New Forge, signed out goes to the sign-in page */}
        <Route path="/" element={<Navigate to={session ? '/new' : '/login'} replace />} />
        {/* the old landing page, kept but not linked from anywhere */}
        <Route path="/welcome" element={<Landing signedIn={!!session} />} />
        <Route path="/login" element={session ? (new URLSearchParams(window.location.search).get('to') === 'team' ? <ToTeam /> : <Navigate to="/new" replace />) : <Suspense fallback={null}><Login /></Suspense>} />
        <Route path="/new/*" element={session ? <Suspense fallback={null}><NewForge session={session} /></Suspense> : signIn} />
        <Route path="/app/*" element={session ? <OldApp /> : signIn} />
        <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* the public site shows first; the Forged app (login, /new, /app) lives under every other address */}
        <Route path="/" element={<Suspense fallback={null}><Site /></Suspense>} />
        <Route path="*" element={<ForgedApp />} />
      </Routes>
    </BrowserRouter>
  )
}

/** Already signed in and asked for DEXA Team: go straight there. */
function ToTeam() {
  window.location.replace('/team/')
  return null
}
