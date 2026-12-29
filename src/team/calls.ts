import { useSyncExternalStore } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { get as getStore, me, notify, set as setStore, setOnCallRow, toast, errText, type Call } from './store'
import { ring, stopRing, tone } from './sounds'

/**
 * Voice and video calls: WebRTC between every pair of people in the call (fine for a small team),
 * with Supabase Realtime carrying the setup messages on the private channel "dexa:call:<id>".
 */
const ICE: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]

export type Peer = { id: string; stream: MediaStream; state: string; muted: boolean; video: boolean; speaking: boolean }
type CallState = {
  call: Call | null; phase: 'idle' | 'outgoing' | 'connecting' | 'live' | 'ended'
  local: MediaStream | null; peers: Record<string, Peer>
  muted: boolean; cameraOn: boolean; facing: 'user' | 'environment'; startedAt: number | null; minimised: boolean; endedNote: string
}
let st: CallState = { call: null, phase: 'idle', local: null, peers: {}, muted: false, cameraOn: false, facing: 'user', startedAt: null, minimised: false, endedNote: '' }
const subs = new Set<() => void>()
const put = (p: Partial<CallState>) => { st = { ...st, ...p }; subs.forEach((f) => f()) }
export const useCall = () => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb) } }, () => st)
export const callState = () => st
export const minimise = (v: boolean) => put({ minimised: v })

let ch: RealtimeChannel | null = null
const pcs = new Map<string, RTCPeerConnection>()
const pending = new Map<string, RTCIceCandidateInit[]>()
let ringTimer: ReturnType<typeof setTimeout> | null = null
let levelTimer: ReturnType<typeof setInterval> | null = null
let audioCtx: AudioContext | null = null

async function getMedia(video: boolean, facing: 'user' | 'environment' = 'user') {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot use the microphone or camera.')
  try {
    const s = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: video ? { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } } : false,
    })
    try { localStorage.setItem('dexa_media_ok', '1') } catch { /* private mode */ }
    return s
  } catch (e) {
    const n = (e as DOMException).name
    if (n === 'NotAllowedError') { window.dispatchEvent(new Event('dexa-setup')); throw new Error(video ? 'The camera or microphone is blocked. See the steps to allow it.' : 'The microphone is blocked. See the steps to allow it.') }
    if (n === 'NotFoundError') throw new Error(video ? 'No camera or microphone was found.' : 'No microphone was found.')
    throw e
  }
}

/* ---------- starting, answering, ending ---------- */
export async function startCall(conversationId: string, media: 'voice' | 'video') {
  if (st.call) { toast('You are already in a call.'); return }
  let local: MediaStream
  try { local = await getMedia(media === 'video') } catch (e) { toast(errText(e)); return }
  const { data, error } = await supabase.from('dx_calls').insert({ conversation_id: conversationId, media }).select().single()
  if (error) { local.getTracks().forEach((t) => t.stop()); toast(errText(error)); return }
  const call = data as Call
  await supabase.from('dx_call_participants').insert({ call_id: call.id })
  await supabase.from('dx_messages').insert({ conversation_id: conversationId, kind: 'call', meta: { call_id: call.id, media } })
  put({ call, phase: 'outgoing', local, peers: {}, muted: false, cameraOn: media === 'video', facing: 'user', startedAt: null, minimised: false, endedNote: '' })
  ring('out')
  join(call)
  // nobody answers within 45 seconds: a missed call
  ringTimer = setTimeout(async () => {
    if (st.call?.id === call.id && st.phase === 'outgoing') {
      await supabase.from('dx_calls').update({ status: 'missed', ended_at: new Date().toISOString() }).eq('id', call.id).eq('status', 'ringing')
      finish('No answer')
    }
  }, 45_000)
}

