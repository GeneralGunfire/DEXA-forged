import { useMemo, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { unwrap, useLoad } from '../../../lib/data'
import { dateTimeLabel, btn, btnGhost, field, label } from '../calendar/cal'
import { Select } from '@/components/ui/select'
import { Note } from '@/components/ui/note'
import { cn } from '@/lib/utils'
import { Empty, FormDialog, Part, RefusalHint } from '../work/FormDialog'
import { saveError } from '../work/shared'
import { Rich, Stats } from './Rich'
import { PlatformPage, platformName, platformOptions } from './PlatformPage'
import { DECISION_STATUSES, FOR_WHOM, FOR_WHOM_LABEL, cap, usePlatformFilter, usePlatforms, type Dec, type DecKind, type ForWhom, type Platform } from './shared'

const chip = 'inline-flex items-center rounded-full border px-2 text-[11px] font-medium leading-5'
const KIND_TONE: Record<DecKind, string> = { blocker: 'border-destructive/50 text-destructive', question: 'border-primary/50 bg-primary/10 text-foreground', decision: 'border-border bg-secondary text-foreground' }

const order = (a: Dec, b: Dec) => (a.status === b.status ? 0 : a.status === 'open' || a.status === 'provisional' ? -1 : 1) || (a.kind === b.kind ? 0 : a.kind === 'blocker' ? -1 : 1) || b.created_at.localeCompare(a.created_at)

/** Decisions, with the open questions and blockers as a sub-section underneath. */
export default function PlatformDecisions() {
  const platforms = usePlatforms()
  const [filter, setFilter] = usePlatformFilter()
  const rows = useLoad<Dec[]>(async () => unwrap<Dec[]>(await supabase.from('platform_decisions').select('*').order('created_at', { ascending: false }).limit(5000)) ?? [])
  const [editing, setEditing] = useState<{ row: Dec | null; decisions: boolean } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ id: string; text: string } | null>(null)
  const list = platforms.data ?? []
  const active = list.some((p) => p.id === filter) ? filter : ''
  const mine = useMemo(() => (rows.data ?? []).filter((d) => !active || d.platform_id === active), [rows.data, active])
  const decs = useMemo(() => mine.filter((d) => d.kind === 'decision').sort(order), [mine])
  const qs = useMemo(() => mine.filter((d) => d.kind !== 'decision').sort(order), [mine])
  const open = qs.filter((d) => d.status === 'open').length

  async function setStatus(d: Dec, status: string) {
    if (busy || status === d.status) return
    setBusy(d.id); setMsg(null)
    try { unwrap(await supabase.from('platform_decisions').update({ status }).eq('id', d.id)); rows.reload() }
    catch (e) { setMsg({ id: d.id, text: saveError(e, false) }) }
    finally { setBusy(null) }
  }

  const items = (shown: Dec[], empty: string) => shown.length === 0 ? <Empty>{empty}</Empty> : (
    <ul className="divide-y divide-border border-y border-border">
      {shown.map((d) => {
        const closed = d.status === 'resolved' || d.status === 'superseded'
        return (
          <li key={d.id} className={cn('px-1 py-4', closed && 'opacity-70')}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  <span className={cn(chip, KIND_TONE[d.kind])}>{cap(d.kind)}</span>
                  <span className="break-words">{d.title}</span>
                  {closed ? <span className={cn(chip, 'border-border font-normal text-muted-foreground')}>{cap(d.status)}</span> : null}
                </p>
                {d.body ? <Rich text={d.body} className="mt-2" /> : null}
                {d.recommendation ? <div className="mt-3 max-w-[72ch] rounded-md border border-border bg-secondary/40 px-3 py-2"><p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">Recommendation</p><Rich text={d.recommendation} className="mt-1" /></div> : null}
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {platformName(list, d.platform_id)}{d.for_whom ? ` · For ${FOR_WHOM_LABEL[d.for_whom]}` : ''} · {d.resolved_at ? `Resolved ${dateTimeLabel(d.resolved_at)}` : `Raised ${dateTimeLabel(d.created_at)}`}
                </p>
              </div>
              <div className="flex items-start gap-2">
                {d.kind === 'decision'
                  ? <div className="w-36"><Select aria-label={`Status of ${d.title}`} value={d.status} disabled={busy === d.id} onChange={(v) => setStatus(d, v)} options={DECISION_STATUSES.map((s) => ({ value: s, label: cap(s) }))} /></div>
                  : <button type="button" className={cn(btn, '!h-8')} disabled={busy === d.id} onClick={() => setStatus(d, d.status === 'open' ? 'resolved' : 'open')}>{d.status === 'open' ? 'Mark resolved' : 'Reopen'}</button>}
                <button type="button" className={cn(btnGhost, '!h-9 !px-2.5')} aria-label={`Edit ${d.title}`} onClick={() => setEditing({ row: d, decisions: d.kind === 'decision' })}><Pencil className="size-3.5" aria-hidden="true" /></button>
              </div>
            </div>
            {msg?.id === d.id ? <Note>{msg.text}</Note> : null}
          </li>
        )
      })}
    </ul>
  )

  return (
    <PlatformPage
      title="Decisions" blurb="What has been decided for each platform, and the open questions and blockers still to answer. Everything stays provisional until it is marked agreed."
      platforms={platforms.data} filter={filter} setFilter={setFilter} loading={platforms.loading || rows.loading} error={platforms.error || rows.error}
      reload={() => { platforms.reload(); rows.reload() }}
    >
      <Stats items={[['Decisions', decs.length], ['Agreed', decs.filter((d) => d.status === 'agreed').length], ['Open questions', qs.filter((d) => d.kind === 'question' && d.status === 'open').length], ['Open blockers', qs.filter((d) => d.kind === 'blocker' && d.status === 'open').length, true]]} />
      <div className="space-y-12">
        <Part id="decisions" title="Decisions" count={decs.length} action={<button type="button" className={btn} onClick={() => setEditing({ row: null, decisions: true })}><Plus className="size-4" aria-hidden="true" /> Add decision</button>}>
          {items(decs, 'No decisions recorded yet.')}
        </Part>
        <div className="ml-0 border-l-2 border-border pl-5 sm:pl-6">
          <Part id="questions" title="Open questions and blockers" count={qs.length} hint={`${open} open. Blockers come first.`} action={<button type="button" className={btn} onClick={() => setEditing({ row: null, decisions: false })}><Plus className="size-4" aria-hidden="true" /> Add question</button>}>
            {items(qs, 'No questions or blockers recorded yet.')}
          </Part>
        </div>
      </div>
      {editing ? <DecForm decisions={editing.decisions} row={editing.row} platforms={list} start={active} onClose={() => setEditing(null)} onDone={() => { setEditing(null); rows.reload() }} /> : null}
    </PlatformPage>
  )
}

function DecForm({ decisions, row, platforms, start, onClose, onDone }: { decisions: boolean; row: Dec | null; platforms: Platform[]; start: string; onClose: () => void; onDone: () => void }) {
  const [platformId, setPlatformId] = useState(row?.platform_id ?? start ?? '')
  const [kind, setKind] = useState<DecKind>(row?.kind ?? (decisions ? 'decision' : 'question'))
  const [title, setTitle] = useState(row?.title ?? '')
  const [body, setBody] = useState(row?.body ?? '')
  const [rec, setRec] = useState(row?.recommendation ?? '')
  const [who, setWho] = useState<ForWhom | ''>(row?.for_whom ?? '')
  return (
    <FormDialog
      title={row ? 'Edit item' : decisions ? 'New decision' : 'New question'} saveLabel={row ? 'Save changes' : 'Add'} check={{ title, body, rec }} onClose={onClose}
      onSave={async () => {
        if (!platformId) throw new Error('Choose the platform this belongs to.')
        if (!title.trim()) throw new Error('Give it a one-line title.')
        const v = { platform_id: platformId, title: title.trim(), body: body.trim(), recommendation: rec.trim(), for_whom: who || null }
        // the kind (and so the set of statuses) is fixed once an item exists
        if (row) unwrap(await supabase.from('platform_decisions').update(v).eq('id', row.id))
        else unwrap(await supabase.from('platform_decisions').insert({ ...v, kind, status: kind === 'decision' ? 'provisional' : 'open' }))
        onDone()
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div><label className={label} htmlFor="dc-pf">Platform</label><Select id="dc-pf" value={platformId} onChange={setPlatformId} placeholder="Choose a platform" options={platformOptions(platforms)} /></div>
        {!decisions && !row ? (
          <div><label className={label} htmlFor="dc-kind">Kind</label><Select id="dc-kind" value={kind} onChange={(v) => setKind(v as DecKind)} options={[{ value: 'question', label: 'Question' }, { value: 'blocker', label: 'Blocker' }]} /></div>
        ) : null}
        {!decisions ? (
          <div><label className={label} htmlFor="dc-who">Who answers</label><Select id="dc-who" value={who} onChange={(v) => setWho(v as ForWhom | '')} options={[{ value: '', label: 'Not set' }, ...FOR_WHOM.map((w) => ({ value: w, label: FOR_WHOM_LABEL[w] }))]} /></div>
        ) : null}
      </div>
      <div><label className={label} htmlFor="dc-title">Title</label><input id="dc-title" data-autofocus className={field} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></div>
      <div><label className={label} htmlFor="dc-body">Detail</label><textarea id="dc-body" className={cn(field, 'min-h-28 resize-y')} value={body} maxLength={10000} onChange={(e) => setBody(e.target.value)} /></div>
      <div><label className={label} htmlFor="dc-rec">Recommendation</label><textarea id="dc-rec" className={cn(field, 'min-h-20 resize-y')} value={rec} maxLength={5000} onChange={(e) => setRec(e.target.value)} /></div>
      <RefusalHint />
    </FormDialog>
  )
}
