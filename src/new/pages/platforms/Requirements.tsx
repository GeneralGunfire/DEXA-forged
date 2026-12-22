import { useMemo, useState } from 'react'
import { Pencil, Plus, Search } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { unwrap, useLoad } from '../../../lib/data'
import { btn, btnGhost, field, label } from '../calendar/cal'
import { Select } from '@/components/ui/select'
import { Note } from '@/components/ui/note'
import { cn } from '@/lib/utils'
import { Empty, FormDialog, Part, RefusalHint } from '../work/FormDialog'
import { saveError } from '../work/shared'
import { Rich, Stats } from './Rich'
import { PlatformPage, platformName, platformOptions } from './PlatformPage'
import { AREAS, AREA_LABEL, PRIORITIES, REQ_KINDS, REQ_STATUSES, cap, usePlatformFilter, usePlatforms, type Area, type Platform, type Priority, type Req, type ReqKind, type ReqStatus } from './shared'

const chip = 'inline-flex items-center rounded-full border px-2 text-[11px] font-medium leading-5'
const PRIORITY_TONE: Record<Priority, string> = { must: 'border-primary/50 bg-primary/10 text-foreground', should: 'border-border bg-secondary text-foreground', could: 'border-border text-muted-foreground' }
const KIND_TONE: Record<ReqKind, string> = { requirement: 'border-border bg-secondary text-foreground', risk: 'border-destructive/50 text-destructive', question: 'border-primary/50 bg-primary/10 text-foreground' }

export default function PlatformRequirements() {
  const platforms = usePlatforms()
  const [filter, setFilter] = usePlatformFilter()
  const reqs = useLoad<Req[]>(async () => unwrap<Req[]>(await supabase.from('platform_requirements').select('*').order('created_at').limit(5000)) ?? [])
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [editing, setEditing] = useState<Req | 'new' | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ id: string; text: string } | null>(null)
  const list = platforms.data ?? []
  const active = list.some((p) => p.id === filter) ? filter : ''
  const needle = q.trim().toLowerCase()
  const shown = useMemo(() => (reqs.data ?? []).filter((r) => (!active || r.platform_id === active) && (!kind || r.kind === kind)
    && (!needle || `${r.title} ${r.detail} ${r.source_note}`.toLowerCase().includes(needle))), [reqs.data, active, kind, needle])
  const groups = useMemo(() => AREAS.map((a) => ({ a, list: shown.filter((r) => r.area === a) })).filter((g) => g.list.length > 0), [shown])

  async function setStatus(r: Req, status: ReqStatus) {
    if (busy || status === r.status) return
    setBusy(r.id); setMsg(null)
    try { unwrap(await supabase.from('platform_requirements').update({ status }).eq('id', r.id)); reqs.reload() }
    catch (e) { setMsg({ id: r.id, text: saveError(e, false) }) }
    finally { setBusy(null) }
  }

  return (
    <PlatformPage
      title="Requirements" blurb="What each platform must do, the risks and the questions, grouped by area. Nothing is final until it is marked agreed."
      platforms={platforms.data} filter={filter} setFilter={setFilter} loading={platforms.loading || reqs.loading} error={platforms.error || reqs.error}
      reload={() => { platforms.reload(); reqs.reload() }}
      action={<button type="button" className={btn} onClick={() => setEditing('new')}><Plus className="size-4" aria-hidden="true" /> Add requirement</button>}
    >
      <Stats items={[['Requirements', shown.filter((r) => r.kind === 'requirement').length], ['Must have', shown.filter((r) => r.priority === 'must' && r.status !== 'dropped').length], ['Agreed', shown.filter((r) => r.status === 'agreed' || r.status === 'done').length], ['Risks', shown.filter((r) => r.kind === 'risk' && r.status !== 'dropped').length, true]]} />
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-52 max-w-sm flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input type="search" className={cn(field, 'h-9 pl-9')} placeholder="Search requirements" aria-label="Search requirements" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select className="w-44" aria-label="Filter by kind" value={kind} onChange={setKind} options={[{ value: '', label: 'All kinds' }, ...REQ_KINDS.map((k) => ({ value: k, label: cap(k) }))]} />
      </div>
      <div className="mt-8 space-y-10">
        {groups.length === 0 ? <Empty>{(reqs.data ?? []).length ? 'No requirements match your filters.' : 'Nothing recorded yet. Add a requirement, a risk or a question.'}</Empty> : groups.map((g) => (
          <Part key={g.a} id={g.a} title={AREA_LABEL[g.a]} count={g.list.length}>
            <ul className="divide-y divide-border border-y border-border">
              {g.list.map((r) => (
                <li key={r.id} className={cn('px-1 py-4', r.status === 'dropped' && 'opacity-60')}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                        <span className={cn(chip, KIND_TONE[r.kind])}>{cap(r.kind)}</span>
                        <span className={cn(chip, PRIORITY_TONE[r.priority])}>{cap(r.priority)}</span>
                        <span className={cn('break-words', r.status === 'dropped' && 'line-through')}>{r.title}</span>
                      </p>
                      {r.detail ? <Rich text={r.detail} className="mt-2" /> : null}
                      <p className="mt-1.5 text-[11px] text-muted-foreground">{platformName(list, r.platform_id)}{r.source_note ? ` · ${r.source_note}` : ''}</p>
                    </div>
                    <div className="flex items-start gap-2">
                      <div className="w-36"><Select aria-label={`Status of ${r.title}`} value={r.status} disabled={busy === r.id} onChange={(v) => setStatus(r, v as ReqStatus)} options={REQ_STATUSES.map((s) => ({ value: s, label: cap(s) }))} /></div>
                      <button type="button" className={cn(btnGhost, '!h-9 !px-2.5')} aria-label={`Edit ${r.title}`} onClick={() => setEditing(r)}><Pencil className="size-3.5" aria-hidden="true" /></button>
                    </div>
                  </div>
                  {msg?.id === r.id ? <Note>{msg.text}</Note> : null}
                </li>
              ))}
            </ul>
          </Part>
        ))}
      </div>
      {editing ? <ReqForm row={editing === 'new' ? null : editing} platforms={list} start={active} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reqs.reload() }} /> : null}
    </PlatformPage>
  )
}

