import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { btn, btnPrimary } from '../calendar/cal'
import { Select } from '@/components/ui/select'
import { Loading } from '@/components/ui/loading'
import { cn } from '@/lib/utils'
import { Empty } from '../work/FormDialog'
import { SECTION_LABEL, sectionOf, type Platform } from './shared'

/** The frame every Platforms page shares: header, platform filter, refresh, and the "no platforms yet" state. */
export function PlatformPage({ title, blurb, platforms, filter, setFilter, loading, error, reload, action, showFilter = true, allowEmpty = false, children }: {
  title: string; blurb: string; platforms: Platform[] | null | undefined; filter: string; setFilter: (v: string) => void
  loading: boolean; error: string | null; reload: () => void; action?: ReactNode; showFilter?: boolean; allowEmpty?: boolean; children: ReactNode
}) {
  const list = platforms ?? []
  const shown = list.some((p) => p.id === filter) ? filter : ''
  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Platforms</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">{blurb}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {showFilter && list.length > 0 ? (
            <Select className="w-56" aria-label="Show platform" value={shown} onChange={setFilter} options={[{ value: '', label: 'All platforms' }, ...list.map((p) => ({ value: p.id, label: p.name, hint: SECTION_LABEL[sectionOf(p)] }))]} />
          ) : null}
          <button type="button" className={btn} onClick={reload} disabled={loading}><RefreshCw className={cn('size-4', loading && 'animate-spin')} aria-hidden="true" /> Refresh</button>
          {action}
        </div>
      </header>
      <div className="mt-8">
        {error ? <p className="text-sm text-destructive" role="alert">Could not load this page: {error}</p>
          : loading && !platforms ? <Loading variant="rows" />
          : list.length === 0 && !allowEmpty ? (
            <Empty>
              No platforms yet. Add the first one on the <Link to="/new/platforms/overview" className={cn(btnPrimary, '!h-7 !px-2 text-xs')}>Overview</Link> page.
            </Empty>
          ) : children}
      </div>
    </div>
  )
}

export const platformName = (platforms: Platform[], id: string) => platforms.find((p) => p.id === id)?.name ?? 'Platform'
export const platformOptions = (platforms: Platform[]) => platforms.map((p) => ({ value: p.id, label: p.name }))
