import { useEffect, useState } from 'react'
import { CalendarDays, Phone, PhoneIncoming, PhoneMissed, PhoneOutgoing, Video } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { convName, me, otherId, timeShort, useStore } from '../store'
import { startCall } from '../calls'
import { Avatar, Empty, Top } from '../ui'

type Up = { id: string; title: string; starts_at: string; ends_at: string | null }

export default function Calls() {
  const calls = useStore((s) => s.calls)
  const convs = useStore((s) => s.convs)
  const members = useStore((s) => s.members)
  const [up, setUp] = useState<Up[]>([])
  useEffect(() => {
    void supabase.from('calendar_events').select('id, title, starts_at, ends_at').eq('category', 'call').neq('status', 'cancelled')
      .gte('starts_at', new Date(Date.now() - 3600_000).toISOString()).order('starts_at').limit(10)
      .then(({ data }) => setUp((data ?? []) as Up[]))
  }, [])

  return (
    <>
      <Top title="Calls" />
      {up.length ? <>
        <p className="sec">Coming up · Forged calendar</p>
        <ul className="list">{up.map((u) => (
          <li key={u.id} className="row slim static">
            <span className="av" style={{ width: 44, height: 44 }}><CalendarDays size={20} /></span>
            <span className="row-m"><b>{u.title}</b><small>{new Date(u.starts_at).toLocaleString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></span>
          </li>
        ))}</ul>
      </> : null}
      <p className="sec">Recent</p>
      {calls.length === 0 ? <Empty icon={<Phone size={40} />} title="No calls yet" note="Open a chat and tap the phone or camera to call." /> : (
        <ul className="list">
          {calls.map((c) => {
            const cv = convs[c.conversation_id]
            if (!cv) return null
            const mine = c.started_by === me()
            const missed = c.status === 'missed' || c.status === 'declined'
            const Icon = missed && !mine ? PhoneMissed : mine ? PhoneOutgoing : PhoneIncoming
            const dur = c.answered_at && c.ended_at ? Math.round((Date.parse(c.ended_at) - Date.parse(c.answered_at)) / 1000) : 0
            return (
              <li key={c.id} className="row slim static">
                <Avatar m={cv.kind === 'direct' ? members[otherId(cv)] : null} group={cv.kind === 'group' ? cv.title : undefined} />
                <span className="row-m">
                  <b className={missed && !mine ? 'miss' : ''}>{convName(cv)}</b>
                  <small><Icon size={14} className={missed ? 'miss' : ''} /> {c.status === 'declined' ? (mine ? 'Declined' : 'You declined') : missed ? (mine ? 'No answer' : 'Missed') : mine ? 'Outgoing' : 'Incoming'} · {timeShort(c.started_at)}{dur ? ` · ${Math.floor(dur / 60)}:${String(dur % 60).padStart(2, '0')}` : ''}</small>
                </span>
                <button className="ib" aria-label={c.media === 'video' ? 'Video call' : 'Voice call'} onClick={() => void startCall(c.conversation_id, c.media)}>
                  {c.media === 'video' ? <Video size={21} /> : <Phone size={20} />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