function ReqForm({ row, platforms, start, onClose, onDone }: { row: Req | null; platforms: Platform[]; start: string; onClose: () => void; onDone: () => void }) {
  const [platformId, setPlatformId] = useState(row?.platform_id ?? start ?? '')
  const [area, setArea] = useState<Area>(row?.area ?? 'other')
  const [kind, setKind] = useState<ReqKind>(row?.kind ?? 'requirement')
  const [priority, setPriority] = useState<Priority>(row?.priority ?? 'should')
  const [status, setStatus] = useState<ReqStatus>(row?.status ?? 'proposed')
  const [title, setTitle] = useState(row?.title ?? '')
  const [detail, setDetail] = useState(row?.detail ?? '')
  const [source, setSource] = useState(row?.source_note ?? '')
  return (
    <FormDialog
      title={row ? 'Edit requirement' : 'New requirement'} saveLabel={row ? 'Save changes' : 'Add requirement'} check={{ title, detail, source }} onClose={onClose}
      onSave={async () => {
        if (!platformId) throw new Error('Choose the platform this belongs to.')
        if (!title.trim()) throw new Error('Give it a one-line title.')
        const v = { platform_id: platformId, area, kind, priority, status, title: title.trim(), detail: detail.trim(), source_note: source.trim() }
        if (row) unwrap(await supabase.from('platform_requirements').update(v).eq('id', row.id))
        else unwrap(await supabase.from('platform_requirements').insert(v))
        onDone()
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div><label className={label} htmlFor="rq-pf">Platform</label><Select id="rq-pf" value={platformId} onChange={setPlatformId} placeholder="Choose a platform" options={platformOptions(platforms)} /></div>
        <div><label className={label} htmlFor="rq-area">Area</label><Select id="rq-area" value={area} onChange={(v) => setArea(v as Area)} options={AREAS.map((a) => ({ value: a, label: AREA_LABEL[a] }))} /></div>
        <div><label className={label} htmlFor="rq-kind">Kind</label><Select id="rq-kind" value={kind} onChange={(v) => setKind(v as ReqKind)} options={REQ_KINDS.map((k) => ({ value: k, label: cap(k) }))} /></div>
        <div><label className={label} htmlFor="rq-pri">Priority</label><Select id="rq-pri" value={priority} onChange={(v) => setPriority(v as Priority)} options={PRIORITIES.map((k) => ({ value: k, label: cap(k) }))} /></div>
      </div>
      <div><label className={label} htmlFor="rq-title">Title</label><input id="rq-title" data-autofocus className={field} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></div>
      <div><label className={label} htmlFor="rq-detail">Detail</label><textarea id="rq-detail" className={cn(field, 'min-h-28 resize-y')} value={detail} maxLength={10000} onChange={(e) => setDetail(e.target.value)} /></div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div><label className={label} htmlFor="rq-status">Status</label><Select id="rq-status" value={status} onChange={(v) => setStatus(v as ReqStatus)} options={REQ_STATUSES.map((k) => ({ value: k, label: cap(k) }))} /></div>
        <div><label className={label} htmlFor="rq-src">Where it came from</label><input id="rq-src" className={field} value={source} maxLength={1000} onChange={(e) => setSource(e.target.value)} /></div>
      </div>
      <RefusalHint />
    </FormDialog>
  )
}
