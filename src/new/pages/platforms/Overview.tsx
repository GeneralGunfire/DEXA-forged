import { useMemo, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { unwrap, useLoad } from '../../../lib/data'
import { btnGhost, btnPrimary, field, label } from '../calendar/cal'
import { ago } from '../databases/shared'
import { Select } from '@/components/ui/select'
import { Note } from '@/components/ui/note'
import { cn } from '@/lib/utils'
import { Empty, FormDialog } from '../work/FormDialog'
import { saveError, pct, bar } from '../work/shared'
import { PlatformPage } from './PlatformPage'
import {
  KIND_NAME, PLATFORM_KINDS, SECTIONS, SECTION_LABEL, sectionOf, PLATFORM_STATUSES, PLATFORM_STATUS_LABEL, usePlatformFilter, usePlatforms,
  type Dec, type Platform, type PlatformKind, type Section, type PlatformStatus, type PStage, type PEntry, type Req,
} from './shared'

type Counts = { reqs: Pick<Req, 'platform_id' | 'status'>[]; decs: Pick<Dec, 'platform_id' | 'kind' | 'status'>[]; stages: Pick<PStage, 'platform_id' | 'status'>[]; entries: Pick<PEntry, 'platform_id' | 'happened_at'>[] }

export default function PlatformsOverview() {
  const platforms = usePlatforms()
  const [filter, setFilter] = usePlatformFilter()
  const counts = useLoad<Counts>(async () => {
    const [r, d, s, e] = await Promise.all([
      supabase.from('platform_requirements').select('platform_id, status').limit(5000),
      supabase.from('platform_decisions').select('platform_id, kind, status').limit(5000),
      supabase.from('platform_stages').select('platform_id, status').limit(5000),
      supabase.from('platform_progress').select('platform_id, happened_at').order('happened_at', { ascending: false }).limit(5000),
    ])
    return { reqs: unwrap(r) ?? [], decs: unwrap(d) ?? [], stages: unwrap(s) ?? [], entries: unwrap(e) ?? [] } as Counts
  })
  const [editing, setEditing] = useState<Platform | 'new' | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ id: string; text: string } | null>(null)
  const reload = () => { platforms.reload(); counts.reload() }
  const list = platforms.data ?? []
  const shown = list.filter((p) => !filter || p.id === filter)

  const rows = useMemo(() => shown.map((p) => {
    const c = counts.data
    const stages = (c?.stages ?? []).filter((s) => s.platform_id === p.id && s.status !== 'dropped')
    return {
      p,
      reqs: (c?.reqs ?? []).filter((r) => r.platform_id === p.id && r.status !== 'dropped').length,
      open: (c?.decs ?? []).filter((d) => d.platform_id === p.id && d.kind !== 'decision' && d.status === 'open').length,
      blockers: (c?.decs ?? []).filter((d) => d.platform_id === p.id && d.kind === 'blocker' && d.status === 'open').length,
      done: stages.filter((s) => s.status === 'done').length, total: stages.length,
      last: (c?.entries ?? []).find((e) => e.platform_id === p.id)?.happened_at ?? '',
    }
  }), [shown, counts.data])

  async function setStatus(p: Platform, status: PlatformStatus) {
    if (busy || status === p.status) return
    setBusy(p.id); setMsg(null)
    try { unwrap(await supabase.from('platforms').update({ status }).eq('id', p.id)); reload() }
    catch (e) { setMsg({ id: p.id, text: saveError(e, false) }) }
    finally { setBusy(null) }
  }

  return (
    <PlatformPage
      title="Overview" blurb="The platforms DEXA is planning: the shared core and one for each kind of user. Planning only, no patient data."
      platforms={platforms.data} filter={filter} setFilter={setFilter} loading={platforms.loading || counts.loading} error={platforms.error || counts.error} reload={reload} allowEmpty
      action={<button type="button" className={btnPrimary} onClick={() => setEditing('new')}><Plus className="size-4" aria-hidden="true" /> Add platform</button>}
    >
      {list.length === 0 ? <Empty>No platforms yet. Use Add platform to record the first one.</Empty> : (
        <>
          <dl className="grid grid-cols-2 gap-6 border-t border-border pt-5 sm:max-w-2xl sm:grid-cols-4">
            {[['Platforms', list.length, false], ['Requirements', rows.reduce((a, r) => a + r.reqs, 0), false], ['Open questions', rows.reduce((a, r) => a + r.open, 0), false], ['Open blockers', rows.reduce((a, r) => a + r.blockers, 0), true]].map(([k, v, bad]) => (
              <div key={String(k)}>
                <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{k}</dt>
                <dd className={cn('mt-1 text-2xl font-semibold tabular-nums tracking-tight', bad && Number(v) > 0 && 'text-destructive')}>{Number(v).toLocaleString('en-ZA')}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-10 space-y-10">
          {SECTIONS.map((sec) => ({ sec, rows: rows.filter((r) => sectionOf(r.p) === sec) })).filter((g) => g.rows.length > 0).map((g) => (
          <section key={g.sec} aria-label={SECTION_LABEL[g.sec]} className="border-t border-border pt-5">
          <h2 className="flex items-baseline gap-3 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">{SECTION_LABEL[g.sec]}<span className="tabular-nums normal-case tracking-normal">{g.rows.length}</span></h2>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {g.rows.map(({ p, reqs, open, blockers, done, total, last }) => (
              <li key={p.id} className="px-1 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                      <span className="break-words">{p.name}</span>
                      <span className="rounded-full border border-border bg-secondary px-2 text-[11px] font-medium leading-5">{KIND_NAME[p.kind]}</span>
                    </p>
                    {p.summary ? <p className="mt-1.5 max-w-[72ch] whitespace-pre-wrap break-words text-sm leading-6 text-foreground/90">{p.summary}</p> : null}
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      {reqs} requirements · {open} open questions{blockers ? ` (${blockers} blocking)` : ''} · {total ? `${done} of ${total} stages done` : 'No stages yet'} · {last ? `Last entry ${ago(last)}` : 'No progress entries yet'}
                    </p>
                    {total ? <span className={cn(bar, 'mt-2 max-w-xs')} aria-hidden="true"><span className="block h-full bg-primary" style={{ width: `${pct(done, total)}%` }} /></span> : null}
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="w-36"><Select aria-label={`Status of ${p.name}`} value={p.status} disabled={busy === p.id} onChange={(v) => setStatus(p, v as PlatformStatus)} options={PLATFORM_STATUSES.map((s) => ({ value: s, label: PLATFORM_STATUS_LABEL[s] }))} /></div>
                    <button type="button" className={cn(btnGhost, '!h-9 !px-2.5')} aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}><Pencil className="size-3.5" aria-hidden="true" /></button>
                  </div>
                </div>
                {msg?.id === p.id ? <Note>{msg.text}</Note> : null}
              </li>
            ))}
          </ul>
          </section>
          ))}
          </div>
        </>
      )}
      {editing ? <PlatformForm row={editing === 'new' ? null : editing} next={Math.max(0, ...list.map((p) => p.position)) + 1} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} /> : null}
    </PlatformPage>
  )
}

function PlatformForm({ row, next, onClose, onDone }: { row: Platform | null; next: number; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(row?.name ?? '')
  const [kind, setKind] = useState<PlatformKind>(row?.kind ?? 'client')
  const [summary, setSummary] = useState(row?.summary ?? '')
  const [status, setStatus] = useState<PlatformStatus>(row?.status ?? 'planned')
  const [section, setSection] = useState<Section>(row ? sectionOf(row) : 'other')
  return (
    <FormDialog
      title={row ? 'Edit platform' : 'New platform'} saveLabel={row ? 'Save changes' : 'Add platform'} check={{ name, summary }} onClose={onClose}
      onSave={async () => {
        if (!name.trim()) throw new Error('Give the platform a name.')
        const v = { name: name.trim(), kind, section, summary: summary.trim(), status }
        if (row) unwrap(await supabase.from('platforms').update(v).eq('id', row.id))
        else unwrap(await supabase.from('platforms').insert({ ...v, position: next }))
        onDone()
      }}
    >
      <div><label className={label} htmlFor="pf-name">Name</label><input id="pf-name" data-autofocus className={field} value={name} maxLength={200} onChange={(e) => setName(e.target.value)} /></div>
      <div><label className={label} htmlFor="pf-sec">Section</label><Select id="pf-sec" value={section} onChange={(v) => setSection(v as Section)} options={SECTIONS.map((x) => ({ value: x, label: SECTION_LABEL[x] }))} /></div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div><label className={label} htmlFor="pf-kind">Kind</label><Select id="pf-kind" value={kind} onChange={(v) => setKind(v as PlatformKind)} options={PLATFORM_KINDS.map((k) => ({ value: k, label: KIND_NAME[k] }))} /></div>
        <div><label className={label} htmlFor="pf-status">Status</label><Select id="pf-status" value={status} onChange={(v) => setStatus(v as PlatformStatus)} options={PLATFORM_STATUSES.map((s) => ({ value: s, label: PLATFORM_STATUS_LABEL[s] }))} /></div>
      </div>
      <div><label className={label} htmlFor="pf-sum">Summary</label><textarea id="pf-sum" className={cn(field, 'min-h-24 resize-y')} value={summary} maxLength={5000} onChange={(e) => setSummary(e.target.value)} /></div>
    </FormDialog>
  )
}
