import { useMemo, useState } from 'react'
import { ExternalLink, Pencil, Plus, RefreshCw } from 'lucide-react'
import { btn, btnGhost, btnPrimary } from '../calendar/cal'
import { Loading } from '@/components/ui/loading'
import { cn } from '@/lib/utils'
import { Empty, useCanEdit } from '../work/FormDialog'
import { SECTIONS, SECTION_LABEL, sectionOf, usePlatforms } from '../platforms/shared'
import { useMindMaps, useSessions, type MindMap } from './data'
import { MindMapForm } from './MindMapForm'

/** Where whiteboard links live: the mind maps and workflows Claude draws while you talk, grouped by platform. */
export default function MindMaps() {
  const maps = useMindMaps()
  const platforms = usePlatforms()
  const sessions = useSessions()
  const canEdit = useCanEdit()
  const [form, setForm] = useState<{ map?: MindMap } | null>(null)
  const list = platforms.data ?? []
  const all = (maps.data ?? []).filter((m) => m.is_current)
  const groups = useMemo(() => {
    const out = SECTIONS.flatMap((s) => list.filter((p) => sectionOf(p) === s).map((p) => ({ key: p.id, name: p.name, hint: SECTION_LABEL[s], maps: all.filter((m) => m.platform_id === p.id) }))).filter((g) => g.maps.length > 0)
    const loose = all.filter((m) => !m.platform_id || !list.some((p) => p.id === m.platform_id))
    return loose.length ? [{ key: 'none', name: 'Not tied to a platform', hint: '', maps: loose }, ...out] : out
  }, [list, all])
  const sname = (id: string | null) => (sessions.data ?? []).find((s) => s.id === id)?.title

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Admin</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Mind maps</h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">Links to the whiteboards Claude draws while you talk: new ideas, workflows, and maps of what is already decided. The whiteboard stays live, so opening a link shows its latest version.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={btn} onClick={() => { maps.reload(); platforms.reload(); sessions.reload() }} disabled={maps.loading}><RefreshCw className={cn('size-4', maps.loading && 'animate-spin')} aria-hidden="true" /> Refresh</button>
          {canEdit ? <button type="button" className={btnPrimary} onClick={() => setForm({})}><Plus className="size-4" aria-hidden="true" /> Add a mind map</button> : null}
        </div>
      </header>

      <div className="mt-8">
        {maps.error ? <p className="text-sm text-destructive" role="alert">Could not load this page: {maps.error}</p>
          : maps.loading && !maps.data ? <Loading variant="rows" />
          : groups.length === 0 ? <Empty>No mind maps yet. Ask Claude to draw one in chat, then add its link here.</Empty> : (
            <div className="space-y-10">
              {groups.map((g) => (
                <section key={g.key} aria-label={g.name} className="border-t border-border pt-5">
                  <h2 className="flex flex-wrap items-baseline gap-x-3 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                    {g.name}<span className="tabular-nums normal-case tracking-normal">{g.maps.length}</span>{g.hint ? <span className="normal-case tracking-normal text-muted-foreground/70">{g.hint}</span> : null}
                  </h2>
                  <ul className="mt-3 divide-y divide-border border-y border-border">
                    {g.maps.map((m) => (
                      <li key={m.id} className="flex flex-wrap items-start gap-3 py-3.5">
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-medium">{m.title}</p>
                          {m.session_id && sname(m.session_id) ? <p className="mt-0.5 text-xs text-muted-foreground">From session: {sname(m.session_id)}</p> : null}
                          {m.notes ? <p className="mt-2 max-w-[72ch] whitespace-pre-wrap break-words text-sm leading-6 text-foreground/90">{m.notes}</p> : null}
                        </div>
                        <a href={m.url} target="_blank" rel="noopener noreferrer" className={cn(btn, '!h-8')}><ExternalLink className="size-3.5" aria-hidden="true" /> Open</a>
                        {canEdit ? <button type="button" className={cn(btnGhost, '!h-8 !px-2')} onClick={() => setForm({ map: m })}><Pencil className="size-3.5" aria-hidden="true" /> Edit</button> : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
      </div>
      {form ? <MindMapForm key={form.map?.id ?? 'new'} map={form.map} platforms={list} sessions={sessions.data ?? []} onClose={() => setForm(null)} onDone={() => { setForm(null); maps.reload() }} /> : null}
    </div>
  )
}
