import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { MessageCircle, Phone, PhoneCall, Shield, Video } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { errText, lastSeenText, loadMembers, me, toast, useStore } from '../store'
import { startCall } from '../calls'
import { Avatar, Top } from '../ui'
import { openDirect } from './Chats'

export default function Member() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const m = useStore((s) => s.members[id])
  useStore((s) => s.online)
  const isAdmin = useStore((s) => s.members[me()]?.role === 'admin')
  const [f, setF] = useState({ name: '', role: 'member', title: '', department: '', phone: '', active: true })
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (m) setF({ name: m.name, role: m.role, title: m.title, department: m.department, phone: m.phone, active: m.active }) }, [m])
  if (!m) return <><Top title="Team member" back /><p className="note pad">Not found.</p></>
  const self = id === me()

  const chat = async () => { const c = await openDirect(id); if (c) nav(`/chat/${c}`) }
  const call = async (media: 'voice' | 'video') => { const c = await openDirect(id); if (c) void startCall(c, media) }
  async function save() {
    if (busy) return
    setBusy(true)
    const { error } = await supabase.rpc('dx_admin_set_member', { p_user: id, p_display_name: f.name, p_role: f.role, p_title: f.title, p_department: f.department, p_phone: f.phone, p_active: f.active })
    setBusy(false)
    if (error) return toast(errText(error))
    await loadMembers(); toast('Saved')
  }
  const dirty = f.name !== m.name || f.role !== m.role || f.title !== m.title || f.department !== m.department || f.phone !== m.phone || f.active !== m.active

  return (
    <>
      <Top title={m.name} back />
      <div className="profile">
        <Avatar m={m} size={112} />
        <h1>{m.name} {m.role === 'admin' ? <Shield size={18} className="adm" aria-label="Admin" /> : null}</h1>
        <p>{[m.title, m.department].filter(Boolean).join(' · ') || (m.role === 'admin' ? 'Admin' : 'Member')}</p>
        <p className={lastSeenText(m) === 'Online' ? 'on-tag' : 'off-tag'}>{m.active ? lastSeenText(m) : 'Access switched off'}</p>
        {m.status ? <p className="status">“{m.status}”</p> : null}
        {!self && m.active ? (
          <div className="acts">
            <button onClick={() => void chat()}><span><MessageCircle size={22} /></span>Message</button>
            <button onClick={() => void call('voice')}><span><Phone size={22} /></span>Voice</button>
            <button onClick={() => void call('video')}><span><Video size={22} /></span>Video</button>
            {m.phone ? <a href={`tel:${m.phone.replace(/[^\d+]/g, '')}`}><span><PhoneCall size={22} /></span>Phone</a> : null}
          </div>
        ) : null}
      </div>
      <dl className="facts">
        {m.phone ? <><dt>Phone</dt><dd><a href={`tel:${m.phone.replace(/[^\d+]/g, '')}`}>{m.phone}</a></dd></> : null}
        {m.bio ? <><dt>About</dt><dd>{m.bio}</dd></> : null}
        <dt>Role</dt><dd>{m.role === 'admin' ? 'Admin' : 'Member'}</dd>
      </dl>

      {isAdmin ? (
        <section className="admin">
          <p className="sec">Team management</p>
          <label className="lbl">Name</label><input className="field" value={f.name} maxLength={60} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <label className="lbl">Title</label><input className="field" value={f.title} maxLength={60} placeholder="e.g. Lead developer" onChange={(e) => setF({ ...f, title: e.target.value })} />
          <label className="lbl">Department</label><input className="field" value={f.department} maxLength={60} placeholder="e.g. Engineering" onChange={(e) => setF({ ...f, department: e.target.value })} />
          <label className="lbl">Phone number</label><input className="field" type="tel" value={f.phone} maxLength={30} placeholder="+27 …" onChange={(e) => setF({ ...f, phone: e.target.value })} />
          <label className="lbl">Role</label>
          <div className="seg"><button aria-pressed={f.role === 'member'} onClick={() => setF({ ...f, role: 'member' })}>Member</button><button aria-pressed={f.role === 'admin'} onClick={() => setF({ ...f, role: 'admin' })}>Admin</button></div>
          <label className="lbl">Access to DEXA Team</label>
          <div className="seg"><button aria-pressed={f.active} onClick={() => setF({ ...f, active: true })}>On</button><button aria-pressed={!f.active} onClick={() => setF({ ...f, active: false })}>Off</button></div>
          <button className="btn primary big" disabled={!dirty || busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>
          <p className="note">Admins in DEXA Team are also admins in Forged. Switching access off stops chats and calls; their Forged login stays.</p>
        </section>
      ) : null}
    </>
  )
}
