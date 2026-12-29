import { useEffect, useState } from 'react'
import { CalendarDays, Database, FileText, Phone, Search, Video } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { errText, toast } from '../store'
import { Sheet } from '../ui'

export const FORGED_URL = 'https://dexa-forged.vercel.app'
type Item = { type: string; id: string; title: string; sub: string; path: string }

/** Share a Forged database record, calendar item or document into a chat. */
export function ForgedPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (meta: Item) => void }) {
  const [items, setItems] = useState<Item[] | null>(null)
  const [q, setQ] = useState('')
  useEffect(() => {
    if (!open || items) return
    ;(async () => {
      const [d, c, docs] = await Promise.all([
        supabase.from('databases').select('id, name, status').order('name'),
        supabase.from('calendar_events').select('id, title, starts_at, kind, status').neq('status', 'cancelled').order('starts_at', { ascending: false }).limit(40),
        supabase.from('documents').select('id, name, created_at').order('created_at', { ascending: false }).limit(40),
      ])
      const out: Item[] = []
      for (const r of (d.data ?? []) as { id: string; name: string; status: string | null }[]) out.push({ type: 'Database', id: r.id, title: r.name, sub: r.status ?? '', path: `/new/documentation/databases/${r.id}` })
      for (const r of (c.data ?? []) as { id: string; title: string; starts_at: string; kind: string }[]) out.push({ type: r.kind === 'prompt' ? 'Prompt' : 'Calendar', id: r.id, title: r.title, sub: new Date(r.starts_at).toLocaleString('en-ZA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), path: '/new/admin/calendar' })
      for (const r of (docs.data ?? []) as { id: string; name: string }[]) out.push({ type: 'Document', id: r.id, title: r.name, sub: '', path: '/new/documentation/documents' })
      setItems(out)
    })().catch((e) => toast(errText(e)))
  }, [open, items])
  const shown = (items ?? []).filter((i) => !q || (i.title + i.type).toLowerCase().includes(q.toLowerCase()))
  const icon = (t: string) => t === 'Database' ? <Database size={20} /> : t === 'Document' ? <FileText size={20} /> : <CalendarDays size={20} />
  return (
    <Sheet open={open} onClose={onClose} title="Share from Forged">
      <div className="search"><Search size={18} /><input placeholder="Search Forged" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {!items ? <p className="note">Loading…</p> : shown.length === 0 ? <p className="note">Nothing found.</p> : shown.map((i) => (
        <button key={i.type + i.id} className="row slim" onClick={() => onPick(i)}>{icon(i.type)}<span className="row-m"><b>{i.title}</b><small>{i.type}{i.sub ? ` · ${i.sub}` : ''}</small></span></button>
      ))}
    </Sheet>
  )
}

/** Puts a call on the Forged calendar (category "call") and posts it in the chat with a Join button. */
export function ScheduleCall({ open, onClose, chatName, onDone }: { open: boolean; onClose: () => void; chatName: string; onDone: (meta: Record<string, unknown>) => void }) {
  const soon = () => { const d = new Date(Date.now() + 3600_000); d.setMinutes(0, 0, 0); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) }
  const [title, setTitle] = useState('')
  const [at, setAt] = useState(soon)
  const [mins, setMins] = useState(30)
  const [media, setMedia] = useState<'voice' | 'video'>('video')
  const [busy, setBusy] = useState(false)
  async function save() {
    if (busy) return
    const starts = new Date(at)
    if (isNaN(starts.getTime())) return toast('Choose a date and time.')
    setBusy(true)
    try {
      const name = title.trim() || `Call: ${chatName}`
      const { data, error } = await supabase.from('calendar_events').insert({
        kind: 'event', category: 'call', title: name.slice(0, 200), starts_at: starts.toISOString(),
        ends_at: new Date(starts.getTime() + mins * 60_000).toISOString(), notes: `${media === 'video' ? 'Video' : 'Voice'} call in DEXA Team (${chatName}).`,
      }).select('id').single()
      if (error) throw error
      onDone({ event_id: (data as { id: string }).id, title: name, starts_at: starts.toISOString(), minutes: mins, media })
      setTitle(''); setAt(soon())
    } catch (e) { toast(errText(e)) } finally { setBusy(false) }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Schedule a call">
      <label className="lbl">What is it about?</label>
      <input className="field" placeholder={`Call: ${chatName}`} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
      <label className="lbl">When</label>
      <input className="field" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
      <label className="lbl">How long</label>
      <div className="seg">{[15, 30, 60, 90].map((m) => <button key={m} aria-pressed={mins === m} onClick={() => setMins(m)}>{m < 60 ? `${m} min` : `${m / 60} h`}</button>)}</div>
      <div className="seg">
        <button aria-pressed={media === 'video'} onClick={() => setMedia('video')}><Video size={16} /> Video</button>
        <button aria-pressed={media === 'voice'} onClick={() => setMedia('voice')}><Phone size={16} /> Voice</button>
      </div>
      <button className="btn primary big" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Schedule and share'}</button>
      <p className="note">It goes on the Forged calendar as a call, and into this chat with a Join button.</p>
    </Sheet>
  )
}
