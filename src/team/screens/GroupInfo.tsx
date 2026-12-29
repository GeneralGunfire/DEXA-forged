import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BellOff, Bell, Check, LogOut, Pin, PinOff, UserMinus, UserPlus } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { errText, get, loadConvs, me, set, toast, useStore, type Conv } from '../store'
import { Avatar, Sheet } from '../ui'

export function GroupInfo({ open, onClose, conv }: { open: boolean; onClose: () => void; conv: Conv }) {
  const nav = useNavigate()
  const members = useStore((s) => s.members)
  const [adding, setAdding] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [title, setTitle] = useState(conv.title)
  const mine = conv.people.find((p) => p.user_id === me())
  const inside = conv.people.filter((p) => !p.left_at)
  const canRemove = mine?.role === 'owner' || members[me()]?.role === 'admin'
  const outside = Object.values(members).filter((m) => m.active && !inside.some((p) => p.user_id === m.id))

  async function mineSet(p: { muted?: boolean; pinned?: boolean }) {
    set({ convs: { ...get().convs, [conv.id]: { ...conv, people: conv.people.map((x) => (x.user_id === me() ? { ...x, ...p } : x)) } } })
    const { error } = await supabase.from('dx_participants').update(p).eq('conversation_id', conv.id).eq('user_id', me())
    if (error) toast(errText(error))
  }
  const rpc = async (fn: string, args: Record<string, unknown>) => {
    const { error } = await supabase.rpc(fn, args)
    if (error) { toast(errText(error)); return false }
    await loadConvs(); return true
  }

  return (
    <Sheet open={open} onClose={() => { setAdding(false); onClose() }} title={conv.kind === 'group' ? 'Group info' : 'Chat settings'}>
      {conv.kind === 'group' ? (
        <div className="rename">
          <input className="field" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          {title.trim() && title !== conv.title ? <button className="btn primary" onClick={async () => {
            const { error } = await supabase.from('dx_conversations').update({ title: title.trim() }).eq('id', conv.id)
            if (error) toast(errText(error)); else { toast('Group renamed'); void loadConvs() }
          }}>Save</button> : null}
        </div>
      ) : null}
      <button className="row slim" onClick={() => void mineSet({ muted: !mine?.muted })}>{mine?.muted ? <Bell size={20} /> : <BellOff size={20} />}<span className="row-m"><b>{mine?.muted ? 'Turn notifications on' : 'Mute notifications'}</b></span></button>
      <button className="row slim" onClick={() => void mineSet({ pinned: !mine?.pinned })}>{mine?.pinned ? <PinOff size={20} /> : <Pin size={20} />}<span className="row-m"><b>{mine?.pinned ? 'Unpin chat' : 'Pin to top'}</b></span></button>

      {conv.kind === 'group' ? <>
        <p className="note">{inside.length} people</p>
        {!adding ? <button className="row slim" onClick={() => setAdding(true)}><UserPlus size={20} /><span className="row-m"><b>Add people</b></span></button> : (
          <>
            {outside.length === 0 ? <p className="note">Everyone on the team is already here.</p> : outside.map((m) => {
              const on = picked.includes(m.id)
              return <button key={m.id} className="row slim" onClick={() => setPicked((p) => (on ? p.filter((x) => x !== m.id) : [...p, m.id]))}><Avatar m={m} /><span className="row-m"><b>{m.name}</b></span><span className={'tick' + (on ? ' on' : '')}>{on ? <Check size={16} /> : null}</span></button>
            })}
            {picked.length ? <button className="btn primary big" onClick={async () => { if (await rpc('dx_add_people', { p_conv: conv.id, p_members: picked })) { setPicked([]); setAdding(false) } }}>Add {picked.length}</button> : null}
          </>
        )}
        {inside.map((p) => {
          const m = members[p.user_id]
          return (
            <div key={p.user_id} className="row slim">
              <Avatar m={m} /><button className="row-m" onClick={() => { onClose(); nav(`/team/${p.user_id}`) }}><b>{p.user_id === me() ? 'You' : m?.name}</b><small>{p.role === 'owner' ? 'Group owner' : m?.title || ''}</small></button>
              {canRemove && p.user_id !== me() ? <button className="ib" aria-label={`Remove ${m?.name}`} onClick={() => void rpc('dx_remove_person', { p_conv: conv.id, p_user: p.user_id })}><UserMinus size={19} /></button> : null}
            </div>
          )
        })}
        <button className="row slim danger" onClick={async () => { if (await rpc('dx_remove_person', { p_conv: conv.id, p_user: me() })) { onClose(); nav('/chats') } }}><LogOut size={20} /><span className="row-m"><b>Leave group</b></span></button>
      </> : null}
    </Sheet>
  )
}
