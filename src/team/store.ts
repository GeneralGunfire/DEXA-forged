import { useSyncExternalStore } from 'react'
import type { RealtimeChannel, Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

/* ---------- types ---------- */
export type Member = {
  id: string; name: string; role: 'admin' | 'member'
  avatarUrl: string | null; status: string
  phone: string; title: string; department: string; bio: string; active: boolean; lastSeen: string | null
}
export type Conv = {
  id: string; kind: 'direct' | 'group'; title: string; about: string; created_by: string; last_message_at: string
  people: { user_id: string; role: string; last_read_at: string; left_at: string | null; muted: boolean; pinned: boolean }[]
  last?: Msg; unread: number
}
export type Msg = {
  id: string; conversation_id: string; sender_id: string; kind: string; body: string
  file_path: string | null; file_name: string | null; file_mime: string | null; file_size: number | null
  meta: Record<string, unknown>; reply_to: string | null; created_at: string; edited_at: string | null; deleted_at: string | null
}
export type Call = {
  id: string; conversation_id: string; started_by: string; media: 'voice' | 'video'
  status: 'ringing' | 'active' | 'ended' | 'missed' | 'declined'; started_at: string; answered_at: string | null; ended_at: string | null
}
type State = {
  session: Session | null; ready: boolean; setupMissing: boolean
  members: Record<string, Member>; online: Set<string>; typing: Record<string, string> // user -> conversation
  convs: Record<string, Conv>; calls: Call[]
  messages: Record<string, Msg[]> // per conversation, oldest first
  reactions: Record<string, { user_id: string; emoji: string }[]>
  incoming: Call | null; toast: string | null
}

let s: State = {
  session: null, ready: false, setupMissing: false, members: {}, online: new Set(), typing: {}, convs: {}, calls: [],
  messages: {}, reactions: {}, incoming: null, toast: null,
}
const subs = new Set<() => void>()
export const set = (p: Partial<State>) => { s = { ...s, ...p }; subs.forEach((f) => f()) }
export const get = () => s
export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb) } }, () => pick(s))
}
export const me = () => s.session?.user.id ?? ''
export const toast = (t: string) => { set({ toast: t }); setTimeout(() => { if (s.toast === t) set({ toast: null }) }, 3200) }
export const errText = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? String(e)
  return /Failed to fetch|NetworkError|network/i.test(m) ? 'No connection. Check your internet and try again.' : m
}

/* ---------- loading ---------- */
const BUCKET = 'public-posts'
const avatar = (path: string | null, v?: string | null) =>
  path ? supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl + (v ? `?v=${Date.parse(v)}` : '') : null

export async function loadMembers() {
  const [t, p, d] = await Promise.all([
    supabase.from('team').select('user_id, display_name, role'),
    supabase.from('member_profiles').select('user_id, avatar_path, status_tag, updated_at'),
    supabase.from('dx_members').select('*'),
  ])
  if (t.error) throw t.error
  if (d.error && /dx_members|schema cache|does not exist/i.test(d.error.message)) set({ setupMissing: true })
  const prof = Object.fromEntries(((p.data ?? []) as { user_id: string; avatar_path: string | null; status_tag: string; updated_at: string }[]).map((r) => [r.user_id, r]))
  const det = Object.fromEntries(((d.data ?? []) as Record<string, unknown>[]).map((r) => [r.user_id as string, r]))
  const members: Record<string, Member> = {}
  for (const r of t.data as { user_id: string; display_name: string; role: 'admin' | 'member' }[]) {
    const x = det[r.user_id] as Partial<Record<string, string | boolean | null>> | undefined
    members[r.user_id] = {
      id: r.user_id, name: r.display_name, role: r.role,
      avatarUrl: avatar(prof[r.user_id]?.avatar_path ?? null, prof[r.user_id]?.updated_at), status: prof[r.user_id]?.status_tag ?? '',
      phone: (x?.phone as string) ?? '', title: (x?.title as string) ?? '', department: (x?.department as string) ?? '',
      bio: (x?.bio as string) ?? '', active: (x?.active as boolean) ?? true, lastSeen: (x?.last_seen_at as string) ?? null,
    }
  }
  set({ members })
}

