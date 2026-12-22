import { useState } from 'react'
import { supabase } from '../../../lib/supabase'
import { unwrap } from '../../../lib/data'
import { field, label } from '../calendar/cal'
import { Select } from '@/components/ui/select'
import { FormDialog, RefusalHint } from '../work/FormDialog'
import { platformOptions } from '../platforms/PlatformPage'
import type { Platform } from '../platforms/shared'
import { isLink, type MindMap, type Session } from './data'

/** Add or edit the link to a whiteboard. Only the link is kept here; the whiteboard itself stays where it was made. */
export function MindMapForm({ map, platforms, sessions, start, onClose, onDone }: {
  map?: MindMap; platforms: Platform[]; sessions: Session[]; start?: { platform_id?: string | null; session_id?: string | null }
  onClose: () => void; onDone: () => void
}) {
  const [title, setTitle] = useState(map?.title ?? '')
  const [url, setUrl] = useState(map?.url ?? '')
  const [notes, setNotes] = useState(map?.notes ?? '')
  const [platformId, setPlatformId] = useState(map ? (map.platform_id ?? '') : (start?.platform_id ?? ''))
  const [sessionId, setSessionId] = useState(map ? (map.session_id ?? '') : (start?.session_id ?? ''))

  async function save() {
    if (!title.trim()) throw new Error('Give the mind map a name.')
    if (!isLink(url)) throw new Error('Paste the whiteboard link. It must start with https://')
    const row = { title: title.trim(), url: url.trim(), notes: notes.trim(), platform_id: platformId || null, session_id: sessionId || null }
    if (map) unwrap(await supabase.from('mind_maps').update(row).eq('id', map.id))
    else unwrap(await supabase.from('mind_maps').insert(row))
    onDone()
  }

  return (
    <FormDialog title={map ? 'Edit mind map' : 'Add a mind map'} size="md" check={{ title, notes }} onSave={save} onClose={onClose}>
      <div>
        <label className={label} htmlFor="mm-title">Name</label>
        <input id="mm-title" className={field} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="For example: New sign-up method" />
      </div>
      <div>
        <label className={label} htmlFor="mm-url">Whiteboard link</label>
        <input id="mm-url" className={field} value={url} maxLength={500} inputMode="url" onChange={(e) => setUrl(e.target.value)} placeholder="https://claude.ai/…" />
        <p className="mt-1.5 text-xs text-muted-foreground">Only the link is kept here. Open the whiteboard to see or change it. It updates for everyone who has access.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="mm-pf">Platform (optional)</label>
          <Select id="mm-pf" value={platformId} onChange={setPlatformId} options={[{ value: '', label: 'None' }, ...platformOptions(platforms)]} />
        </div>
        <div>
          <label className={label} htmlFor="mm-ss">Session (optional)</label>
          <Select id="mm-ss" value={sessionId} onChange={setSessionId} options={[{ value: '', label: 'None' }, ...sessions.map((s) => ({ value: s.id, label: s.title }))]} />
        </div>
      </div>
      <div>
        <label className={label} htmlFor="mm-notes">What it shows (optional)</label>
        <textarea id="mm-notes" className={`${field} min-h-20 resize-y`} value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <RefusalHint />
    </FormDialog>
  )
}
