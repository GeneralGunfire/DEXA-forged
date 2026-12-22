import { useMemo, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { unwrap, useLoad } from '../../../lib/data'
import { btn, btnGhost, field, label } from '../calendar/cal'
import { Select } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { Empty, FormDialog, RefusalHint } from '../work/FormDialog'
import { PlatformPage, platformOptions } from './PlatformPage'
import { Rich } from './Rich'
import { GUIDE_KINDS, GUIDE_LABEL, PLATFORM_STATUS_LABEL, SECTIONS, SECTION_LABEL, sectionOf, usePlatformFilter, usePlatforms, type GuideKind, type Platform, type PGuide } from './shared'

/** What each finished platform has, its workflow and how it is used, written up one platform at a time. */
export default function PlatformBuilt() {
  const platforms = usePlatforms()
  const [filter, setFilter] = usePlatformFilter()
  const guides = useLoad<PGuide[]>(async () => unwrap<PGuide[]>(await supabase.from('platform_guides').select('*').order('position').order('created_at').limit(5000)) ?? [])
  const [editing, setEditing] = useState<{ row: PGuide | null; platformId: string; kind: GuideKind } | null>(null)
  const list = platforms.data ?? []
  const active = list.some((p) => p.id === filter) ? filter : ''
  const bySection = useMemo(() => SECTIONS.map((s) => ({ s, list: list.filter((p) => sectionOf(p) === s && (!active || p.id === active)) })).filter((g) => g.list.length > 0), [list, active])

  return (
    <PlatformPage
      title="Built platforms" blurb="For each platform: what it is, what it has, who uses it, its workflow and how it is used. Grouped by section."
      platforms={platforms.data} filter={filter} setFilter={setFilter} loading={platforms.loading || guides.loading} error={platforms.error || guides.error}
      reload={() => { platforms.reload(); guides.reload() }}
      action={<button type="button" className={btn} onClick={() => setEditing({ row: null, platformId: active, kind: 'overview' })}><Plus className="size-4" aria-hidden="true" /> Add write-up</button>}
    >
      <div className="space-y-12">
        {bySection.map(({ s, list: ps }) => (
          <section key={s} aria-label={SECTION_LABEL[s]}>
            <h2 className="border-t border-border pt-5 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">{SECTION_LABEL[s]}</h2>
            <div className="mt-4 space-y-8">
              {ps.map((p) => {
                const mine = (guides.data ?? []).filter((g) => g.platform_id === p.id)
                return (
                  <article key={p.id} className="rounded-xl border border-border px-5 py-5">
                    <header className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-lg font-semibold tracking-tight">{p.name}</h3>
                      <span className="rounded-full border border-border bg-secondary px-2 text-[11px] font-medium leading-5">{PLATFORM_STATUS_LABEL[p.status]}</span>
                    </header>
                    {p.summary ? <p className="mt-1 max-w-[72ch] text-sm text-muted-foreground">{p.summary}</p> : null}
                    {mine.length === 0 ? <div className="mt-4"><Empty>Nothing written up for this platform yet.</Empty></div> : (
                      <div className="mt-5 grid gap-x-8 gap-y-6 md:grid-cols-2">
                        {GUIDE_KINDS.flatMap((k) => mine.filter((g) => g.kind === k)).map((g) => (
                          <section key={g.id} className={cn('min-w-0', g.kind === 'workflow' && 'md:col-span-2')}>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{GUIDE_LABEL[g.kind]}</p>
                                <h4 className="mt-0.5 text-sm font-semibold">{g.title}</h4>
                              </div>
                              <button type="button" className={cn(btnGhost, '!h-8 !px-2')} aria-label={`Edit ${g.title}`} onClick={() => setEditing({ row: g, platformId: p.id, kind: g.kind })}><Pencil className="size-3.5" aria-hidden="true" /></button>
                            </div>
                            <Rich text={g.body} className="mt-2" />
                          </section>
                        ))}
                      </div>
                    )}
                    <div className="mt-5"><button type="button" className={btn} onClick={() => setEditing({ row: null, platformId: p.id, kind: 'features' })}><Plus className="size-4" aria-hidden="true" /> Add to {p.name}</button></div>
                  </article>
                )
              })}
            </div>
          </section>
        ))}
      </div>
      {editing ? <GuideForm {...editing} platforms={list} all={guides.data ?? []} onClose={() => setEditing(null)} onDone={() => { setEditing(null); guides.reload() }} /> : null}
    </PlatformPage>
  )
}

function GuideForm({ row, platformId: start, kind: startKind, platforms, all, onClose, onDone }: { row: PGuide | null; platformId: string; kind: GuideKind; platforms: Platform[]; all: PGuide[]; onClose: () => void; onDone: () => void }) {
  const [platformId, setPlatformId] = useState(start)
  const [kind, setKind] = useState<GuideKind>(startKind)
  const [title, setTitle] = useState(row?.title ?? '')
  const [body, setBody] = useState(row?.body ?? '')
  return (
    <FormDialog
      title={row ? 'Edit write-up' : 'New write-up'} saveLabel={row ? 'Save changes' : 'Add'} check={{ title, body }} onClose={onClose}
      onSave={async () => {
        if (!platformId) throw new Error('Choose the platform this belongs to.')
        if (!title.trim()) throw new Error('Give it a short title.')
        const v = { platform_id: platformId, kind, title: title.trim(), body: body.trim() }
        if (row) unwrap(await supabase.from('platform_guides').update(v).eq('id', row.id))
        else unwrap(await supabase.from('platform_guides').insert({ ...v, position: Math.max(0, ...all.filter((g) => g.platform_id === platformId).map((g) => g.position)) + 1 }))
        onDone()
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div><label className={label} htmlFor="gd-pf">Platform</label><Select id="gd-pf" value={platformId} onChange={setPlatformId} placeholder="Choose a platform" options={platformOptions(platforms)} /></div>
        <div><label className={label} htmlFor="gd-kind">Part</label><Select id="gd-kind" value={kind} onChange={(v) => setKind(v as GuideKind)} options={GUIDE_KINDS.map((k) => ({ value: k, label: GUIDE_LABEL[k] }))} /></div>
      </div>
      <div><label className={label} htmlFor="gd-title">Title</label><input id="gd-title" data-autofocus className={field} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></div>
      <div>
        <label className={label} htmlFor="gd-body">Write-up</label>
        <textarea id="gd-body" className={cn(field, 'min-h-40 resize-y')} value={body} maxLength={10000} onChange={(e) => setBody(e.target.value)} />
        <p className="mt-1.5 text-xs text-muted-foreground">Start a line with "- " for a bullet, or "1. " for a numbered step. A blank line starts a new paragraph.</p>
      </div>
      <RefusalHint />
    </FormDialog>
  )
}
