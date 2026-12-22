import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ExternalLink, Pencil, Plus } from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import { btn, btnGhost, btnPrimary } from '../calendar/cal'
import { Loading } from '@/components/ui/loading'
import { Note } from '@/components/ui/note'
import { cn } from '@/lib/utils'
import { useActiveSession } from '@/lib/screenshare/active'
import { STATUS_LABEL } from '@/lib/screenshare/link-status'
import type { ShareResult, Snapshot } from '@/lib/screenshare/peer'
import { Empty } from '../work/FormDialog'
import { usePlatforms } from '../platforms/shared'
import { endSession, useMindMaps, useSession, type MindMap, type Session } from './data'
import { MindMapForm } from './MindMapForm'
import { StageAnnotations } from './StageAnnotations'

const SHARE_ERRORS: Record<Exclude<ShareResult, { ok: true }>['reason'], string | null> = {
  cancelled: null,
  unsupported: 'This browser cannot share a screen. Use Chrome or Edge on a computer.',
  blocked: 'The browser would not share that screen. Try again, or pick a different window.',
}

function StatusPill({ status }: { status: Snapshot['status'] }) {
  const bad = status === 'failed'
  const warn = status === 'reconnecting' || status === 'peer-away'
  return (
    <p role="status" aria-live="polite" className={cn('flex items-center gap-2 text-sm', bad ? 'text-destructive' : 'text-muted-foreground')}>
      <span aria-hidden="true" className={cn('size-2 rounded-full', status === 'connected' ? 'bg-foreground' : warn ? 'bg-primary' : bad ? 'bg-destructive' : 'bg-border')} />
      {STATUS_LABEL[status]}
    </p>
  )
}

