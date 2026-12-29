import { useEffect, useState } from 'react'
import { Mic } from 'lucide-react'

/**
 * A strip at the top of Chats until the browser has been allowed the microphone and camera,
 * so the first call does not stop to ask. Tapping it shows the browser's own prompt.
 */
export default function Permit() {
  const [need, setNeed] = useState(false)
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) return
    let on = true
    ;(async () => {
      try {
        const [m, c] = await Promise.all(['microphone', 'camera'].map((n) => navigator.permissions.query({ name: n as PermissionName })))
        if (!on) return
        const check = () => { setNeed(m.state !== 'granted' || c.state !== 'granted'); setBlocked(m.state === 'denied' || c.state === 'denied') }
        check(); m.onchange = check; c.onchange = check
      } catch {
        // Safari on older iPhones cannot say: ask once per device
        try { setNeed(localStorage.getItem('dexa_media_ok') !== '1') } catch { setNeed(true) }
      }
    })()
    return () => { on = false }
  }, [])
  if (!need) return null
  async function ask() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true })
      s.getTracks().forEach((t) => t.stop())
      try { localStorage.setItem('dexa_media_ok', '1') } catch { /* private mode */ }
      setNeed(false)
    } catch { setBlocked(true) }
  }
  return (
    <button className="permit" onClick={() => void ask()}>
      <Mic size={20} />
      <span>{blocked
        ? <><b>Microphone or camera blocked</b><small>Allow them for this site in your browser settings (the icon by the web address), then reload.</small></>
        : <><b>Allow microphone and camera</b><small>Needed for voice and video calls. Tap to allow.</small></>}</span>
    </button>
  )
}
