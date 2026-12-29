import { Phone, PhoneOff, Video } from 'lucide-react'
import { convName, useStore, type Call } from '../store'
import { answer, decline } from '../calls'
import { Avatar } from '../ui'

export default function Incoming({ call }: { call: Call }) {
  const who = useStore((s) => s.members[call.started_by])
  const conv = useStore((s) => s.convs[call.conversation_id])
  return (
    <div className="incoming" role="alertdialog" aria-label="Incoming call">
      <div className="in-top">
        <Avatar m={who} size={128} ring />
        <h1>{who?.name ?? 'Someone'}</h1>
        <p>{call.media === 'video' ? 'Video call' : 'Voice call'}{conv?.kind === 'group' ? ` · ${convName(conv)}` : ''}</p>
      </div>
      <div className="in-acts">
        <button className="no" onClick={() => void decline(call)}><span><PhoneOff /></span>Decline</button>
        {call.media === 'video' ? <button className="yes alt" onClick={() => void answer(call, 'voice')}><span><Phone /></span>Voice only</button> : null}
        <button className="yes" onClick={() => void answer(call)}><span>{call.media === 'video' ? <Video /> : <Phone />}</span>Answer</button>
      </div>
    </div>
  )
}
