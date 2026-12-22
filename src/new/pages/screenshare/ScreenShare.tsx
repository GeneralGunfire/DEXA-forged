import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Monitor, RefreshCw } from 'lucide-react'
import { btn, btnPrimary, dateTimeLabel, field, label } from '../calendar/cal'
import { Select } from '@/components/ui/select'
import { Loading } from '@/components/ui/loading'
import { cn } from '@/lib/utils'
import { useTeam } from '../../../lib/data'
import { Empty, FormDialog, useCanEdit } from '../work/FormDialog'
import { platformOptions } from '../platforms/PlatformPage'
import { usePlatforms } from '../platforms/shared'
import { createSession, useSessions } from './data'

export default function ScreenShare() {
  const sessions = useSessions()
  const platforms = usePlatforms()
  const { name } = useTeam()
  const canEdit = useCanEdit()
  const navigate = useNavigate()
  const [starting, setStarting] = useState(false)
  const [title, setTitle] = useState('')
  const [platformId, setPlatformId] = useState('')
  const list = sessions.data ?? []
  const live = list.filter((s) => s.status === 'live')
  const past = list.filter((s) => s.status === 'completed')
  const pname = (id: string | null) => (platforms.data ?? []).find((p) => p.id === id)?.name

  async function start() {
    if (!title.trim()) throw new Error('Give the session a name, for example the topic you will talk about.')
    const id = await createSession(title.trim(), platformId || null)
    navigate(`/new/admin/screen-share/${id}`)
  }

  const row = (s: (typeof list)[number]) => (
    <li key={s.id} className="flex flex-wrap items-center gap-3 py-3.5">
      <div className="min-w-0 flex-1">
        <Link to={`/new/admin/screen-share/${s.id}`} className="break-words text-sm font-medium hover:underline">{s.title}</Link>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {[`Started by ${name(s.owner_id) || 'a team member'}`, dateTimeLabel(s.started_at), pname(s.platform_id)].filter(Boolean).join(' · ')}
        </p>
      </div>
      <Link to={`/new/admin/screen-share/${s.id}`} className={cn(s.status === 'live' ? btnPrimary : btn, '!h-8')}>{s.status === 'live' ? 'Join' : 'Open'}</Link>
    </li>
  )

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Admin</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Screen share</h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">Show each other your screens on a call, one at a time, and point or draw on them. Start a session, the other person joins it from this page.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={btn} onClick={sessions.reload} disabled={sessions.loading}><RefreshCw className={cn('size-4', sessions.loading && 'animate-spin')} aria-hidden="true" /> Refresh</button>
          {canEdit ? <button type="button" className={btnPrimary} onClick={() => { setTitle(''); setPlatformId(''); setStarting(true) }}><Monitor className="size-4" aria-hidden="true" /> Start a session</button> : null}
        </div>
      </header>

      <div className="mt-8 space-y-10">
        {sessions.error ? <p className="text-sm text-destructive" role="alert">Could not load sessions: {sessions.error}</p>
          : sessions.loading && !sessions.data ? <Loading variant="rows" /> : (
            <>
              <section aria-label="Live sessions" className="border-t border-border pt-5">
                <h2 className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Live now <span className="ml-2 tabular-nums normal-case tracking-normal">{live.length}</span></h2>
                <div className="mt-4">{live.length === 0 ? <Empty>No live session. Start one, then ask the other person to join.</Empty> : <ul className="divide-y divide-border border-y border-border">{live.map(row)}</ul>}</div>
              </section>
              <section aria-label="Earlier sessions" className="border-t border-border pt-5">
                <h2 className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Earlier <span className="ml-2 tabular-nums normal-case tracking-normal">{past.length}</span></h2>
                <div className="mt-4">{past.length === 0 ? <Empty>Ended sessions appear here, with their mind maps.</Empty> : <ul className="divide-y divide-border border-y border-border">{past.map(row)}</ul>}</div>
              </section>
              <p className="max-w-[72ch] text-xs leading-5 text-muted-foreground">Sharing shows the display only. There is no camera, no microphone and no sound, nothing is recorded, and a visible banner with a Stop button shows the whole time you are sharing. Do not show patient data.</p>
            </>
          )}
      </div>

      {starting ? (
        <FormDialog title="Start a session" size="md" saveLabel="Start" check={{ title }} onSave={start} onClose={() => setStarting(false)}>
          <div>
            <label className={label} htmlFor="ss-title">What are you talking about?</label>
            <input id="ss-title" className={field} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="For example: New sign-up method" />
          </div>
          <div>
            <label className={label} htmlFor="ss-pf">Platform (optional)</label>
            <Select id="ss-pf" value={platformId} onChange={setPlatformId} options={[{ value: '', label: 'None' }, ...platformOptions(platforms.data ?? [])]} />
          </div>
        </FormDialog>
      ) : null}
    </div>
  )
}
