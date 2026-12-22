import { useMemo, useState, type FormEvent } from 'react'
import { ChevronRight, Download, ExternalLink, Pencil, Upload } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { ACCEPT_DOC, checkFile, describe, downloadFile, fileKind, fmtBytes, fmtDate, unwrap, uploadFile, useLoad } from '../../../lib/data'
import { checkRedaction } from '../../../lib/redact'
import { btn, btnGhost, btnPrimary, field, label, todayKey } from '../calendar/cal'
import { Dialog } from '@/components/ui/dialog'
import { Select } from '@/components/ui/select'
import { DatePicker } from '@/components/ui/date-picker'
import { FileField } from '@/components/ui/file-field'
import { Note } from '@/components/ui/note'
import { cn } from '@/lib/utils'
import { Viewer, canView, ext } from '../documents/Viewer'
import { Empty } from '../work/FormDialog'
import { PlatformPage, platformOptions } from './PlatformPage'
import { SECTIONS, SECTION_LABEL, sectionOf, usePlatformFilter, usePlatforms, type Platform } from './shared'

type Doc = { id: string; platform_id: string; name: string; description: string; document_date: string; path: string; mime: string | null; size: number | null; is_current: boolean; replaces_id: string | null; created_at: string }
const stripExt = (n: string) => n.replace(/\.[^.]+$/, '')