export async function answer(call: Call, media?: 'voice' | 'video') {
  stopRing(); setStore({ incoming: null })
  if (st.call) await hangUp()
  let local: MediaStream
  const video = (media ?? call.media) === 'video'
  try { local = await getMedia(video) } catch (e) { toast(errText(e)); return }
  put({ call, phase: 'connecting', local, peers: {}, muted: false, cameraOn: video, facing: 'user', startedAt: null, minimised: false, endedNote: '' })
  await supabase.from('dx_call_participants').upsert({ call_id: call.id, user_id: me(), left_at: null, declined: false })
  if (call.status === 'ringing') await supabase.from('dx_calls').update({ status: 'active', answered_at: new Date().toISOString() }).eq('id', call.id)
  join(call)
}

export async function decline(call: Call) {
  stopRing(); setStore({ incoming: null })
  await supabase.from('dx_call_participants').upsert({ call_id: call.id, user_id: me(), declined: true, left_at: new Date().toISOString() })
  const cv = getStore().convs[call.conversation_id]
  if (cv?.kind === 'direct') await supabase.from('dx_calls').update({ status: 'declined', ended_at: new Date().toISOString() }).eq('id', call.id).eq('status', 'ringing')
}

export async function hangUp() {
  const call = st.call
  if (!call) return
  ch?.send({ type: 'broadcast', event: 'bye', payload: { from: me() } })
  await supabase.from('dx_call_participants').update({ left_at: new Date().toISOString() }).eq('call_id', call.id).eq('user_id', me())
  const others = Object.keys(st.peers).length
  if (others === 0 || getStore().convs[call.conversation_id]?.kind === 'direct') {
    const status = st.phase === 'outgoing' ? 'missed' : 'ended'
    await supabase.from('dx_calls').update({ status, ended_at: new Date().toISOString() }).eq('id', call.id).in('status', ['ringing', 'active'])
  }
  finish('Call ended')
}

function finish(note: string) {
  stopRing()
  if (ringTimer) clearTimeout(ringTimer)
  if (levelTimer) clearInterval(levelTimer)
  if (st.phase === 'live' || st.phase === 'connecting') tone('end')
  pcs.forEach((pc) => pc.close()); pcs.clear(); pending.clear()
  st.local?.getTracks().forEach((t) => t.stop())
  if (ch) void supabase.removeChannel(ch)
  ch = null
  window.DexaNative?.keepAwake(false)
  put({ phase: 'ended', endedNote: note, local: null, peers: {} })
  setTimeout(() => { if (st.phase === 'ended') put({ call: null, phase: 'idle', startedAt: null, minimised: false }) }, 1400)
}

/* ---------- the call channel ---------- */
type Sig = { from: string; to: string; sdp?: RTCSessionDescriptionInit; ice?: RTCIceCandidateInit }

function join(call: Call) {
  window.DexaNative?.keepAwake(true)
  const c = supabase.channel(`dexa:call:${call.id}`, { config: { private: true, broadcast: { self: false }, presence: { key: me() } } })
  ch = c
  c.on('broadcast', { event: 'sig' }, ({ payload }) => void onSig(payload as Sig))
  c.on('broadcast', { event: 'bye' }, ({ payload }) => dropPeer((payload as { from: string }).from))
  c.on('broadcast', { event: 'media' }, ({ payload }) => {
    const p = payload as { from: string; muted: boolean; video: boolean }
    const peer = st.peers[p.from]
    if (peer) put({ peers: { ...st.peers, [p.from]: { ...peer, muted: p.muted, video: p.video } } })
  })
  c.on('presence', { event: 'sync' }, () => {
    const here = Object.keys(c.presenceState()).filter((k) => k !== me())
    for (const id of here) if (!pcs.has(id) && me() < id) void connect(id, true)
    if (here.length) announce()
    for (const id of [...pcs.keys()]) if (!here.includes(id)) setTimeout(() => { if (!Object.keys(c.presenceState()).includes(id)) dropPeer(id) }, 8000)
  })
  c.subscribe((status) => {
    if (status === 'SUBSCRIBED') void c.track({ at: Date.now() })
    if (status === 'CHANNEL_ERROR' && st.call?.id === call.id) toast('Could not open the call. Check your connection.')
  })
  levelTimer = setInterval(levels, 300)
}

