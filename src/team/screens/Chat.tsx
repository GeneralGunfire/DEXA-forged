import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  CalendarPlus, Check, CheckCheck, Copy, CornerUpLeft, Download, FileText, Link2, Mic, Paperclip, Pencil, Phone, PhoneIncoming,
  PhoneMissed, PhoneOutgoing, Plus, Send, Square, Trash2, Video, X, ThumbsUp, Heart, Laugh, CircleHelp,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import {
  convName, errText, get, loadConvs, loadMessages, me, otherId, preview, sendTyping, set, setActiveConv, lastSeenText, toast, useStore, type Msg,
} from '../store'
import { startCall } from '../calls'
import { tone } from '../sounds'
import { Avatar, Sheet, Top } from '../ui'
import { GroupInfo } from './GroupInfo'
import { ForgedPicker, ScheduleCall, FORGED_URL } from './Forged'

const FILES = 'forged-files'
const MAX = 25 * 1024 * 1024
const REACT = { like: ThumbsUp, love: Heart, done: CheckCheck, laugh: Laugh, ask: CircleHelp } as const
type ReactKey = keyof typeof REACT
const RIcon = ({ k, size = 16 }: { k: string; size?: number }) => { const I = REACT[k as ReactKey] ?? ThumbsUp; return <I size={size} /> }
const urls = new Map<string, string>()
export async function fileUrl(path: string) {
  const hit = urls.get(path); if (hit) return hit
  const { data, error } = await supabase.storage.from(FILES).createSignedUrl(path, 3600)
  if (error || !data) throw error ?? new Error('Could not open the file.')
  urls.set(path, data.signedUrl); setTimeout(() => urls.delete(path), 50 * 60_000)
  return data.signedUrl
}
const size = (n?: number | null) => !n ? '' : n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`
const dayLabel = (iso: string) => {
  const d = new Date(iso), n = new Date(), y = new Date(); y.setDate(n.getDate() - 1)
  return d.toDateString() === n.toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })
}
const hm = (iso: string) => new Date(iso).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })

export default function Chat() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const conv = useStore((s) => s.convs[id])
  const msgs = useStore((s) => s.messages[id])
  const members = useStore((s) => s.members)
  const typingAll = useStore((s) => s.typing)
  const typing = Object.entries(typingAll).filter(([u, c]) => c === id && u !== me()).map(([u]) => u)
  useStore((s) => s.online)
  const reactions = useStore((s) => s.reactions)
  const [text, setText] = useState('')
  const [reply, setReply] = useState<Msg | null>(null)
  const [editing, setEditing] = useState<Msg | null>(null)
  const [menu, setMenu] = useState<Msg | null>(null)
  const [more, setMore] = useState(false)
  const [info, setInfo] = useState(false)
  const [forged, setForged] = useState(false)
  const [schedule, setSchedule] = useState(false)
  const [older, setOlder] = useState(true)
  const [upload, setUpload] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const pick = useRef<HTMLInputElement>(null)
  const atBottom = useRef(true)

  useEffect(() => {
    setActiveConv(id)
    void loadMessages(id).then((n) => setOlder(n >= 60)).catch((e) => toast(errText(e)))
    return () => setActiveConv(null)
  }, [id])
  useEffect(() => { if (!conv && Object.keys(get().convs).length) void loadConvs() }, [conv])

  // mark as read whenever new messages arrive while open
  const lastId = msgs?.[msgs.length - 1]?.id
  useEffect(() => {
    if (!lastId || !conv) return
    const now = new Date().toISOString()
    void supabase.from('dx_participants').update({ last_read_at: now }).eq('conversation_id', id).eq('user_id', me()).then(() => undefined)
    set({ convs: { ...get().convs, [id]: { ...conv, unread: 0, people: conv.people.map((p) => (p.user_id === me() ? { ...p, last_read_at: now } : p)) } } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId, id])

  useLayoutEffect(() => { const b = box.current; if (b && atBottom.current) b.scrollTop = b.scrollHeight }, [msgs?.length, typing.length])
  const onScroll = async () => {
    const b = box.current; if (!b) return
    atBottom.current = b.scrollHeight - b.scrollTop - b.clientHeight < 80
    if (b.scrollTop < 60 && older && msgs?.length) {
      setOlder(false)
      const h = b.scrollHeight
      const n = await loadMessages(id, msgs[0].created_at).catch(() => 0)
      requestAnimationFrame(() => { b.scrollTop = b.scrollHeight - h })
      setOlder(n >= 60)
    }
  }

  const sendRow = useCallback(async (row: Partial<Msg>) => {
    atBottom.current = true
    const { error } = await supabase.from('dx_messages').insert({ conversation_id: id, reply_to: reply?.id ?? null, ...row })
    if (error) { toast(errText(error)); return false }
    setReply(null); tone('sent'); return true
  }, [id, reply])

  async function send() {
    const body = text.trim()
    if (!body) return
    if (editing) {
      const { error } = await supabase.from('dx_messages').update({ body, edited_at: new Date().toISOString() }).eq('id', editing.id)
      if (error) return toast(errText(error))
      setEditing(null); setText(''); return
    }
    setText('')
    if (!(await sendRow({ kind: 'text', body }))) setText(body)
    input.current?.focus()
  }

  async function sendFile(f: File | Blob, name: string, kind?: string, meta: Record<string, unknown> = {}) {
    if (f.size > MAX) return toast('Files can be up to 25 MB.')
    const type = f.type || 'application/octet-stream'
    const k = kind ?? (type.startsWith('image/') ? 'image' : type.startsWith('video/') ? 'video' : 'file')
    const path = `dexa-chat/${id}/${crypto.randomUUID()}-${name.replace(/[^\w.\- ]+/g, '_').slice(-80)}`
    setUpload(name)
    try {
      const { error } = await supabase.storage.from(FILES).upload(path, f, { contentType: type, upsert: false })
      if (error) throw error
      await sendRow({ kind: k, file_path: path, file_name: name, file_mime: type, file_size: f.size, body: k === 'voice' ? '' : text.trim(), meta })
      if (k !== 'voice') setText('')
    } catch (e) { toast(errText(e)) } finally { setUpload(null) }
  }

  if (!conv) return <><Top title="Chat" back="/chats" /><p className="note pad">Loading…</p></>
  const other = conv.kind === 'direct' ? members[otherId(conv)] : null
  const left = !!conv.people.find((p) => p.user_id === me())?.left_at
  const sub = typing.length ? `${typing.map((u) => members[u]?.name).join(', ')} typing…`
    : other ? lastSeenText(other) : `${conv.people.filter((p) => !p.left_at).length} people`
  const readBy = (m: Msg) => conv.people.filter((p) => p.user_id !== me() && !p.left_at && p.last_read_at >= m.created_at).length
  const others = conv.people.filter((p) => p.user_id !== me() && !p.left_at).length

  let lastDay = ''
  return (
    <div className="chat">
      <Top back="/chats" onTitle={() => (other ? nav(`/team/${other.id}`) : setInfo(true))}
        title={<span className="tt"><Avatar m={other} group={conv.kind === 'group' ? conv.title : undefined} size={36} /><span><b>{convName(conv)}</b><small className={typing.length ? 'typing' : ''}>{sub}</small></span></span>}
        right={left ? null : <>
          <button className="ib" aria-label="Voice call" onClick={() => void startCall(id, 'voice')}><Phone size={21} /></button>
          <button className="ib" aria-label="Video call" onClick={() => void startCall(id, 'video')}><Video size={22} /></button>
        </>} />

      <div className="msgs" ref={box} onScroll={onScroll}>
        {!msgs ? <p className="note pad">Loading…</p> : msgs.length === 0 ? <p className="note pad center">No messages yet. Say hello.</p> : null}
        {(msgs ?? []).map((m, i) => {
          const day = dayLabel(m.created_at)
          const showDay = day !== lastDay; lastDay = day
          const prev = msgs![i - 1]
          const mineMsg = m.sender_id === me()
          const first = !prev || prev.sender_id !== m.sender_id || prev.kind === 'system' || showDay
          const rx = reactions[m.id] ?? []
          const replied = m.reply_to ? msgs!.find((x) => x.id === m.reply_to) : null
          if (m.kind === 'system') return <div key={m.id}>{showDay ? <p className="day">{day}</p> : null}<p className="sys">{preview(m)}</p></div>
          return (
            <div key={m.id}>
              {showDay ? <p className="day">{day}</p> : null}
              <div className={'b-row' + (mineMsg ? ' mine' : '') + (first ? ' first' : '')}>
                {!mineMsg && conv.kind === 'group' ? (first ? <Avatar m={members[m.sender_id]} size={28} /> : <span style={{ width: 28 }} />) : null}
                <div className="bubble" onContextMenu={(e) => { e.preventDefault(); if (!m.deleted_at) setMenu(m) }} onClick={() => { if (!m.deleted_at && m.kind !== 'call') setMenu(m) }}>
                  {!mineMsg && conv.kind === 'group' && first ? <b className="who">{members[m.sender_id]?.name ?? 'Someone'}</b> : null}
                  {replied ? <span className="quote"><b>{replied.sender_id === me() ? 'You' : members[replied.sender_id]?.name}</b>{preview(replied)}</span> : null}
                  {m.deleted_at ? <i className="gone">This message was deleted</i> : <Body m={m} onCall={(media) => void startCall(id, media)} />}
                  <span className="meta">{m.edited_at && !m.deleted_at ? 'edited · ' : ''}{hm(m.created_at)}
                    {mineMsg && !m.deleted_at ? (readBy(m) >= others && others > 0 ? <CheckCheck size={15} className="read" /> : <Check size={15} />) : null}
                  </span>
                </div>
              </div>
              {rx.length ? (
                <div className={'rx' + (mineMsg ? ' mine' : '')}>
                  {Object.entries(rx.reduce<Record<string, string[]>>((a, r) => { (a[r.emoji] ??= []).push(r.user_id); return a }, {})).map(([e, who]) => (
                    <button key={e} className={who.includes(me()) ? 'on' : ''} aria-label={e} onClick={() => void react(m, e)}><RIcon k={e} size={14} />{who.length > 1 ? <span>{who.length}</span> : null}</button>
                  ))}
                </div>
              ) : null}
            </div>
          )
        })}
        {typing.length ? <div className="b-row"><div className="bubble dots"><i /><i /><i /></div></div> : null}
      </div>

      {left ? <p className="note pad center">You are no longer in this group.</p> : (
        <div className="composer">
          {reply || editing ? (
            <div className="replying">
              <span>{editing ? <><Pencil size={14} /> Editing message</> : <><CornerUpLeft size={14} /> Replying to {reply!.sender_id === me() ? 'yourself' : members[reply!.sender_id]?.name}: {preview(reply!)}</>}</span>
              <button className="ib" aria-label="Cancel" onClick={() => { setReply(null); if (editing) { setEditing(null); setText('') } }}><X size={18} /></button>
            </div>
          ) : null}
          {upload ? <p className="uploading">Sending {upload}…</p> : null}
          <div className="bar">
            <button className="ib" aria-label="More" onClick={() => setMore(true)}><Plus size={24} /></button>
            <textarea ref={input} rows={1} placeholder="Message" value={text} maxLength={8000}
              onChange={(e) => { setText(e.target.value); sendTyping(id); e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 140) + 'px' }}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); void send() } }} />
            {text.trim() || editing ? <button className="send" aria-label="Send" onClick={() => void send()}><Send size={20} /></button>
              : <Recorder onDone={(b, secs) => void sendFile(b, `Voice note ${new Date().toLocaleTimeString('en-ZA')}.${b.type.includes('mp4') ? 'm4a' : 'webm'}`, 'voice', { seconds: secs })} />}
          </div>
          <input ref={pick} type="file" hidden multiple onChange={(e) => { for (const f of Array.from(e.target.files ?? [])) void sendFile(f, f.name); e.target.value = '' }} />
        </div>
      )}

      <Sheet open={more} onClose={() => setMore(false)}>
        <div className="grid">
          <button onClick={() => { setMore(false); pick.current!.accept = 'image/*,video/*'; pick.current!.click() }}><span><Paperclip /></span>Photo or video</button>
          <button onClick={() => { setMore(false); pick.current!.accept = ''; pick.current!.click() }}><span><FileText /></span>File</button>
          <button onClick={() => { setMore(false); setForged(true) }}><span><Link2 /></span>From Forged</button>
          <button onClick={() => { setMore(false); setSchedule(true) }}><span><CalendarPlus /></span>Schedule a call</button>
        </div>
      </Sheet>

      <Sheet open={!!menu} onClose={() => setMenu(null)}>
        {menu ? <>
          <div className="emoji">{(Object.keys(REACT) as ReactKey[]).map((k) => <button key={k} aria-label={k} onClick={() => { void react(menu, k); setMenu(null) }}><RIcon k={k} size={24} /></button>)}</div>
          <button className="row slim" onClick={() => { setReply(menu); setMenu(null); input.current?.focus() }}><CornerUpLeft size={20} /><span className="row-m"><b>Reply</b></span></button>
          {menu.body ? <button className="row slim" onClick={() => { void navigator.clipboard?.writeText(menu.body); toast('Copied'); setMenu(null) }}><Copy size={20} /><span className="row-m"><b>Copy text</b></span></button> : null}
          {menu.sender_id === me() && menu.kind === 'text' ? <button className="row slim" onClick={() => { setEditing(menu); setText(menu.body); setMenu(null); input.current?.focus() }}><Pencil size={20} /><span className="row-m"><b>Edit</b></span></button> : null}
          {menu.sender_id === me() ? <button className="row slim danger" onClick={async () => {
            const m = menu; setMenu(null)
            const { error } = await supabase.from('dx_messages').update({ deleted_at: new Date().toISOString(), body: '', file_path: null }).eq('id', m.id)
            if (error) toast(errText(error))
          }}><Trash2 size={20} /><span className="row-m"><b>Delete for everyone</b></span></button> : null}
          <p className="note">Sent {new Date(menu.created_at).toLocaleString('en-ZA')}{menu.sender_id === me() && others ? ` · read by ${readBy(menu)} of ${others}` : ''}</p>
        </> : null}
      </Sheet>

      <GroupInfo open={info} onClose={() => setInfo(false)} conv={conv} />
      <ForgedPicker open={forged} onClose={() => setForged(false)} onPick={(meta) => { setForged(false); void sendRow({ kind: 'link', body: '', meta }) }} />
      <ScheduleCall open={schedule} onClose={() => setSchedule(false)} chatName={convName(conv)} onDone={(meta) => { setSchedule(false); void sendRow({ kind: 'event', body: '', meta }) }} />
    </div>
  )
}

async function react(m: Msg, emoji: string) {
  const had = (get().reactions[m.id] ?? []).some((r) => r.user_id === me() && r.emoji === emoji)
  const cur = get().reactions[m.id] ?? []
  set({ reactions: { ...get().reactions, [m.id]: had ? cur.filter((r) => !(r.user_id === me() && r.emoji === emoji)) : [...cur, { user_id: me(), emoji }] } })
  const r = had ? await supabase.from('dx_reactions').delete().eq('message_id', m.id).eq('user_id', me()).eq('emoji', emoji)
    : await supabase.from('dx_reactions').insert({ message_id: m.id, emoji })
  if (r.error) toast(errText(r.error))
}

function Body({ m, onCall }: { m: Msg; onCall: (media: 'voice' | 'video') => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const calls = useStore((s) => s.calls)
  useEffect(() => { if (m.file_path) fileUrl(m.file_path).then(setUrl).catch(() => setUrl(null)) }, [m.file_path])
  const caption = m.body ? <p className="txt">{linkify(m.body)}</p> : null
  if (m.kind === 'image') return <>{url ? <img className="media" src={url} alt={m.file_name ?? 'Photo'} onClick={(e) => { e.stopPropagation(); openFile(url) }} /> : <span className="media ph" />}{caption}</>
  if (m.kind === 'video') return <>{url ? <video className="media" src={url} controls playsInline preload="metadata" onClick={(e) => e.stopPropagation()} /> : <span className="media ph" />}{caption}</>
  if (m.kind === 'voice') return <Voice url={url} secs={Number(m.meta.seconds ?? 0)} />
  if (m.kind === 'file') return (
    <><button className="file" onClick={(e) => { e.stopPropagation(); if (url) openFile(url, m.file_name ?? 'file') }}>
      <FileText size={26} /><span><b>{m.file_name}</b><small>{size(m.file_size)}</small></span><Download size={18} />
    </button>{caption}</>
  )
  if (m.kind === 'call') {
    const c = calls.find((x) => x.id === m.meta.call_id)
    const media = (m.meta.media as 'voice' | 'video') ?? 'voice'
    const mine = m.sender_id === me()
    const missed = c && (c.status === 'missed' || c.status === 'declined')
    const dur = c?.answered_at && c.ended_at ? Math.round((Date.parse(c.ended_at) - Date.parse(c.answered_at)) / 1000) : 0
    const Icon = missed ? PhoneMissed : mine ? PhoneOutgoing : PhoneIncoming
    return (
      <button className="callmsg" onClick={(e) => { e.stopPropagation(); onCall(media) }}>
        <span className={missed ? 'miss' : ''}><Icon size={20} /></span>
        <span><b>{media === 'video' ? 'Video call' : 'Voice call'}</b><small>{!c ? '' : c.status === 'ringing' || c.status === 'active' ? 'In progress · tap to join' : c.status === 'declined' ? 'Declined' : missed ? (mine ? 'No answer' : 'Missed') : dur ? `${Math.floor(dur / 60)}:${String(dur % 60).padStart(2, '0')}` : 'Ended'}</small></span>
      </button>
    )
  }
  if (m.kind === 'link') return (
    <a className="link" href={FORGED_URL + (m.meta.path as string)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
      <Link2 size={20} /><span><small>{m.meta.type as string} · Forged</small><b>{m.meta.title as string}</b>{m.meta.sub ? <small>{m.meta.sub as string}</small> : null}</span>
    </a>
  )
  if (m.kind === 'event') {
    const at = new Date(m.meta.starts_at as string)
    const soon = Math.abs(at.getTime() - Date.now()) < 30 * 60_000
    return (
      <div className="event" onClick={(e) => e.stopPropagation()}>
        <CalendarPlus size={20} />
        <span><small>Scheduled call · in Forged calendar</small><b>{m.meta.title as string}</b><small>{at.toLocaleString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></span>
        <button className={'btn' + (soon ? ' primary' : '')} onClick={() => onCall((m.meta.media as 'voice' | 'video') ?? 'video')}>{soon ? 'Join now' : 'Start'}</button>
      </div>
    )
  }
  return <p className="txt">{linkify(m.body)}</p>
}
const linkify = (t: string) => t.split(/(https?:\/\/[^\s]+)/g).map((p, i) => i % 2 ? <a key={i} href={p} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{p}</a> : p)
function openFile(url: string, name?: string) {
  const a = document.createElement('a')
  a.href = name ? url + (url.includes('?') ? '&' : '?') + 'download=' + encodeURIComponent(name) : url
  a.target = '_blank'; a.rel = 'noreferrer'; document.body.append(a); a.click(); a.remove()
}

function Voice({ url, secs }: { url: string | null; secs: number }) {
  const a = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [t, setT] = useState(0)
  const total = secs || 0
  return (
    <div className="voice" onClick={(e) => e.stopPropagation()}>
      <button className="play" disabled={!url} aria-label={playing ? 'Pause' : 'Play'} onClick={() => { const el = a.current!; if (playing) el.pause(); else void el.play() }}>
        {playing ? <Square size={14} fill="currentColor" /> : <span className="tri" />}
      </button>
      <span className="wave"><i style={{ width: total ? `${Math.min(100, (t / total) * 100)}%` : '0%' }} /></span>
      <small>{Math.floor((playing ? t : total) / 60)}:{String(Math.floor((playing ? t : total) % 60)).padStart(2, '0')}</small>
      {url ? <audio ref={a} src={url} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setT(0) }} onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} /> : null}
    </div>
  )
}

/** Tap to start recording, tap again to send, or X to throw it away. */
function Recorder({ onDone }: { onDone: (b: Blob, secs: number) => void }) {
  const [rec, setRec] = useState<MediaRecorder | null>(null)
  const [secs, setSecs] = useState(0)
  const keep = useRef(true)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported?.(t)) ?? ''
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined)
      const parts: Blob[] = []
      const t0 = Date.now()
      r.ondataavailable = (e) => parts.push(e.data)
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        if (timer.current) clearInterval(timer.current)
        const s = Math.round((Date.now() - t0) / 1000)
        if (keep.current && s >= 1) onDone(new Blob(parts, { type: r.mimeType || 'audio/webm' }), s)
        setRec(null); setSecs(0)
      }
      keep.current = true
      r.start()
      setRec(r)
      timer.current = setInterval(() => setSecs(Math.round((Date.now() - t0) / 1000)), 500)
    } catch { toast('Allow the microphone to record voice notes.') }
  }
  if (!rec) return <button className="send" aria-label="Record a voice note" onClick={() => void start()}><Mic size={20} /></button>
  return (
    <div className="recording">
      <button className="ib" aria-label="Discard" onClick={() => { keep.current = false; rec.stop() }}><Trash2 size={20} /></button>
      <span><i className="live" /> {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</span>
      <button className="send" aria-label="Send voice note" onClick={() => rec.stop()}><Send size={20} /></button>
    </div>
  )
}