export default function PlatformDocuments() {
  const platforms = usePlatforms()
  const [filter, setFilter] = usePlatformFilter()
  const docs = useLoad<Doc[]>(async () => unwrap<Doc[]>(await supabase.from('platform_documents').select('*').order('created_at', { ascending: false }).limit(5000)) ?? [])
  const [form, setForm] = useState<{ doc?: Doc; replace?: boolean } | null>(null)
  const [viewing, setViewing] = useState<Doc | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const list = platforms.data ?? []
  const active = list.some((p) => p.id === filter) ? filter : ''
  const all = docs.data ?? []
  const byId = useMemo(() => new Map(all.map((d) => [d.id, d])), [all])
  const earlier = (d: Doc) => { const out: Doc[] = []; let c = d.replaces_id ? byId.get(d.replaces_id) : undefined; while (c && out.length < 50) { out.push(c); c = c.replaces_id ? byId.get(c.replaces_id) : undefined } return out }
  const groups = useMemo(() => SECTIONS.flatMap((s) => list.filter((p) => sectionOf(p) === s && (!active || p.id === active)).map((p) => ({ s, p, docs: all.filter((d) => d.platform_id === p.id && d.is_current) }))).filter((g) => g.docs.length > 0), [list, all, active])
  const download = async (d: Doc) => { try { await downloadFile(d.path, `${d.name}.${ext(d.path)}`); setMsg(null) } catch (e) { setMsg(describe(e)) } }

  return (
    <PlatformPage
      title="Documents" blurb="Files for each platform, grouped by section. Replacing a file keeps the old one as an earlier copy."
      platforms={platforms.data} filter={filter} setFilter={setFilter} loading={platforms.loading || docs.loading} error={platforms.error || docs.error}
      reload={() => { platforms.reload(); docs.reload() }}
      action={<button type="button" className={btnPrimary} onClick={() => setForm({})}><Upload className="size-4" aria-hidden="true" /> Upload document</button>}
    >
      {msg ? <Note>{msg}</Note> : null}
      {groups.length === 0 ? <Empty>No documents yet. Upload the first one.</Empty> : (
        <div className="space-y-10">
          {groups.map(({ s, p, docs: ds }) => (
            <section key={p.id} aria-label={p.name} className="border-t border-border pt-5">
              <h2 className="flex flex-wrap items-baseline gap-x-3 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                {p.name}<span className="tabular-nums normal-case tracking-normal">{ds.length}</span><span className="normal-case tracking-normal text-muted-foreground/70">{SECTION_LABEL[s]}</span>
              </h2>
              <ul className="mt-3 divide-y divide-border border-y border-border">
                {ds.map((d) => {
                  const old = earlier(d)
                  return (
                    <li key={d.id} className="py-4">
                      <div className="flex flex-wrap items-start gap-4">
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-secondary text-[10px] font-semibold tracking-wide text-muted-foreground">{fileKind(d.mime, d.path).toUpperCase().slice(0, 4)}</span>
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-medium">{d.name}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{[fileKind(d.mime, d.path), fmtBytes(d.size), fmtDate(d.document_date)].filter(Boolean).join(' · ')}</p>
                          {d.description ? <p className="mt-2 max-w-[72ch] whitespace-pre-wrap break-words text-sm leading-6 text-foreground/90">{d.description}</p> : null}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {canView(d) ? <button type="button" className={cn(btn, '!h-8')} onClick={() => setViewing(d)}><ExternalLink className="size-3.5" aria-hidden="true" /> View</button> : null}
                          <button type="button" className={cn(btn, '!h-8')} onClick={() => download(d)}><Download className="size-3.5" aria-hidden="true" /> Download</button>
                          <button type="button" className={cn(btnGhost, '!h-8 !px-2')} onClick={() => setForm({ doc: d, replace: true })}><Upload className="size-3.5" aria-hidden="true" /> Replace</button>
                          <button type="button" className={cn(btnGhost, '!h-8 !px-2')} onClick={() => setForm({ doc: d })}><Pencil className="size-3.5" aria-hidden="true" /> Edit details</button>
                        </div>
                      </div>
                      {old.length ? <Earlier list={old} onView={setViewing} onDownload={download} /> : null}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
      {form ? <DocForm key={`${form.doc?.id}${form.replace}`} doc={form.doc} replace={!!form.replace} platforms={list} start={active} onClose={() => setForm(null)} onDone={() => { setForm(null); docs.reload() }} /> : null}
      <Viewer doc={viewing} onClose={() => setViewing(null)} />
    </PlatformPage>
  )
}

function Earlier({ list, onView, onDownload }: { list: Doc[]; onView: (d: Doc) => void; onDownload: (d: Doc) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-3 pl-14">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground">
        <ChevronRight aria-hidden="true" className={cn('size-3.5 transition-transform', open && 'rotate-90')} /> Earlier copies ({list.length})
      </button>
      {open ? (
        <ul className="mt-2 divide-y divide-border/60">
          {list.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-3 py-2 text-xs">
              <span className="text-muted-foreground">{fmtDate(o.document_date)} · {fmtBytes(o.size)}</span>
              <span className="ml-auto flex gap-1">
                {canView(o) ? <button type="button" className={cn(btnGhost, '!h-7 !px-2 text-xs')} onClick={() => onView(o)}>View</button> : null}
                <button type="button" className={cn(btnGhost, '!h-7 !px-2 text-xs')} onClick={() => onDownload(o)}>Download</button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

function DocForm({ doc, replace, platforms, start, onClose, onDone }: { doc?: Doc; replace: boolean; platforms: Platform[]; start: string; onClose: () => void; onDone: () => void }) {
  const needsFile = !doc || replace
  const [file, setFile] = useState<File | null>(null)
  const [name, setName] = useState(doc?.name ?? '')
  const [desc, setDesc] = useState(doc?.description ?? '')
  const [platformId, setPlatformId] = useState(doc?.platform_id ?? start)
  const [date, setDate] = useState(doc && !replace ? doc.document_date.slice(0, 10) : todayKey())
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    if (busy) return
    if (!platformId) return setErr('Choose the platform this belongs to.')
    if (!name.trim()) return setErr('Give the document a name.')
    const r = checkRedaction({ name, desc })
    if (!r.ok) return setErr(r.message)
    if (needsFile) {
      if (!file) return setErr('Choose a file.')
      const bad = checkFile(file, ACCEPT_DOC)
      if (bad) return setErr(bad)
    }
    setBusy(true); setErr(null)
    try {
      const base = { name: name.trim(), description: desc.trim(), document_date: date || todayKey() }
      if (needsFile && file) {
        const up = await uploadFile(file, `platforms/${platformId}`)
        const ins = unwrap(await supabase.from('platform_documents').insert({ ...base, platform_id: platformId, path: up.path, mime: up.mime || null, size: up.size, replaces_id: doc?.id ?? null }).select('id').single()) as { id: string } | null
        if (doc && ins) unwrap(await supabase.from('platform_documents').update({ is_current: false }).eq('id', doc.id))
      } else if (doc) {
        unwrap(await supabase.from('platform_documents').update(base).eq('id', doc.id))
      }
      onDone()
    } catch (e) { setErr(describe(e)); setBusy(false) }
  }

  return (
    <Dialog
      open onClose={onClose} title={!doc ? 'Upload document' : replace ? 'Replace file' : 'Edit details'} notice={err}
      footer={<>
        <button type="button" className={btn} onClick={onClose}>Cancel</button>
        <button type="submit" form="pf-doc-form" className={btnPrimary} disabled={busy}>{busy ? (needsFile ? 'Uploading…' : 'Saving…') : replace ? 'Replace file' : doc ? 'Save' : 'Upload'}</button>
      </>}
    >
      <form id="pf-doc-form" onSubmit={submit} className="space-y-5">
        {needsFile ? (
          <div>
            <span className={label}>{replace ? 'New file' : 'File'}</span>
            <FileField file={file} accept={ACCEPT_DOC} hint={replace ? 'The current file is kept as an earlier copy.' : 'PDF, Word, MP4, JPEG or PNG. Up to 50 MB.'}
              onChange={(f) => { setFile(f); if (f && !doc) setName(stripExt(f.name)) }} />
          </div>
        ) : null}
        <div>
          <label className={label} htmlFor="pd-name">Name</label>
          <input id="pd-name" className={field} value={name} maxLength={200} onChange={(e) => setName(e.target.value)} />
          <p className="mt-1.5 text-xs text-muted-foreground">Do not put version numbers in the name. Replacing the file keeps the earlier copies.</p>
        </div>
        {!doc ? <div><label className={label} htmlFor="pd-pf">Belongs to</label><Select id="pd-pf" value={platformId} onChange={setPlatformId} placeholder="Choose a platform" options={platformOptions(platforms)} /></div> : null}
        <div><label className={label} htmlFor="pd-desc">Description (optional)</label><textarea id="pd-desc" className={cn(field, 'min-h-20 resize-y')} value={desc} maxLength={2000} onChange={(e) => setDesc(e.target.value)} /></div>
        <div className="sm:w-1/2"><label className={label} htmlFor="pd-date">Document date</label><DatePicker id="pd-date" value={date} onChange={(v) => setDate(v || todayKey())} /></div>
      </form>
    </Dialog>
  )
}
