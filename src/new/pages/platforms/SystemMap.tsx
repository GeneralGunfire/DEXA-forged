import { useMemo, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { unwrap, useLoad } from '../../../lib/data'
import { btn, btnGhost, field, label } from '../calendar/cal'
import { Select } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { Empty, FormDialog, RefusalHint } from '../work/FormDialog'
import { PlatformPage, platformName, platformOptions } from './PlatformPage'
import { PLATFORM_STATUS_LABEL, PLATFORM_STATUSES, usePlatformFilter, usePlatforms, type Platform, type PlatformStatus } from './shared'

const KINDS = ['app', 'service', 'database', 'gateway', 'website', 'tool'] as const
type Kind = (typeof KINDS)[number]
const KIND_LABEL: Record<Kind, string> = { app: 'Apps people use', service: 'Services', database: 'Databases', gateway: 'Hospital gateways', website: 'Website', tool: 'Tools' }
type Component = {
  id: string; platform_id: string | null; name: string; kind: Kind; runs_on: string; port: string; start_with: string
  purpose: string; keeps: string; never_keeps: string; status: PlatformStatus; position: number
}

/** Every running piece of DEXA: where it runs, its port, how to start it, what it keeps and what it never keeps. */
export default function SystemMap() {
  const platforms = usePlatforms()
  const [filter, setFilter] = usePlatformFilter()
  const rows = useLoad<Component[]>(async () => unwrap<Component[]>(await supabase.from('platform_components').select('*').order('position').order('created_at').limit(1000)) ?? [])
  const [editing, setEditing] = useState<{ row: Component | null } | null>(null)
  const list = platforms.data ?? []
  const active = list.some((p) => p.id === filter) ? filter : ''
  const shown = (rows.data ?? []).filter((r) => !active || r.platform_id === active)
  const groups = useMemo(() => KINDS.map((k) => ({ k, items: shown.filter((r) => r.kind === k) })).filter((g) => g.items.length > 0), [shown])
  const ports = shown.filter((r) => r.port).length

  return (
    <PlatformPage
      title="System map" blurb="Every running piece of DEXA: where it runs, its port, how to start it, what it keeps and what it never keeps."
      platforms={platforms.data} filter={filter} setFilter={setFilter} loading={platforms.loading || rows.loading} error={platforms.error || rows.error}
      reload={() => { platforms.reload(); rows.reload() }} allowEmpty
      action={<button type="button" className={btn} onClick={() => setEditing({ row: null })}><Plus className="size-4" aria-hidden="true" /> Add a piece</button>}
    >
      {shown.length === 0 ? <Empty>Nothing on the map yet.</Empty> : (
        <div className="space-y-12">
          <p className="text-sm text-muted-foreground">{shown.length} pieces · {ports} with a port · {shown.filter((r) => r.status === 'built').length} built</p>
          {groups.map(({ k, items }) => (
            <section key={k} aria-label={KIND_LABEL[k]}>
              <h2 className="border-t border-border pt-5 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">{KIND_LABEL[k]}</h2>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                {items.map((r) => (
                  <article key={r.id} className="flex min-w-0 flex-col gap-4 rounded-xl border border-border px-5 py-5">
                    <header className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-lg font-semibold tracking-tight">{r.name}</h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">{[r.platform_id ? platformName(list, r.platform_id) : null, r.runs_on].filter(Boolean).join(' · ')}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {r.port ? <span className="rounded-md bg-foreground px-2 py-0.5 font-mono text-xs font-semibold text-background">{r.port}</span> : null}
                        <span className="rounded-full border border-border bg-secondary px-2 text-[11px] font-medium leading-5">{PLATFORM_STATUS_LABEL[r.status]}</span>
                        <button type="button" className={cn(btnGhost, '!h-8 !px-2')} aria-label={`Edit ${r.name}`} onClick={() => setEditing({ row: r })}><Pencil className="size-3.5" aria-hidden="true" /></button>
                      </div>
                    </header>
                    {r.purpose ? <p className="text-sm">{r.purpose}</p> : null}
                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                      <div className="rounded-lg bg-secondary px-3 py-2.5"><dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">Keeps</dt><dd className="mt-1">{r.keeps || 'Nothing'}</dd></div>
                      <div className="rounded-lg border border-border px-3 py-2.5"><dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">Never keeps</dt><dd className="mt-1">{r.never_keeps || 'Not written yet'}</dd></div>
                    </dl>
                    {r.start_with ? <p className="text-xs text-muted-foreground">Start with <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-foreground">{r.start_with}</code></p> : null}
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      {editing ? <ComponentForm row={editing.row} platforms={list} all={rows.data ?? []} onClose={() => setEditing(null)} onDone={() => { setEditing(null); rows.reload() }} /> : null}
    </PlatformPage>
  )
}

function ComponentForm({ row, platforms, all, onClose, onDone }: { row: Component | null; platforms: Platform[]; all: Component[]; onClose: () => void; onDone: () => void }) {
  const [v, setV] = useState({
    platform_id: row?.platform_id ?? '', name: row?.name ?? '', kind: row?.kind ?? 'service', runs_on: row?.runs_on ?? '', port: row?.port ?? '', start_with: row?.start_with ?? '',
    purpose: row?.purpose ?? '', keeps: row?.keeps ?? '', never_keeps: row?.never_keeps ?? '', status: row?.status ?? 'built',
  })
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value })
  return (
    <FormDialog
      title={row ? 'Edit piece' : 'New piece'} saveLabel={row ? 'Save changes' : 'Add'} check={{ name: v.name, purpose: v.purpose, keeps: v.keeps, never_keeps: v.never_keeps }} onClose={onClose}
      onSave={async () => {
        if (!v.name.trim()) throw new Error('Give it a name.')
        const out = { ...v, name: v.name.trim(), platform_id: v.platform_id || null }
        if (row) unwrap(await supabase.from('platform_components').update(out).eq('id', row.id))
        else unwrap(await supabase.from('platform_components').insert({ ...out, position: Math.max(0, ...all.map((r) => r.position)) + 1 }))
        onDone()
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div><label className={label} htmlFor="sm-name">Name</label><input id="sm-name" data-autofocus className={field} value={v.name} maxLength={200} onChange={set('name')} /></div>
        <div><label className={label} htmlFor="sm-kind">Kind</label><Select id="sm-kind" value={v.kind} onChange={(x) => setV({ ...v, kind: x as Kind })} options={KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))} /></div>
        <div><label className={label} htmlFor="sm-pf">Platform</label><Select id="sm-pf" value={v.platform_id} onChange={(x) => setV({ ...v, platform_id: x })} options={[{ value: '', label: 'None' }, ...platformOptions(platforms)]} /></div>
        <div><label className={label} htmlFor="sm-st">Status</label><Select id="sm-st" value={v.status} onChange={(x) => setV({ ...v, status: x as PlatformStatus })} options={PLATFORM_STATUSES.map((s) => ({ value: s, label: PLATFORM_STATUS_LABEL[s] }))} /></div>
        <div><label className={label} htmlFor="sm-runs">Runs on</label><input id="sm-runs" className={field} value={v.runs_on} maxLength={200} onChange={set('runs_on')} /></div>
        <div><label className={label} htmlFor="sm-port">Port</label><input id="sm-port" className={field} value={v.port} maxLength={40} onChange={set('port')} /></div>
      </div>
      <div><label className={label} htmlFor="sm-start">Start with</label><input id="sm-start" className={field} value={v.start_with} maxLength={200} onChange={set('start_with')} /></div>
      <div><label className={label} htmlFor="sm-purpose">What it does</label><textarea id="sm-purpose" className={cn(field, 'min-h-20 resize-y')} value={v.purpose} maxLength={2000} onChange={set('purpose')} /></div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div><label className={label} htmlFor="sm-keeps">Keeps</label><textarea id="sm-keeps" className={cn(field, 'min-h-20 resize-y')} value={v.keeps} maxLength={2000} onChange={set('keeps')} /></div>
        <div><label className={label} htmlFor="sm-never">Never keeps</label><textarea id="sm-never" className={cn(field, 'min-h-20 resize-y')} value={v.never_keeps} maxLength={2000} onChange={set('never_keeps')} /></div>
      </div>
      <RefusalHint />
    </FormDialog>
  )
}
