import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Mic, MicOff, PhoneOff, RefreshCcw, UserPlus, Video, VideoOff, Check, Volume2, Ear } from 'lucide-react'
import { convName, me, useStore, type Member } from '../store'
import { addPeople, flipCamera, hangUp, minimise, toggleCamera, toggleMute, useCall, type Peer } from '../calls'
import { Avatar, Sheet } from '../ui'

function Clock({ from }: { from: number | null }) {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t) }, [])
  if (!from) return null
  const s = Math.floor((Date.now() - from) / 1000)
  return <>{Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:` : ''}{String(Math.floor((s % 3600) / 60)).padStart(Math.floor(s / 3600) ? 2 : 1, '0')}:{String(s % 60).padStart(2, '0')}</>
}

function Tile({ peer, member }: { peer: Peer; member?: Member }) {
  const v = useRef<HTMLVideoElement>(null)
  const a = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    if (v.current && v.current.srcObject !== peer.stream) v.current.srcObject = peer.stream
    if (a.current && a.current.srcObject !== peer.stream) { a.current.srcObject = peer.stream; void a.current.play().catch(() => undefined) }
  })
  const showVideo = peer.video && peer.stream.getVideoTracks().length > 0
  return (
    <div className={'tile' + (peer.speaking ? ' talk' : '')}>
      <video ref={v} autoPlay playsInline muted style={{ display: showVideo ? 'block' : 'none' }} />
      <audio ref={a} autoPlay />
      {!showVideo ? <Avatar m={member} size={96} ring={peer.speaking} /> : null}
      <span className="tag">{member?.name ?? 'Someone'}{peer.muted ? <MicOff size={14} /> : null}{peer.state !== 'connected' ? ' · connecting' : ''}</span>
    </div>
  )
}

export default function CallScreen() {
  const c = useCall()
  const members = useStore((s) => s.members)
  const conv = useStore((s) => (c.call ? s.convs[c.call.conversation_id] : undefined))
  const self = useRef<HTMLVideoElement>(null)
  const [add, setAdd] = useState(false)
  const [speaker, setSpeaker] = useState(true)
  const [picked, setPicked] = useState<string[]>([])
  useEffect(() => { if (self.current && c.local && self.current.srcObject !== c.local) self.current.srcObject = c.local })
  if (!c.call) return null
  const peers = Object.values(c.peers)
  const name = conv ? convName(conv) : 'Call'
  const others = conv?.people.filter((p) => p.user_id !== me() && !p.left_at).map((p) => members[p.user_id]) ?? []
  const status = c.phase === 'ended' ? c.endedNote : c.phase === 'outgoing' ? (peers.length ? 'Connecting…' : 'Ringing…') : c.phase === 'connecting' ? 'Connecting…' : null
  const outside = Object.values(members).filter((m) => m.active && m.id !== me() && !conv?.people.some((p) => p.user_id === m.id && !p.left_at))

  return (
    <div className={'call' + (c.call.media === 'video' || c.cameraOn ? ' vid' : '')}>
      <header>
        <button className="ib" aria-label="Minimise" onClick={() => minimise(true)}><ChevronDown size={26} /></button>
        <div><b>{name}</b><small>{status ?? <Clock from={c.startedAt} />}</small></div>
        {conv?.kind === 'group' ? <button className="ib" aria-label="Add people" onClick={() => setAdd(true)}><UserPlus size={22} /></button> : <span className="ib" />}
      </header>

      <div className={'tiles n' + Math.min(peers.length, 4)}>
        {peers.length ? peers.map((p) => <Tile key={p.id} peer={p} member={members[p.id]} />) : (
          <div className="waiting">
            {conv?.kind === 'direct' ? <Avatar m={others[0]} size={128} /> : <div className="stack">{others.slice(0, 3).map((m) => <Avatar key={m?.id} m={m} size={84} />)}</div>}
            <p>{status}</p>
          </div>
        )}
      </div>

      {c.cameraOn ? <video ref={self} className={'self' + (c.facing === 'user' ? ' mirror' : '')} autoPlay playsInline muted /> : null}

      <div className="ctrls">
        <button className={c.muted ? 'on' : ''} aria-label={c.muted ? 'Unmute' : 'Mute'} onClick={toggleMute}>{c.muted ? <MicOff /> : <Mic />}<small>{c.muted ? 'Unmute' : 'Mute'}</small></button>
        <button className={c.cameraOn ? '' : 'on'} aria-label={c.cameraOn ? 'Camera off' : 'Camera on'} onClick={() => void toggleCamera()}>{c.cameraOn ? <Video /> : <VideoOff />}<small>Camera</small></button>
        {c.cameraOn ? <button aria-label="Switch camera" onClick={() => void flipCamera()}><RefreshCcw /><small>Flip</small></button> : null}
        {window.DexaNative?.setSpeaker ? <button className={speaker ? '' : 'on'} aria-label={speaker ? 'Use earpiece' : 'Use loudspeaker'} onClick={() => { window.DexaNative!.setSpeaker!(!speaker); setSpeaker(!speaker) }}>{speaker ? <Volume2 /> : <Ear />}<small>{speaker ? 'Speaker' : 'Earpiece'}</small></button> : null}
        <button className="end" aria-label="End call" onClick={() => void hangUp()}><PhoneOff /><small>End</small></button>
      </div>

      <Sheet open={add} onClose={() => setAdd(false)} title="Add to call">
        {outside.length === 0 ? <p className="note">Everyone is already in this group.</p> : outside.map((m) => {
          const on = picked.includes(m.id)
          return <button key={m.id} className="row slim" onClick={() => setPicked((p) => (on ? p.filter((x) => x !== m.id) : [...p, m.id]))}><Avatar m={m} /><span className="row-m"><b>{m.name}</b></span><span className={'tick' + (on ? ' on' : '')}>{on ? <Check size={16} /> : null}</span></button>
        })}
        {picked.length ? <button className="btn primary big" onClick={() => { void addPeople(picked); setPicked([]); setAdd(false) }}>Add {picked.length} to the group</button> : null}
        <p className="note">People added join the group; they can join this call from the chat while it is on.</p>
      </Sheet>
    </div>
  )
}

/** A green strip over the app while a call is minimised. */
export function CallBar() {
  const c = useCall()
  const conv = useStore((s) => (c.call ? s.convs[c.call.conversation_id] : undefined))
  // keep remote audio playing while minimised
  return (
    <button className="callbar" onClick={() => minimise(false)}>
      <span><i className="live" /> {conv ? convName(conv) : 'Call'} · {c.phase === 'live' ? <Clock from={c.startedAt} /> : 'Ringing…'}</span>
      <span>Return to call</span>
      <span style={{ display: 'none' }}>{Object.values(c.peers).map((p) => <HiddenAudio key={p.id} stream={p.stream} />)}</span>
    </button>
  )
}
function HiddenAudio({ stream }: { stream: MediaStream }) {
  const a = useRef<HTMLAudioElement>(null)
  useEffect(() => { if (a.current) { a.current.srcObject = stream; void a.current.play().catch(() => undefined) } }, [stream])
  return <audio ref={a} autoPlay />
}