function makePc(id: string, own: boolean) {
  const pc = new RTCPeerConnection({ iceServers: ICE })
  pcs.set(id, pc)
  if (own) {
    // the side that starts adds an audio and a video slot; the video slot is always there,
    // so the camera can be turned on in a voice call without starting again
    const local = st.local!
    pc.addTransceiver(local.getAudioTracks()[0] ?? 'audio', { direction: 'sendrecv', streams: [local] })
    pc.addTransceiver((st.cameraOn && local.getVideoTracks()[0]) || 'video', { direction: 'sendrecv', streams: [local] })
  }
  const stream = new MediaStream()
  pc.ontrack = (e) => { stream.addTrack(e.track); setPeer(id, { stream }) }
  pc.onicecandidate = (e) => { if (e.candidate) send(id, { ice: e.candidate.toJSON() }) }
  pc.onconnectionstatechange = () => {
    setPeer(id, { state: pc.connectionState })
    if (pc.connectionState === 'connected') onConnected()
    if (pc.connectionState === 'failed' && me() < id) void restart(id)
  }
  setPeer(id, { stream, state: 'connecting', muted: false, video: false, speaking: false })
  return pc
}
const send = (to: string, p: Partial<Sig>) => ch?.send({ type: 'broadcast', event: 'sig', payload: { from: me(), to, ...p } })

async function connect(id: string, offer: boolean) {
  const pc = pcs.get(id) ?? makePc(id, true)
  if (offer) {
    await pc.setLocalDescription(await pc.createOffer())
    send(id, { sdp: pc.localDescription!.toJSON() })
  }
  return pc
}
async function restart(id: string) {
  const pc = pcs.get(id)
  if (!pc) return
  await pc.setLocalDescription(await pc.createOffer({ iceRestart: true }))
  send(id, { sdp: pc.localDescription!.toJSON() })
}

async function onSig(m: Sig) {
  if (m.to !== me() || !st.local) return
  try {
    if (m.sdp) {
      const pc = pcs.get(m.from) ?? makePc(m.from, false)
      await pc.setRemoteDescription(m.sdp)
      for (const c of pending.get(m.from) ?? []) await pc.addIceCandidate(c)
      pending.delete(m.from)
      if (m.sdp.type === 'offer') {
        // keep the order of the media slots the other side chose, and send ours on them
        const [ta, tv] = pc.getTransceivers()
        const local = st.local
        await ta?.sender.replaceTrack(local.getAudioTracks()[0] ?? null)
        await tv?.sender.replaceTrack(st.cameraOn ? local.getVideoTracks()[0] ?? null : null)
        if (ta) ta.direction = 'sendrecv'
        if (tv) tv.direction = 'sendrecv'
        await pc.setLocalDescription(await pc.createAnswer())
        send(m.from, { sdp: pc.localDescription!.toJSON() })
      }
    } else if (m.ice) {
      const pc = pcs.get(m.from)
      if (pc?.remoteDescription) await pc.addIceCandidate(m.ice)
      else pending.set(m.from, [...(pending.get(m.from) ?? []), m.ice])
    }
  } catch (e) { console.warn('call signal', e) }
}

function setPeer(id: string, p: Partial<Peer>) {
  const cur = st.peers[id] ?? { id, stream: new MediaStream(), state: 'connecting', muted: false, video: false, speaking: false }
  put({ peers: { ...st.peers, [id]: { ...cur, ...p } } })
}
function dropPeer(id: string) {
  pcs.get(id)?.close(); pcs.delete(id)
  const { [id]: _gone, ...rest } = st.peers
  put({ peers: rest })
  if (!Object.keys(rest).length && st.phase === 'live') void hangUp()
}
function onConnected() {
  if (st.phase === 'live') return
  stopRing(); if (ringTimer) clearTimeout(ringTimer)
  tone('join')
  put({ phase: 'live', startedAt: Date.now() })
  announce()
}
const announce = () => ch?.send({ type: 'broadcast', event: 'media', payload: { from: me(), muted: st.muted, video: st.cameraOn } })