export async function loadConvs() {
  const [c, p, l, calls] = await Promise.all([
    supabase.from('dx_conversations').select('*').order('last_message_at', { ascending: false }),
    supabase.from('dx_participants').select('*'),
    supabase.from('dx_messages').select('*').order('created_at', { ascending: false }).limit(400),
    supabase.from('dx_calls').select('*').order('started_at', { ascending: false }).limit(100),
  ])
  if (c.error) throw c.error
  const convs: Record<string, Conv> = {}
  for (const r of c.data as Conv[]) convs[r.id] = { ...r, people: [], unread: 0 }
  for (const r of (p.data ?? []) as (Conv['people'][number] & { conversation_id: string })[]) convs[r.conversation_id]?.people.push(r)
  for (const m of (l.data ?? []) as Msg[]) { const cv = convs[m.conversation_id]; if (cv && !cv.last) cv.last = m }
  for (const cv of Object.values(convs)) cv.unread = countUnread(cv, (l.data ?? []) as Msg[])
  set({ convs, calls: (calls.data ?? []) as Call[] })
}
function countUnread(cv: Conv, msgs: Msg[]) {
  const mine = cv.people.find((x) => x.user_id === me())
  if (!mine) return 0
  return msgs.filter((m) => m.conversation_id === cv.id && m.sender_id !== me() && m.kind !== 'system' && m.created_at > mine.last_read_at).length
}

export async function loadMessages(conv: string, before?: string) {
  let q = supabase.from('dx_messages').select('*').eq('conversation_id', conv).order('created_at', { ascending: false }).limit(60)
  if (before) q = q.lt('created_at', before)
  const { data, error } = await q
  if (error) throw error
  const got = (data as Msg[]).reverse()
  const cur = before ? s.messages[conv] ?? [] : []
  const ids = new Set(cur.map((m) => m.id))
  set({ messages: { ...s.messages, [conv]: [...got.filter((m) => !ids.has(m.id)), ...cur] } })
  const r = await supabase.from('dx_reactions').select('message_id, user_id, emoji').in('message_id', got.map((m) => m.id))
  if (!r.error) {
    const next = { ...s.reactions }
    for (const m of got) next[m.id] = []
    for (const x of r.data as { message_id: string; user_id: string; emoji: string }[]) next[x.message_id].push(x)
    set({ reactions: next })
  }
  return got.length
}

/* ---------- live updates ---------- */
let live: RealtimeChannel | null = null
let presence: RealtimeChannel | null = null
let seenTimer: ReturnType<typeof setInterval> | null = null

function upsertMsg(m: Msg) {
  const list = s.messages[m.conversation_id]
  const msgs = list ? { ...s.messages, [m.conversation_id]: list.some((x) => x.id === m.id) ? list.map((x) => (x.id === m.id ? m : x)) : [...list, m] } : s.messages
  const cv = s.convs[m.conversation_id]
  const convs = cv ? { ...s.convs, [cv.id]: { ...cv, last: !cv.last || m.created_at >= cv.last.created_at ? m : cv.last, last_message_at: m.created_at > cv.last_message_at ? m.created_at : cv.last_message_at,
    unread: cv.unread + (m.sender_id !== me() && m.kind !== 'system' && activeConv !== cv.id && !list?.some((x) => x.id === m.id) ? 1 : 0) } } : s.convs
  set({ messages: msgs, convs })
}
export let activeConv: string | null = null
export const setActiveConv = (id: string | null) => { activeConv = id }

export function startLive() {
  stopLive()
  const ch = supabase.channel('dexa-live')
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'dx_messages' }, ({ new: n, eventType }) => {
    if (eventType === 'DELETE') return
    const m = n as Msg
    if (!s.convs[m.conversation_id]) { void loadConvs(); return }
    upsertMsg(m)
    if (eventType === 'INSERT' && m.sender_id !== me() && m.kind !== 'system') notifyMessage(m)
  })
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'dx_reactions' }, () => {
    const conv = activeConv; if (conv) void refreshReactions(conv)
  })
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'dx_participants' }, () => void loadConvs())
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'dx_conversations' }, () => void loadConvs())
  for (const t of ['team', 'member_profiles', 'dx_members']) ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => void loadMembers())
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'dx_calls' }, ({ new: n, eventType }) => {
    if (eventType === 'DELETE') return
    const c = n as Call
    set({ calls: [c, ...s.calls.filter((x) => x.id !== c.id)] })
    onCallRow?.(c, eventType)
  })
  ch.subscribe((status) => { if (status === 'SUBSCRIBED') { void loadConvs() } })
  live = ch

  const pr = supabase.channel('dexa:presence', { config: { private: true, presence: { key: me() } } })
  pr.on('presence', { event: 'sync' }, () => {
    const st = pr.presenceState<{ typing?: string }>()
    const online = new Set(Object.keys(st))
    const typing: Record<string, string> = {}
    for (const [k, v] of Object.entries(st)) { const t = v.find((x) => x.typing)?.typing; if (t && k !== me()) typing[k] = t }
    set({ online, typing })
  })
  pr.subscribe((status) => { if (status === 'SUBSCRIBED') void pr.track({ at: Date.now() }) })
  presence = pr
  const seen = () => void supabase.from('dx_members').update({ last_seen_at: new Date().toISOString() }).eq('user_id', me()).then(() => undefined)
  seen(); seenTimer = setInterval(seen, 60_000)
}
export function stopLive() {
  if (live) void supabase.removeChannel(live)
  if (presence) void supabase.removeChannel(presence)
  if (seenTimer) clearInterval(seenTimer)
  live = presence = null
}
let typingOff: ReturnType<typeof setTimeout> | null = null
export function sendTyping(conv: string) {
  if (!presence) return
  void presence.track({ at: Date.now(), typing: conv })
  if (typingOff) clearTimeout(typingOff)
  typingOff = setTimeout(() => void presence?.track({ at: Date.now() }), 3000)
}
export let onCallRow: ((c: Call, ev: string) => void) | null = null
export const setOnCallRow = (f: typeof onCallRow) => { onCallRow = f }

