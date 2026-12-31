import { lazy, Suspense } from 'react'
import { ActiveSessionProvider } from './lib/screenshare/active'
import LiveOverlay from './pages/screenshare/LiveOverlay'
import type { Session } from '@supabase/supabase-js'
import { Navigate, Route, Routes } from 'react-router-dom'
import NewLayout from './layout/NewLayout'
import Home from './pages/Home'
import ComingSoon from './pages/ComingSoon'
import { ALL_LEAVES } from './layout/nav'
import { RouteLoading } from '@/components/ui/loading'

// Built pages are their own download; every other menu item is still "Coming soon".
const Calendar = lazy(() => import('./pages/calendar/Calendar'))
const Announcements = lazy(() => import('./pages/announcements/Announcements'))
const Branding = lazy(() => import('./pages/branding/Branding'))
const Feedback = lazy(() => import('./pages/feedback/Feedback'))
const ScreenShare = lazy(() => import('./pages/screenshare/ScreenShare'))
const ScreenShareSession = lazy(() => import('./pages/screenshare/Session'))
const MindMaps = lazy(() => import('./pages/screenshare/MindMaps'))
const Settings = lazy(() => import('./pages/settings/Settings'))
const Databases = lazy(() => import('./pages/databases/Databases'))
const DbRecord = lazy(() => import('./pages/databases/Record'))
const Estate = lazy(() => import('./pages/estate/EstateOverview'))
const Documents = lazy(() => import('./pages/documents/Documents'))
const Reports = lazy(() => import('./pages/reports/Reports'))
const PlanOverview = lazy(() => import('./pages/work/PlanOverview'))
const PlanDb = lazy(() => import('./pages/work/PlanDb'))
const ProgressOverview = lazy(() => import('./pages/work/ProgressOverview'))
const ProgressDb = lazy(() => import('./pages/work/ProgressDb'))
const EstateOverview = lazy(() => import('./pages/work/EstateOverview'))
const PlatformsOverview = lazy(() => import('./pages/platforms/Overview'))
const PlatformRequirements = lazy(() => import('./pages/platforms/Requirements'))
const PlatformDecisions = lazy(() => import('./pages/platforms/Decisions'))
const PlatformPlan = lazy(() => import('./pages/platforms/Plan'))
const PlatformProgress = lazy(() => import('./pages/platforms/Progress'))
const PlatformBuilt = lazy(() => import('./pages/platforms/Built'))
const PlatformDocuments = lazy(() => import('./pages/platforms/Documents'))
const PlatformSystemMap = lazy(() => import('./pages/platforms/SystemMap'))
const BUILT = ['/new/platforms/system-map', '/new/admin/screen-share', '/new/admin/mind-maps', '/new/platforms/documents', '/new/platforms/built', '/new/platforms/overview', '/new/platforms/requirements', '/new/platforms/decisions', '/new/platforms/plan', '/new/platforms/progress', '/new/work/plan', '/new/work/progress', '/new/work/estate', '/new/documentation/documents', '/new/documentation/reports', '/new/documentation/estate-overview', '/new/documentation/databases', '/new/admin/calendar', '/new/admin/announcements', '/new/admin/branding', '/new/admin/feedback', '/new/admin/settings']

export default function NewForge({ session }: { session: Session }) {
  const email = session.user.email ?? ''
  const raw = email.split('@')[0]
  const name = raw.charAt(0).toUpperCase() + raw.slice(1)
  return (
    <ActiveSessionProvider>
    <Routes>
      <Route element={<NewLayout name={name} />}>
        <Route index element={<Home name={name} />} />
        <Route path="admin/calendar" element={<Suspense fallback={<RouteLoading />}><Calendar /></Suspense>} />
        <Route path="admin/announcements" element={<Suspense fallback={<RouteLoading />}><Announcements /></Suspense>} />
        <Route path="admin/branding" element={<Suspense fallback={<RouteLoading />}><Branding /></Suspense>} />
        <Route path="admin/feedback" element={<Suspense fallback={<RouteLoading />}><Feedback /></Suspense>} />
        <Route path="admin/screen-share" element={<Suspense fallback={<RouteLoading />}><ScreenShare /></Suspense>} />
        <Route path="admin/screen-share/:id" element={<Suspense fallback={<RouteLoading />}><ScreenShareSession /></Suspense>} />
        <Route path="admin/mind-maps" element={<Suspense fallback={<RouteLoading />}><MindMaps /></Suspense>} />
        <Route path="admin/settings" element={<Suspense fallback={<RouteLoading />}><Settings /></Suspense>} />
        <Route path="documentation/estate-overview" element={<Suspense fallback={<RouteLoading />}><Estate /></Suspense>} />
        <Route path="documentation/documents" element={<Suspense fallback={<RouteLoading />}><Documents /></Suspense>} />
        <Route path="documentation/reports" element={<Suspense fallback={<RouteLoading />}><Reports /></Suspense>} />
        <Route path="documentation/databases" element={<Suspense fallback={<RouteLoading />}><Databases /></Suspense>} />
        <Route path="documentation/databases/:id" element={<Suspense fallback={<RouteLoading />}><DbRecord /></Suspense>} />
        <Route path="work/plan" element={<Suspense fallback={<RouteLoading />}><PlanOverview /></Suspense>} />
        <Route path="work/progress" element={<Suspense fallback={<RouteLoading />}><ProgressOverview /></Suspense>} />
        <Route path="work/progress/:id" element={<Suspense fallback={<RouteLoading />}><ProgressDb /></Suspense>} />
        <Route path="work/estate" element={<Suspense fallback={<RouteLoading />}><EstateOverview /></Suspense>} />
        <Route path="work/plan/:id" element={<Suspense fallback={<RouteLoading />}><PlanDb /></Suspense>} />
        <Route path="platforms/overview" element={<Suspense fallback={<RouteLoading />}><PlatformsOverview /></Suspense>} />
        <Route path="platforms/requirements" element={<Suspense fallback={<RouteLoading />}><PlatformRequirements /></Suspense>} />
        <Route path="platforms/decisions" element={<Suspense fallback={<RouteLoading />}><PlatformDecisions /></Suspense>} />
        <Route path="platforms/built" element={<Suspense fallback={<RouteLoading />}><PlatformBuilt /></Suspense>} />
        <Route path="platforms/documents" element={<Suspense fallback={<RouteLoading />}><PlatformDocuments /></Suspense>} />
        <Route path="platforms/plan" element={<Suspense fallback={<RouteLoading />}><PlatformPlan /></Suspense>} />
        <Route path="platforms/progress" element={<Suspense fallback={<RouteLoading />}><PlatformProgress /></Suspense>} />
        <Route path="platforms/system-map" element={<Suspense fallback={<RouteLoading />}><PlatformSystemMap /></Suspense>} />
        {ALL_LEAVES.filter((l) => !BUILT.includes(l.to)).map((l) => (
          <Route key={l.to} path={l.to.replace('/new/', '')} element={<ComingSoon />} />
        ))}
        <Route path="*" element={<Navigate to="/new" replace />} />
      </Route>
    </Routes>
    <LiveOverlay />
    </ActiveSessionProvider>
  )
}
