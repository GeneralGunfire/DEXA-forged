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

/** One page for two lists: "decisions" (provisional, agreed, superseded) and "questions" (open questions and blockers). */
export default function PlatformDecisions({ mode }: { mode: 'decisions' | 'questions' }) {
  const decisions = mode === 'decisions'
  const platforms = usePlatforms()
  const [filter, setFilter] = usePlatformFilter()
  const rows = useLoad<Dec[]>(async () => unwrap<Dec[]>(await supabase.from('platform_decisions').select('*').order('created_at', { ascending: false }).limit(5000)) ?? [])
  const [editing, setEditing] = useState<Dec | 'new' | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ id: string; text: string } | null>(null)
  const list = platforms.data ?? []
  const active = list.some((p) => p.id === filter) ? filter : ''
  const shown = useMemo(() => (rows.data ?? []).filter((d) => (decisions ? d.kind === 'decision' : d.kind !== 'decision') && (!active || d.platform_id === active))
    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'open' || a.status === 'provisional' ? -1 : 1) || (a.kind === b.kind ? 0 : a.kind === 'blocker' ? -1 : 1) || b.created_at.localeCompare(a.created_at)), [rows.data, decisions, active])
  const open = shown.filter((d) => d.status === 'open').length

  async function setStatus(d: Dec, status: string) {
    if (busy || status === d.status) return
    setBusy(d.id); setMsg(null)
    try { unwrap(await supabase.from('platform_decisions').update({ status }).eq('id', d.id)); rows.reload() }
    catch (e) { setMsg({ id: d.id, text: saveError(e, false) }) }
    finally { setBusy(null) }
  }

  return (
    <PlatformPage
      title={decisions ? 'Decisions' : 'Open questions'}
      blurb={decisions ? 'What has been decided for each platform. Everything stays provisional until it is marked agreed.' : 'Questions and blockers, with who has to answer and what is recommended.'}
      platforms={platforms.data} filter={filter} setFilter={setFilter} loading={platforms.loading || rows.loading} error={platforms.error || rows.error}
      reload={() => { platforms.reload(); rows.reload() }}
      action={<button type="button" className={btn} onClick={() => setEditing('new')}><Plus className="size-4" aria-hidden="true" /> {decisions ? 'Add decision' : 'Add question'}</button>}
    >
      <Stats items={decisions
        ? [['Decisions', shown.length], ['Provisional', shown.filter((d) => d.status === 'provisional').length], ['Agreed', shown.filter((d) => d.status === 'agreed').length], ['Superseded', shown.filter((d) => d.status === 'superseded').length]]
        : [['Questions', shown.filter((d) => d.kind === 'question').length], ['Blockers', shown.filter((d) => d.kind === 'blocker').length, true], ['Open', open], ['Resolved', shown.filter((d) => d.status === 'resolved').length]]} />
      <Part id="list" title={decisions ? 'Decisions' : 'Questions and blockers'} count={shown.length} hint={decisions ? undefined : `${open} open. Blockers come first.`}>
        {shown.length === 0 ? <Empty>{decisions ? 'No decisions recorded yet.' : 'No questions or blockers recorded yet.'}</Empty> : (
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
                      <button type="button" className={cn(btnGhost, '!h-9 !px-2.5')} aria-label={`Edit ${d.title}`} onClick={() => setEditing(d)}><Pencil className="size-3.5" aria-hidden="true" /></button>
                    </div>
                  </div>
                  {msg?.id === d.id ? <Note>{msg.text}</Note> : null}
                </li>
              )
            })}
          </ul>
        )}
      </Part>
      {editing ? <DecForm decisions={decisions} row={editing === 'new' ? null : editing} platforms={list} start={active} onClose={() => setEditing(null)} onDone={() => { setEditing(null); rows.reload() }} /> : null}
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
