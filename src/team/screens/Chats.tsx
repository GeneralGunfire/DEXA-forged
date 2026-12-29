import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Camera, Check, FileText, Link2, MessageCirclePlus, Mic, Phone, Pin, Search, Users, Video, VolumeX } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { convName, errText, me, otherId, preview, timeShort, toast, useStore, type Conv } from '../store'
import { Avatar, Empty, Sheet, Top } from '../ui'
import Permit from './Permit'

export async function openDirect(other: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('dx_open_direct', { p_other: other })
  if (error) { toast(errText(error)); return null }
  const { loadConvs } = await import('../store')
  await loadConvs()
  return data as string
}

export default function Chats() {
  const nav = useNavigate()
  const convs = useStore((s) => s.convs)
  const members = useStore((s) => s.members)
  const typing = useStore((s) => s.typing)
  useStore((s) => s.online)
  const [q, setQ] = useState('')
  const [compose, setCompose] = useState(false)

  const list = useMemo(() => Object.values(convs)
    .filter((c) => c.people.some((p) => p.user_id === me() && !p.left_at))
    .filter((c) => !q || convName(c).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => {
      const pa = mine(a)?.pinned ? 1 : 0, pb = mine(b)?.pinned ? 1 : 0
      return pb - pa || b.last_message_at.localeCompare(a.last_message_at)
    }), [convs, q, members])

  return (
    <>
      <Top title="Chats" right={<button className="ib" aria-label="New chat" onClick={() => setCompose(true)}><MessageCirclePlus size={22} /></button>} />
      <Permit onOpen={() => window.dispatchEvent(new Event('dexa-setup'))} />
      <div className="search"><Search size={18} /><input placeholder="Search chats" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {list.length === 0 ? (
        <Empty icon={<MessageCirclePlus size={40} />} title={q ? 'No chats match' : 'No chats yet'} note={q ? undefined : 'Start a chat with someone on the team, or make a group.'}>
          {!q ? <button className="btn primary" onClick={() => setCompose(true)}>Start a chat</button> : null}
        </Empty>
      ) : (
        <ul className="list">
          {list.map((c) => {
            const who = c.kind === 'direct' ? members[otherId(c)] : null
            const t = Object.entries(typing).find(([u, conv]) => conv === c.id && u !== me())
            const p = mine(c)
            return (
              <li key={c.id}>
                <button className="row" onClick={() => nav(`/chat/${c.id}`)}>
                  <Avatar m={who} group={c.kind === 'group' ? c.title : undefined} size={52} />
                  <span className="row-m">
                    <span className="row-1"><b>{convName(c)}</b><small className={c.unread ? 'hot' : ''}>{c.last ? timeShort(c.last.created_at) : ''}</small></span>
                    <span className="row-2">
                      <span className={t ? 'typing' : ''}>{!t ? <KindIcon m={c.last} /> : null}{t ? `${members[t[0]]?.name ?? 'Someone'} is typing…` : c.last ? `${c.last.sender_id === me() && c.last.kind !== 'system' ? 'You: ' : c.kind === 'group' && c.last.kind !== 'system' ? `${members[c.last.sender_id]?.name ?? ''}: ` : ''}${preview(c.last)}` : c.kind === 'group' ? 'New group' : 'Say hello'}</span>
                      {p?.muted ? <VolumeX size={15} /> : null}{p?.pinned ? <Pin size={15} /> : null}
                      {c.unread ? <em>{c.unread}</em> : null}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <NewChat open={compose} onClose={() => setCompose(false)} />
    </>
  )
}
const mine = (c: Conv) => c.people.find((p) => p.user_id === me())
export function KindIcon({ m }: { m?: { kind: string; meta: Record<string, unknown>; deleted_at: string | null } }) {
  if (!m || m.deleted_at) return null
  const I = ({ image: Camera, video: Video, voice: Mic, file: FileText, link: Link2, event: CalendarDays, call: m.meta.media === 'video' ? Video : Phone } as Record<string, typeof Camera>)[m.kind]
  return I ? <I size={15} className="ki" /> : null
}

function NewChat({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate()
  const members = useStore((s) => s.members)
  const [group, setGroup] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const people = Object.values(members).filter((m) => m.id !== me() && m.active).sort((a, b) => a.name.localeCompare(b.name))
  const close = () => { setGroup(false); setPicked([]); setTitle(''); onClose() }

  async function make() {
    if (busy) return
    setBusy(true)
    try {
      const { data, error } = await supabase.rpc('dx_create_group', { p_title: title, p_members: picked })
      if (error) throw error
      const { loadConvs } = await import('../store'); await loadConvs()
      close(); nav(`/chat/${data as string}`)
    } catch (e) { toast(errText(e)) } finally { setBusy(false) }
  }

  return (
    <Sheet open={open} onClose={close} title={group ? 'New group' : 'New chat'}>
      {!group ? (
        <>
          <button className="row slim" onClick={() => setGroup(true)}><span className="av" style={{ width: 44, height: 44 }}><Users size={20} /></span><span className="row-m"><b>New group</b></span></button>
          {people.map((m) => (
            <button key={m.id} className="row slim" onClick={async () => { const id = await openDirect(m.id); if (id) { close(); nav(`/chat/${id}`) } }}>
              <Avatar m={m} /><span className="row-m"><b>{m.name}</b><small>{m.title || m.status || (m.role === 'admin' ? 'Admin' : 'Member')}</small></span>
            </button>
          ))}
          {people.length === 0 ? <p className="note">No one else is on the team yet.</p> : null}
        </>
      ) : (
        <>
          <input className="field" placeholder="Group name" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
          <p className="note">Add people</p>
          {people.map((m) => {
            const on = picked.includes(m.id)
            return (
              <button key={m.id} className="row slim" onClick={() => setPicked((p) => (on ? p.filter((x) => x !== m.id) : [...p, m.id]))}>
                <Avatar m={m} /><span className="row-m"><b>{m.name}</b></span><span className={'tick' + (on ? ' on' : '')}>{on ? <Check size={16} /> : null}</span>
              </button>
            )
          })}
          <button className="btn primary big" disabled={!title.trim() || busy} onClick={make}>{busy ? 'Creating…' : `Create group${picked.length ? ` with ${picked.length + 1}` : ''}`}</button>
        </>
      )}
    </Sheet>
  )
}