/* ---------- controls ---------- */
export function toggleMute() {
  const muted = !st.muted
  st.local?.getAudioTracks().forEach((t) => { t.enabled = !muted })
  put({ muted }); announce()
}
export async function toggleCamera() {
  if (!st.local) return
  if (st.cameraOn) {
    st.local.getVideoTracks().forEach((t) => { t.stop(); st.local!.removeTrack(t) })
    for (const pc of pcs.values()) await pc.getTransceivers()[1]?.sender.replaceTrack(null)
    put({ cameraOn: false, local: st.local }); announce(); return
  }
  try {
    const cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: st.facing, width: { ideal: 1280 }, height: { ideal: 720 } } })
    const t = cam.getVideoTracks()[0]
    st.local.addTrack(t)
    for (const pc of pcs.values()) await pc.getTransceivers()[1]?.sender.replaceTrack(t)
    put({ cameraOn: true, local: st.local }); announce()
  } catch { toast('Allow the camera to turn it on.') }
}
export async function flipCamera() {
  if (!st.local || !st.cameraOn) return
  const facing = st.facing === 'user' ? 'environment' : 'user'
  try {
    const cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing } })
    const t = cam.getVideoTracks()[0]
    st.local.getVideoTracks().forEach((o) => { o.stop(); st.local!.removeTrack(o) })
    st.local.addTrack(t)
    for (const pc of pcs.values()) await pc.getTransceivers()[1]?.sender.replaceTrack(t)
    put({ facing, local: st.local })
  } catch { toast('Could not switch camera.') }
}
export async function addPeople(ids: string[]) {
  const call = st.call
  if (!call) return
  const { error } = await supabase.rpc('dx_add_people', { p_conv: call.conversation_id, p_members: ids })
  if (error) toast(errText(error))
}

/* who is talking: a light ring around the speaker */
const meters = new Map<string, AnalyserNode>()
function levels() {
  try {
    audioCtx ??= new AudioContext()
    for (const [id, p] of Object.entries(st.peers)) {
      if (!meters.has(id) && p.stream.getAudioTracks().length) {
        const an = audioCtx.createAnalyser(); an.fftSize = 256
        audioCtx.createMediaStreamSource(p.stream).connect(an)
        meters.set(id, an)
      }
      const an = meters.get(id)
      if (!an) continue
      const buf = new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(buf)
      const speaking = buf.reduce((a, b) => a + b, 0) / buf.length > 18
      if (speaking !== p.speaking) setPeer(id, { speaking })
    }
  } catch { /* audio meter is optional */ }
}

/* ---------- incoming calls (the app must be open, or just put aside on Android) ---------- */
setOnCallRow((c, ev) => {
  const conv = getStore().convs[c.conversation_id]
  if (ev === 'INSERT' && c.status === 'ringing' && c.started_by !== me() && Date.now() - Date.parse(c.started_at) < 60_000) {
    if (st.call) return // busy: the caller sees no answer
    setStore({ incoming: c })
    ring('in')
    const who = getStore().members[c.started_by]?.name ?? 'Someone'
    notify(`${who} is calling`, `${c.media === 'video' ? 'Video' : 'Voice'} call${conv?.kind === 'group' ? ` in ${conv.title}` : ''}`, 3)
    setTimeout(() => { if (getStore().incoming?.id === c.id) { stopRing(); setStore({ incoming: null }) } }, 45_000)
  }
  if (c.status !== 'ringing' && getStore().incoming?.id === c.id) { stopRing(); setStore({ incoming: null }) }
  if (st.call?.id === c.id) {
    put({ call: c })
    if (c.status === 'declined' && st.phase === 'outgoing') finish('Declined')
    if ((c.status === 'ended' || c.status === 'missed') && st.phase !== 'ended' && st.phase !== 'idle') finish('Call ended')
  }
})