async function refreshReactions(conv: string) {
  const ids = (s.messages[conv] ?? []).map((m) => m.id)
  if (!ids.length) return
  const r = await supabase.from('dx_reactions').select('message_id, user_id, emoji').in('message_id', ids)
  if (r.error) return
  const next = { ...s.reactions }
  for (const id of ids) next[id] = []
  for (const x of r.data as { message_id: string; user_id: string; emoji: string }[]) next[x.message_id].push(x)
  set({ reactions: next })
}

/* ---------- notifications (Android shows them; the web app uses the browser's, when allowed) ---------- */
declare global { interface Window { DexaNative?: { notify(id: number, title: string, body: string): void; keepAwake(on: boolean): void; inBackground(): boolean; setSpeaker?(on: boolean): void } } }
export const hidden = () => document.visibilityState === 'hidden' || !!window.DexaNative?.inBackground()
export function notify(title: string, body: string, id = 1) {
  if (!hidden()) return
  if (window.DexaNative) return window.DexaNative.notify(id, title, body)
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body, icon: './icon-192.png' }) } catch { /* not supported */ }
}
function notifyMessage(m: Msg) {
  const cv = s.convs[m.conversation_id]
  if (!cv || cv.people.find((p) => p.user_id === me())?.muted) return
  const who = s.members[m.sender_id]?.name ?? 'Someone'
  notify(cv.kind === 'group' ? `${who} in ${cv.title}` : who, preview(m), 2)
}

/* ---------- helpers ---------- */
export const convName = (c: Conv) => c.kind === 'group' ? c.title : s.members[otherId(c)]?.name ?? 'Chat'
export const otherId = (c: Conv) => c.people.find((p) => p.user_id !== me())?.user_id ?? ''
export const preview = (m: Msg) => m.deleted_at ? 'Message deleted' : ({
  image: '📷 Photo', video: '🎬 Video', voice: '🎤 Voice note', file: `📄 ${m.file_name ?? 'File'}`,
  call: m.meta.media === 'video' ? '📹 Video call' : '📞 Voice call', link: `🔗 ${(m.meta.title as string) ?? 'Forged link'}`,
  event: `🗓 ${(m.meta.title as string) ?? 'Scheduled call'}`,
} as Record<string, string>)[m.kind] ?? (m.kind === 'system' ? `${s.members[m.sender_id]?.name ?? 'Someone'} ${m.body}` : m.body)

export const timeShort = (iso: string) => {
  const d = new Date(iso), n = new Date()
  if (d.toDateString() === n.toDateString()) return d.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })
  const y = new Date(n); y.setDate(n.getDate() - 1)
  if (d.toDateString() === y.toDateString()) return 'Yesterday'
  if (n.getTime() - d.getTime() < 6 * 86400000) return d.toLocaleDateString('en-ZA', { weekday: 'short' })
  return d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })
}
export const lastSeenText = (m: Member) => {
  if (s.online.has(m.id)) return 'Online'
  if (!m.lastSeen) return 'Offline'
  const min = Math.round((Date.now() - Date.parse(m.lastSeen)) / 60000)
  if (min < 2) return 'Last seen just now'
  if (min < 60) return `Last seen ${min} min ago`
  return `Last seen ${timeShort(m.lastSeen).toLowerCase() === 'yesterday' ? 'yesterday' : timeShort(m.lastSeen)}`
}