function Room({ session, reload, meId }: { session: Session; reload: () => void; meId: string | null }) {
  const { snap, board, join, leave, share: startShare, stopSharing } = useActiveSession()
  const [tab, setTab] = useState<'screen' | 'maps'>('screen')
  const [shareError, setShareError] = useState<string | null>(null)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [ending, setEnding] = useState(false)
  const [endError, setEndError] = useState<string | null>(null)
  const [size, setSize] = useState<string | null>(null)
  const [full, setFull] = useState(false)
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null)
  const [stageEl, setStageEl] = useState<HTMLDivElement | null>(null)

  // Join (or re-attach to) this session. Leaving the page does not end the connection; Leave and End do.
  useEffect(() => { join({ id: session.id, title: session.title }) }, [join, session.id, session.title, meId])

  useEffect(() => {
    const before = document.title
    document.title = snap.sharing ? '● Sharing your screen · Forged' : `${session.title} · Forged`
    return () => { document.title = before }
  }, [snap.sharing, session.title])

  const source = snap.peer?.sharing && snap.remote ? snap.remote : null
  const showing = source !== null

  useEffect(() => {
    if (!videoEl) return
    videoEl.srcObject = source
    if (source) void videoEl.play().catch(() => undefined)
    else setSize(null)
  }, [videoEl, source])

  useEffect(() => {
    const onFs = () => setFull(document.fullscreenElement === stageEl)
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [stageEl])

  // Notice when the other person ends the session.
  useEffect(() => { const t = setInterval(reload, 10_000); return () => clearInterval(t) }, [reload])

  const share = useCallback(async (mode: 'tab' | 'other') => {
    setShareError(null)
    const r = await startShare(mode)
    if (r && !r.ok) setShareError(SHARE_ERRORS[r.reason])
  }, [startShare])

  async function end() {
    setEnding(true); setEndError(null)
    stopSharing()
    try { await endSession(session.id); leave(); reload() }
    catch (e) { setEnding(false); setConfirmEnd(false); setEndError((e as Error).message) }
  }

  const toggleFull = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void stageEl?.requestFullscreen?.() }

  const peerName = snap.peer?.name ?? 'The other person'
  const hasPeer = snap.peer !== null
  const dim = snap.status === 'reconnecting' || snap.status === 'peer-away'
  const onTab = snap.localSurface === 'browser'

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
      {snap.sharing ? (
        <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary bg-primary/10 px-4 py-2.5">
          <p className="flex items-center gap-2 text-sm font-medium">
            <span aria-hidden="true" className="size-2.5 animate-pulse rounded-full bg-primary motion-reduce:animate-none" />
            You are sharing your screen{hasPeer ? ` with ${peerName}` : ''}
          </p>
          <button type="button" className={cn(btnPrimary, '!h-8')} onClick={stopSharing}>Stop sharing</button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link to="/new/admin/screen-share" className="text-sm text-muted-foreground hover:text-foreground">← All sessions</Link>
          <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight">{session.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusPill status={snap.status} />
          {!snap.sharing && hasPeer && !snap.peer?.sharing ? (
            <>
              <button type="button" className={btnPrimary} onClick={() => void share('tab')}>Share this tab</button>
              <button type="button" className={btn} onClick={() => void share('other')}>Share a window or screen</button>
            </>
          ) : null}
          {confirmEnd ? (
            <span className="flex items-center gap-2 text-sm">
              End for everyone?
              <button type="button" className={btn} onClick={() => setConfirmEnd(false)} disabled={ending}>Keep going</button>
              <button type="button" className={cn(btn, '!border-destructive !text-destructive')} onClick={() => void end()} disabled={ending}>{ending ? 'Ending…' : 'End session'}</button>
            </span>
          ) : (
            <>
              <button type="button" className={btn} onClick={() => { leave(); window.history.back() }}>Leave</button>
              <button type="button" className={btn} onClick={() => setConfirmEnd(true)}>End session</button>
            </>
          )}
        </div>
      </div>

      {shareError || endError || snap.error ? <p role="alert" className="mt-3 text-sm text-destructive">{shareError ?? endError ?? snap.error}</p> : null}
      {snap.sharing && !onTab ? <p className="mt-3 text-sm text-muted-foreground">You are sharing a window or screen, so drawings only appear for {hasPeer ? peerName : 'the other person'}. Share this tab instead to see their pointer and drawings on your own pages.</p> : null}

      <div role="tablist" aria-label="Session" className="mt-5 flex gap-1 border-b border-border">
        {([['screen', 'Screen'], ['maps', 'Mind maps']] as const).map(([k, text]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={cn('-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors', tab === k ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            {text}
          </button>
        ))}
      </div>

      {/* The screen tab is hidden, not removed, so the picture keeps playing while you look at the mind maps. */}
      <div className={cn(tab !== 'screen' && 'hidden')}>
        <div ref={setStageEl} className={cn('relative mt-4 flex items-center justify-center overflow-hidden rounded-xl border border-border bg-muted', full ? 'h-dvh rounded-none' : 'h-[calc(100dvh-17rem)] min-h-[22rem]')}>
          <video ref={setVideoEl} autoPlay playsInline muted aria-label={`${peerName}'s shared screen`}
            onResize={(e) => setSize(`${e.currentTarget.videoWidth}×${e.currentTarget.videoHeight}`)}
            className={cn('size-full object-contain transition-opacity', showing ? (dim ? 'opacity-40' : 'opacity-100') : 'hidden')} />
          {showing && board ? <StageAnnotations board={board} video={videoEl} peerName={peerName} /> : null}
          {showing ? (
            <div className="absolute right-3 top-3 flex items-center gap-2">
              {size ? <span className="rounded-md border border-border bg-background/90 px-2 py-1 text-xs text-muted-foreground">{size}</span> : null}
              <button type="button" className={cn(btn, '!bg-background/90')} onClick={toggleFull}>{full ? 'Exit full screen' : 'Full screen'}</button>
            </div>
          ) : null}
          {showing && dim ? (
            <p role="status" className="absolute left-1/2 top-14 -translate-x-1/2 rounded-lg border border-border bg-background px-4 py-2 text-sm">
              {snap.status === 'peer-away' ? `${peerName} has left the page. Waiting for them to come back.` : 'Connection lost. Reconnecting automatically…'}
            </p>
          ) : null}
          {!showing ? (
            <div className="max-w-md px-6 py-10 text-center">
              {snap.status === 'joining' ? <Loading variant="rows" /> : snap.sharing ? (
                <>
                  <p className="font-medium">{onTab ? 'You are sharing this tab' : 'Your screen is being shared'}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {onTab
                      ? `${hasPeer ? peerName : 'They'} see${hasPeer ? 's' : ''} whichever Forged page you open. Go to the page you want to show. Use Annotate (bottom right) to draw on it; their pointer and drawings appear on your page.`
                      : `${hasPeer ? `${peerName} can` : 'Someone can'} see the window or screen you chose.`}
                  </p>
                </>
              ) : !hasPeer ? (
                <>
                  <p className="font-medium">{snap.status === 'peer-away' ? 'The other person has left the page' : 'Waiting for the other person'}</p>
                  <p className="mt-1 text-sm text-muted-foreground">Ask them to open New Forge › Admin › Screen share and join this session.</p>
                </>
              ) : snap.status === 'failed' ? (
                <>
                  <p className="font-medium text-destructive">Could not connect directly</p>
                  <p className="mt-1 text-sm text-muted-foreground">One of your networks is blocking direct connections (common on strict office or mobile networks). Still trying. Switching one of you to a different network usually fixes it.</p>
                </>
              ) : snap.peer?.sharing ? <p className="text-sm text-muted-foreground">Receiving {peerName}'s screen…</p>
                : snap.status === 'connected' ? (
                  <>
                    <p className="font-medium">Nobody is sharing yet</p>
                    <p className="mt-1 text-sm text-muted-foreground">Choose Share this tab (best for drawing), or share a window or screen.</p>
                  </>
                ) : <p className="text-sm text-muted-foreground">{snap.status === 'reconnecting' ? 'Reconnecting…' : 'Connecting…'}</p>}
            </div>
          ) : null}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Display only: no camera, no microphone, no sound, and nothing is recorded or stored. Pictures travel directly between your two browsers.</p>
      </div>

      {tab === 'maps' ? <SessionMaps session={session} /> : null}
    </div>
  )
}

/** Mind maps linked to this session: whiteboards Claude draws while you talk, so both of you can open them. */
function SessionMaps({ session }: { session: Session }) {
  const maps = useMindMaps()
  const platforms = usePlatforms()
  const [form, setForm] = useState<{ map?: MindMap } | null>(null)
  const list = (maps.data ?? []).filter((m) => m.session_id === session.id && m.is_current)
  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-[72ch] text-sm text-muted-foreground">While you talk, tell Claude in chat what is on screen. Claude draws the mind map or workflow on a whiteboard. Paste its link here so you both can open it.</p>
        <button type="button" className={btnPrimary} onClick={() => setForm({})}><Plus className="size-4" aria-hidden="true" /> Add a mind map</button>
      </div>
      <div className="mt-4">
        {maps.error ? <Note>{maps.error}</Note> : list.length === 0 ? <Empty>No mind maps for this session yet.</Empty> : (
          <ul className="divide-y divide-border border-y border-border">
            {list.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-medium">{m.title}</p>
                  {m.notes ? <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-muted-foreground">{m.notes}</p> : null}
                </div>
                <a href={m.url} target="_blank" rel="noopener noreferrer" className={cn(btn, '!h-8')}><ExternalLink className="size-3.5" aria-hidden="true" /> Open</a>
                <button type="button" className={cn(btnGhost, '!h-8 !px-2')} onClick={() => setForm({ map: m })}><Pencil className="size-3.5" aria-hidden="true" /> Edit</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {form ? <MindMapForm key={form.map?.id ?? 'new'} map={form.map} platforms={platforms.data ?? []} sessions={[session]} start={{ platform_id: session.platform_id, session_id: session.id }} onClose={() => setForm(null)} onDone={() => { setForm(null); maps.reload() }} /> : null}
    </div>
  )
}

export default function ScreenShareSession() {
  const { id = '' } = useParams()
  const session = useSession(id)
  const { leave, session: active } = useActiveSession()
  const [meId, setMeId] = useState<string | null>(null)
  useEffect(() => {
    let on = true
    supabase.auth.getSession().then(({ data }) => { if (on) setMeId(data.session?.user.id ?? null) })
    return () => { on = false }
  }, [])

  const ended = session.data?.status === 'completed'
  useEffect(() => { if (ended && active?.id === id) leave() }, [ended, active?.id, id, leave])

  if (session.loading && !session.data) return <div className="mx-auto w-full max-w-6xl px-5 pt-10 sm:px-8"><Loading variant="rows" /></div>
  if (session.error) return <p role="alert" className="px-8 pt-10 text-sm text-destructive">Could not load this session: {session.error}</p>
  if (!session.data) {
    return (
      <div className="mx-auto w-full max-w-6xl px-5 pt-10 sm:px-8">
        <p className="font-medium">Session not found</p>
        <Link to="/new/admin/screen-share" className="mt-4 inline-block text-sm underline">Back to Screen share</Link>
      </div>
    )
  }
  if (session.data.status === 'completed') {
    return (
      <div className="mx-auto w-full max-w-6xl px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
        <Link to="/new/admin/screen-share" className="text-sm text-muted-foreground hover:text-foreground">← All sessions</Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{session.data.title}</h1>
        <p className="mt-4 text-sm text-muted-foreground">This session has ended. Its mind maps are kept.</p>
        <SessionMaps session={session.data} />
      </div>
    )
  }
  return <Room session={session.data} reload={session.reload} meId={meId} />
}
