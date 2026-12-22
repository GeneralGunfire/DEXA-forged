import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { unwrap, useLoad } from '../../../lib/data'
import { btn, btnGhost, dateTimeLabel, field, label } from '../calendar/cal'
import { Select } from '@/components/ui/select'
import { Note } from '@/components/ui/note'
import { cn } from '@/lib/utils'
import { Empty, FormDialog, Part, RefusalHint, useCanEdit } from '../work/FormDialog'
import { reorder, saveError } from '../work/shared'
import { Rich, Stats } from './Rich'
import { PlatformPage, platformName, platformOptions } from './PlatformPage'
import { STAGE_STATUSES, STAGE_STATUS_LABEL, usePlatformFilter, usePlatforms, type Platform, type PStage, type StageStatus } from './shared'

const DOT: Record<StageStatus, string> = { planned: 'bg-muted-foreground/60', in_progress: 'bg-primary', done: 'bg-primary/50', blocked: 'bg-destructive', dropped: 'bg-border' }

export default function PlatformPlan() {
  const platforms = usePlatforms()
  const [filter, setFilter] = usePlatformFilter()
  const stages = useLoad<PStage[]>(async () => unwrap<PStage[]>(await supabase.from('platform_stages').select('*').order('position').limit(5000)) ?? [])
  const [editing, setEditing] = useState<PStage | 'new' | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ id: string; text: string } | null>(null)
  const canEdit = useCanEdit()
  const list = platforms.data ?? []
  const active = list.some((p) => p.id === filter) ? filter : ''
  const groups = useMemo(() => list.filter((p) => !active || p.id === active)
    .map((p) => ({ p, list: (stages.data ?? []).filter((s) => s.platform_id === p.id).sort((a, b) => a.position - b.position) })).filter((g) => g.list.length > 0), [list, stages.data, active])

  async function setStatus(s: PStage, status: StageStatus) {
    if (busy || status === s.status) return
    setBusy(s.id); setMsg(null)
    try { unwrap(await supabase.from('platform_stages').update({ status }).eq('id', s.id)); stages.reload() }
    catch (e) { setMsg({ id: s.id, text: saveError(e, false) }) }
    finally { setBusy(null) }
  }

  async function move(group: PStage[], s: PStage, dir: 'up' | 'down') {
    const updates = reorder(group, s.id, dir)
    if (busy || updates.length === 0) return
    setBusy(s.id); setMsg(null)
    try {
      const results = await Promise.all(updates.map((u) => supabase.from('platform_stages').update({ position: u.position }).eq('id', u.id)))
      const failed = results.find((r) => r.error)
      if (failed) throw failed.error
    } catch (e) {
      setMsg({ id: s.id, text: `The stage order may be only partly changed, so the list has been reloaded. ${saveError(e, false)}` })
    } finally { stages.reload(); setBusy(null) }
  }

  return (
    <PlatformPage
      title="Plan" blurb="The build stages for each platform, in order. The database records when a stage is marked done."
      platforms={platforms.data} filter={filter} setFilter={setFilter} loading={platforms.loading || stages.loading} error={platforms.error || stages.error}
      reload={() => { platforms.reload(); stages.reload() }}
      action={<button type="button" className={btn} onClick={() => setEditing('new')}><Plus className="size-4" aria-hidden="true" /> Add stage</button>}
    >
      {groups.length === 0 ? <Empty>No stages planned yet. Add the first stage.</Empty> : (
        <div className="space-y-10">
          <Stats items={(() => { const all = groups.flatMap((g) => g.list).filter((s) => s.status !== 'dropped'); return [['Stages', all.length], ['Done', all.filter((s) => s.status === 'done').length], ['In progress', all.filter((s) => s.status === 'in_progress').length], ['Blocked', all.filter((s) => s.status === 'blocked').length, true]] as [string, number, boolean?][] })()} />
          {groups.map(({ p, list: ss }) => (
            <Part key={p.id} id={p.id} title={p.name} count={ss.length} hint={`${ss.filter((s) => s.status === 'done').length} of ${ss.filter((s) => s.status !== 'dropped').length} stages done`}>
              <ol className="divide-y divide-border border-y border-border">
                {ss.map((s, i) => (
                  <li key={s.id} className={cn('grid gap-x-4 gap-y-2 px-1 py-4 md:grid-cols-[2rem_minmax(0,1fr)_14rem]', s.status === 'dropped' && 'opacity-60')}>
                    <span className="text-sm tabular-nums text-muted-foreground">{i + 1}.</span>
                    <div className="min-w-0">
                      <h3 className="flex flex-wrap items-center gap-2 break-words text-sm font-semibold">
                        <span aria-hidden="true" className={cn('size-2 rounded-full', DOT[s.status])} />
                        <span className={cn(s.status === 'dropped' && 'line-through')}>{s.title}</span>
                      </h3>
                      {s.goal ? <div className="mt-2"><p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">Goal</p><Rich text={s.goal} /></div> : null}
                      {s.done_when ? <div className="mt-2"><p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">Done when</p><Rich text={s.done_when} /></div> : null}
                      {s.notes ? <div className="mt-2 text-muted-foreground"><p className="text-[11px] font-medium uppercase tracking-[0.12em]">Notes</p><Rich text={s.notes} className="text-muted-foreground" /></div> : null}
                      {s.completed_at ? <p className="mt-1.5 text-[11px] text-muted-foreground">Completed {dateTimeLabel(s.completed_at)}</p> : null}
                      {msg?.id === s.id ? <Note>{msg.text}</Note> : null}
                    </div>
                    <div className="flex items-start gap-2 md:justify-end">
                      {canEdit ? (
                        <div className="flex flex-col gap-0.5">
                          <button type="button" className={cn(btnGhost, '!h-[1.1rem] !w-7 !px-0')} aria-label={`Move ${s.title} up`} disabled={busy !== null || i === 0} onClick={() => move(ss, s, 'up')}><ArrowUp className="size-3.5" aria-hidden="true" /></button>
                          <button type="button" className={cn(btnGhost, '!h-[1.1rem] !w-7 !px-0')} aria-label={`Move ${s.title} down`} disabled={busy !== null || i === ss.length - 1} onClick={() => move(ss, s, 'down')}><ArrowDown className="size-3.5" aria-hidden="true" /></button>
                        </div>
                      ) : null}
                      <div className="w-36"><Select aria-label={`Status of ${s.title}`} value={s.status} disabled={busy === s.id} onChange={(v) => setStatus(s, v as StageStatus)} options={STAGE_STATUSES.map((x) => ({ value: x, label: STAGE_STATUS_LABEL[x] }))} /></div>
                      <button type="button" className={cn(btnGhost, '!h-9 !px-2.5')} aria-label={`Edit ${s.title}`} onClick={() => setEditing(s)}><Pencil className="size-3.5" aria-hidden="true" /></button>
                    </div>
                  </li>
                ))}
              </ol>
            </Part>
          ))}
        </div>
      )}
      {editing ? <StageForm row={editing === 'new' ? null : editing} platforms={list} start={active} all={stages.data ?? []} onClose={() => setEditing(null)} onDone={() => { setEditing(null); stages.reload() }} /> : null}
    </PlatformPage>
  )
}

function StageForm({ row, platforms, start, all, onClose, onDone }: { row: PStage | null; platforms: Platform[]; start: string; all: PStage[]; onClose: () => void; onDone: () => void }) {
  const [platformId, setPlatformId] = useState(row?.platform_id ?? start ?? '')
  const [title, setTitle] = useState(row?.title ?? '')
  const [goal, setGoal] = useState(row?.goal ?? '')
  const [doneWhen, setDoneWhen] = useState(row?.done_when ?? '')
  const [status, setStatus] = useState<StageStatus>(row?.status ?? 'planned')
  const [notes, setNotes] = useState(row?.notes ?? '')
  return (
    <FormDialog
      title={row ? 'Edit stage' : 'New stage'} saveLabel={row ? 'Save changes' : 'Add stage'} check={{ title, goal, doneWhen, notes }} onClose={onClose}
      onSave={async () => {
        if (!platformId) throw new Error('Choose the platform this belongs to.')
        if (!title.trim()) throw new Error('Give the stage a title.')
        const v = { title: title.trim(), goal: goal.trim(), done_when: doneWhen.trim(), notes: notes.trim(), status }
        if (row) unwrap(await supabase.from('platform_stages').update(v).eq('id', row.id))
        else unwrap(await supabase.from('platform_stages').insert({ ...v, platform_id: platformId, position: Math.max(0, ...all.filter((s) => s.platform_id === platformId).map((s) => s.position)) + 1 }))
        onDone()
      }}
    >
      {row ? <p className="text-sm text-muted-foreground">Platform: {platformName(platforms, row.platform_id)}</p>
        : <div><label className={label} htmlFor="ps-pf">Platform</label><Select id="ps-pf" value={platformId} onChange={setPlatformId} placeholder="Choose a platform" options={platformOptions(platforms)} /></div>}
      <div><label className={label} htmlFor="ps-title">Title</label><input id="ps-title" data-autofocus className={field} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></div>
      <div><label className={label} htmlFor="ps-goal">Goal</label><textarea id="ps-goal" className={cn(field, 'min-h-20 resize-y')} value={goal} maxLength={5000} onChange={(e) => setGoal(e.target.value)} /></div>
      <div><label className={label} htmlFor="ps-done">Done when</label><textarea id="ps-done" className={cn(field, 'min-h-20 resize-y')} value={doneWhen} maxLength={5000} onChange={(e) => setDoneWhen(e.target.value)} /></div>
      <div><label className={label} htmlFor="ps-status">Status</label><Select id="ps-status" value={status} onChange={(v) => setStatus(v as StageStatus)} options={STAGE_STATUSES.map((x) => ({ value: x, label: STAGE_STATUS_LABEL[x] }))} /></div>
      <div><label className={label} htmlFor="ps-notes">Notes</label><textarea id="ps-notes" className={cn(field, 'min-h-24 resize-y')} value={notes} maxLength={10000} onChange={(e) => setNotes(e.target.value)} /></div>
      <RefusalHint />
    </FormDialog>
  )
}
