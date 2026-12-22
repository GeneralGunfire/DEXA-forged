import { useMemo, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { unwrap, useLoad } from '../../../lib/data'
import { btn, btnGhost, field, label } from '../calendar/cal'
import { ago, TYPE_DOT } from '../databases/shared'
import { Select } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { Empty, FormDialog, Part, RefusalHint } from '../work/FormDialog'
import { Rich, Stats } from './Rich'
import { PlatformPage, platformName, platformOptions } from './PlatformPage'
import { PROGRESS_TYPES, usePlatformFilter, usePlatforms, type PEntry, type Platform, type ProgressType } from './shared'

export default function PlatformProgress() {
  const platforms = usePlatforms()
  const [filter, setFilter] = usePlatformFilter()
  const entries = useLoad<PEntry[]>(async () => unwrap<PEntry[]>(await supabase.from('platform_progress').select('*').order('happened_at', { ascending: false }).limit(5000)) ?? [])
  const [type, setType] = useState('')
  const [editing, setEditing] = useState<PEntry | 'new' | null>(null)
  const list = platforms.data ?? []
  const active = list.some((p) => p.id === filter) ? filter : ''
  const shown = useMemo(() => (entries.data ?? []).filter((e) => (!active || e.platform_id === active) && (!type || e.type === type)), [entries.data, active, type])

  return (
    <PlatformPage
      title="Progress" blurb="What has happened on each platform, newest first: actions, decisions, notes, errors and fixes."
      platforms={platforms.data} filter={filter} setFilter={setFilter} loading={platforms.loading || entries.loading} error={platforms.error || entries.error}
      reload={() => { platforms.reload(); entries.reload() }}
      action={<button type="button" className={btn} onClick={() => setEditing('new')}><Plus className="size-4" aria-hidden="true" /> Add entry</button>}
    >
      <Stats items={[['Entries', shown.length], ['Open errors', shown.filter((e) => e.type === 'Error').length - shown.filter((e) => e.type === 'Fix').length > 0 ? shown.filter((e) => e.type === 'Error').length - shown.filter((e) => e.type === 'Fix').length : 0, true], ['Decisions', shown.filter((e) => e.type === 'Decision').length], ['Fixes', shown.filter((e) => e.type === 'Fix').length]]} />
      <Part id="entries" title="Entries" count={shown.length} action={
        <Select className="w-40" aria-label="Filter by type" value={type} onChange={setType} options={[{ value: '', label: 'All types' }, ...PROGRESS_TYPES.map((t) => ({ value: t, label: t }))]} />
      }>
        {shown.length === 0 ? <Empty>Nothing has been logged yet. Add an entry.</Empty> : (
          <ul className="divide-y divide-border border-y border-border">
            {shown.map((e) => (
              <li key={e.id} className="flex items-start gap-3 px-1 py-3">
                <span className="mt-0.5 inline-flex w-[5.5rem] shrink-0 items-center gap-1.5 rounded-full border border-border px-2 text-[11px] font-medium leading-5 text-foreground">
                  <span aria-hidden="true" className={cn('size-1.5 rounded-full', TYPE_DOT[e.type] ?? 'bg-border')} />{e.type}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-medium leading-snug">{e.title}</p>
                  {e.detail ? <Rich text={e.detail} className="mt-1" /> : null}
                  <p className="mt-1 text-[11px] text-muted-foreground">{platformName(list, e.platform_id)}{e.author ? ` · ${e.author}` : ''}</p>
                </div>
                <time dateTime={e.happened_at} className="mt-0.5 shrink-0 text-[11px] text-muted-foreground">{new Date(e.happened_at).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Johannesburg' })} · {ago(e.happened_at)}</time>
                <button type="button" className={cn(btnGhost, '!h-8 !px-2')} aria-label={`Edit ${e.title}`} onClick={() => setEditing(e)}><Pencil className="size-3.5" aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        )}
      </Part>
      {editing ? <EntryForm row={editing === 'new' ? null : editing} platforms={list} start={active} onClose={() => setEditing(null)} onDone={() => { setEditing(null); entries.reload() }} /> : null}
    </PlatformPage>
  )
}

function EntryForm({ row, platforms, start, onClose, onDone }: { row: PEntry | null; platforms: Platform[]; start: string; onClose: () => void; onDone: () => void }) {
  const [platformId, setPlatformId] = useState(row?.platform_id ?? start ?? '')
  const [type, setType] = useState<ProgressType>(row?.type ?? 'Note')
  const [title, setTitle] = useState(row?.title ?? '')
  const [detail, setDetail] = useState(row?.detail ?? '')
  const [author, setAuthor] = useState(row?.author ?? '')
  return (
    <FormDialog
      title={row ? 'Edit entry' : 'New entry'} saveLabel={row ? 'Save changes' : 'Add entry'} check={{ title, detail, author }} onClose={onClose}
      onSave={async () => {
        if (!platformId) throw new Error('Choose the platform this belongs to.')
        if (!title.trim()) throw new Error('Give it a one-line title.')
        const v = { platform_id: platformId, type, title: title.trim(), detail: detail.trim(), author: author.trim() }
        if (row) unwrap(await supabase.from('platform_progress').update(v).eq('id', row.id))
        else unwrap(await supabase.from('platform_progress').insert(v))
        onDone()
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div><label className={label} htmlFor="pe-pf">Platform</label><Select id="pe-pf" value={platformId} onChange={setPlatformId} placeholder="Choose a platform" options={platformOptions(platforms)} /></div>
        <div><label className={label} htmlFor="pe-type">Type</label><Select id="pe-type" value={type} onChange={(v) => setType(v as ProgressType)} options={PROGRESS_TYPES.map((t) => ({ value: t, label: t }))} /></div>
      </div>
      <div><label className={label} htmlFor="pe-title">Title</label><input id="pe-title" data-autofocus className={field} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></div>
      <div><label className={label} htmlFor="pe-detail">Detail</label><textarea id="pe-detail" className={cn(field, 'min-h-28 resize-y')} value={detail} maxLength={10000} onChange={(e) => setDetail(e.target.value)} /></div>
      <div><label className={label} htmlFor="pe-author">Who (optional)</label><input id="pe-author" className={field} value={author} maxLength={100} onChange={(e) => setAuthor(e.target.value)} /></div>
      <RefusalHint />
    </FormDialog>
  )
}
