import { useEffect, useRef, useState } from 'react'
import { Bell, Camera, LogOut } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { errText, loadMembers, me, toast, useStore } from '../store'
import { Avatar, Top } from '../ui'

const BUCKET = 'public-posts'
async function square(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That file is not a picture.')); i.src = url })
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const c = document.createElement('canvas'); c.width = c.height = 256
    c.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256)
    return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Could not prepare the picture.'))), 'image/jpeg', 0.9))
  } finally { URL.revokeObjectURL(url) }
}

export default function Me() {
  const m = useStore((s) => s.members[me()])
  const email = useStore((s) => s.session?.user.email ?? '')
  const [status, setStatus] = useState('')
  const [phone, setPhone] = useState('')
  const [bio, setBio] = useState('')
  const [busy, setBusy] = useState(false)
  const [notif, setNotif] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'denied')
  const pick = useRef<HTMLInputElement>(null)
  useEffect(() => { if (m) { setStatus(m.status); setPhone(m.phone); setBio(m.bio) } }, [m?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!m) return <Top title="You" />

  async function savePicture(f?: File) {
    if (!f) return
    if (!/^image\//.test(f.type)) return toast('Choose a picture.')
    setBusy(true)
    try {
      const blob = await square(f)
      const path = `avatars/${me()}/${crypto.randomUUID()}.jpg`
      const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false })
      if (up.error) throw up.error
      // the same profile picture as Forged
      const { error } = await supabase.from('member_profiles').upsert({ user_id: me(), avatar_path: path, status_tag: m!.status, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
      if (error) throw error
      await loadMembers(); toast('Picture updated in DEXA Team and Forged')
    } catch (e) { toast(errText(e)) } finally { setBusy(false) }
  }
  async function save() {
    setBusy(true)
    try {
      const a = await supabase.from('member_profiles').upsert({ user_id: me(), status_tag: status.trim().slice(0, 40), updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
      if (a.error) throw a.error
      const b = await supabase.from('dx_members').update({ phone: phone.trim(), bio: bio.trim() }).eq('user_id', me())
      if (b.error) throw b.error
      await loadMembers(); toast('Saved')
    } catch (e) { toast(errText(e)) } finally { setBusy(false) }
  }
  const dirty = status.trim() !== m.status || phone.trim() !== m.phone || bio.trim() !== m.bio

  return (
    <>
      <Top title="You" />
      <div className="profile">
        <button className="pic" onClick={() => pick.current?.click()} disabled={busy} aria-label="Change picture">
          <Avatar m={m} size={112} /><span className="cam"><Camera size={18} /></span>
        </button>
        <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { void savePicture(e.target.files?.[0]); e.target.value = '' }} />
        <h1>{m.name}</h1>
        <p>{email}</p>
        <p>{[m.title, m.department].filter(Boolean).join(' · ') || (m.role === 'admin' ? 'Admin' : 'Member')}</p>
      </div>
      <section className="admin">
        <label className="lbl">Status (also shown in Forged)</label>
        <input className="field" value={status} maxLength={40} placeholder="e.g. In a meeting until 3" onChange={(e) => setStatus(e.target.value)} />
        <label className="lbl">Your phone number</label>
        <input className="field" type="tel" value={phone} maxLength={30} placeholder="+27 …" onChange={(e) => setPhone(e.target.value)} />
        <label className="lbl">About you</label>
        <textarea className="field" rows={3} value={bio} maxLength={300} onChange={(e) => setBio(e.target.value)} />
        <button className="btn primary big" disabled={!dirty || busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
        {!window.DexaNative && typeof Notification !== 'undefined' && notif !== 'granted' ? (
          <button className="row slim" onClick={async () => setNotif(await Notification.requestPermission())}><Bell size={20} /><span className="row-m"><b>Allow notifications</b><small>For messages and calls while the app is in the background</small></span></button>
        ) : null}
        <button className="row slim danger" onClick={() => void supabase.auth.signOut({ scope: 'local' })}><LogOut size={20} /><span className="row-m"><b>Sign out</b><small>Only on this phone</small></span></button>
      </section>
    </>
  )
}
