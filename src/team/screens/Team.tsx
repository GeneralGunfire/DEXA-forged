import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Shield, UserPlus, Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { errText, loadMembers, toast } from '../store'
import { Sheet } from '../ui'
import { lastSeenText, me, useStore } from '../store'
import { Avatar, Empty, Top } from '../ui'

export default function Team() {
  const nav = useNavigate()
  const members = useStore((s) => s.members)
  const online = useStore((s) => s.online)
  const isAdmin = useStore((s) => s.members[me()]?.role === 'admin')
  const [q, setQ] = useState('')
  const [add, setAdd] = useState(false)
  const all = Object.values(members)
    .filter((m) => !q || `${m.name} ${m.title} ${m.department} ${m.phone}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(online.has(b.id)) - Number(online.has(a.id)) || a.name.localeCompare(b.name))
  const on = all.filter((m) => m.active && online.has(m.id))
  const off = all.filter((m) => m.active && !online.has(m.id))
  const gone = all.filter((m) => !m.active)

  const row = (m: (typeof all)[number]) => (
    <li key={m.id}>
      <button className="row slim" onClick={() => nav(`/team/${m.id}`)}>
        <Avatar m={m} size={48} />
        <span className="row-m">
          <b>{m.name}{m.id === me() ? ' (you)' : ''} {m.role === 'admin' ? <Shield size={14} className="adm" aria-label="Admin" /> : null}</b>
          <small>{[m.title, m.department].filter(Boolean).join(' · ') || m.status || (m.role === 'admin' ? 'Admin' : 'Member')}</small>
        </span>
        <small className={online.has(m.id) ? 'on-tag' : 'off-tag'}>{m.active ? (online.has(m.id) ? 'Online' : lastSeenText(m).replace('Last seen ', '')) : 'Off'}</small>
      </button>
    </li>
  )

  return (
    <>
      <Top title="Team" sub={`${on.length} online · ${all.filter((m) => m.active).length} people`} right={isAdmin ? <button className="ib" aria-label="Add someone" onClick={() => setAdd(true)}><UserPlus size={22} /></button> : null} />
      <div className="search"><Search size={18} /><input placeholder="Search name, role, department or number" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {all.length === 0 ? <Empty icon={<Users size={40} />} title="No one found" /> : <>
        {on.length ? <><p className="sec">Online · {on.length}</p><ul className="list">{on.map(row)}</ul></> : null}
        {off.length ? <><p className="sec">Offline · {off.length}</p><ul className="list">{off.map(row)}</ul></> : null}
        {gone.length && isAdmin ? <><p className="sec">Access off · {gone.length}</p><ul className="list">{gone.map(row)}</ul></> : null}
      </>}
      {isAdmin ? <p className="note pad">You are an admin: open a person to change their role, title, department, number or access.</p> : null}
      <AddMember open={add} onClose={() => setAdd(false)} />
    </>
  )
}

function AddMember({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<'member' | 'admin'>('member')
  const [busy, setBusy] = useState(false)
  async function save() {
    if (busy) return
    setBusy(true)
    const { error } = await supabase.rpc('dx_admin_add_member', { p_email: email, p_display_name: name, p_role: role })
    setBusy(false)
    if (error) return toast(errText(error))
    await loadMembers(); toast(`${name.trim()} is on the team`); setEmail(''); setName(''); onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Add someone to the team">
      <p className="note">Make their login first in Supabase (Authentication, Users, Add user). Then add them here with the same email. They sign in to Forged and DEXA Team with it.</p>
      <label className="lbl">Email of their login</label>
      <input className="field" type="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} />
      <label className="lbl">Name shown to the team</label>
      <input className="field" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
      <div className="seg"><button aria-pressed={role === 'member'} onClick={() => setRole('member')}>Member</button><button aria-pressed={role === 'admin'} onClick={() => setRole('admin')}>Admin</button></div>
      <button className="btn primary big" disabled={busy || !email.trim() || !name.trim()} onClick={save}>{busy ? 'Adding…' : 'Add to team'}</button>
    </Sheet>
  )
}
