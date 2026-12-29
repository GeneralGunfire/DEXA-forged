import { useCallback, useEffect, useState } from 'react'
import { Bell, Camera, Check, Mic, X } from 'lucide-react'

/**
 * Asking for the microphone, camera and notifications.
 * Browsers only show their "Allow" popup when a button is tapped, and once someone taps "Block"
 * they never show it again, so this screen has one big button per item and, when something is
 * blocked, the exact steps to unblock it on this kind of phone.
 */
type State = 'granted' | 'prompt' | 'denied' | 'unknown'
const SEEN = 'dexa_setup_seen'
const ua = navigator.userAgent
const device = /iPhone|iPad|iPod/.test(ua) ? 'iphone' : /SamsungBrowser/.test(ua) ? 'samsung' : /Android/.test(ua) ? 'android' : 'computer'
const inApp = !!window.DexaNative

async function query(name: string): Promise<State> {
  try { return (await navigator.permissions.query({ name: name as PermissionName })).state as State } catch { return 'unknown' }
}
const notifState = (): State => typeof Notification === 'undefined' ? 'unknown' : Notification.permission === 'default' ? 'prompt' : Notification.permission as State

export function usePermissions() {
  const [mic, setMic] = useState<State>('unknown')
  const [cam, setCam] = useState<State>('unknown')
  const [note, setNote] = useState<State>(notifState())
  const refresh = useCallback(async () => {
    setMic(await query('microphone')); setCam(await query('camera')); setNote(notifState())
  }, [])
  useEffect(() => {
    void refresh()
    const back = () => { if (document.visibilityState === 'visible') void refresh() }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [refresh])

  async function askMedia(kind: 'mic' | 'cam') {
    try {
      const s = await navigator.mediaDevices.getUserMedia(kind === 'mic' ? { audio: true } : { video: true })
      s.getTracks().forEach((t) => t.stop())
      ;(kind === 'mic' ? setMic : setCam)('granted')
    } catch (e) {
      const n = (e as DOMException).name
      ;(kind === 'mic' ? setMic : setCam)(n === 'NotFoundError' ? 'unknown' : 'denied')
    }
  }
  async function askNotes() {
    if (typeof Notification === 'undefined') return
    try { setNote((await Notification.requestPermission()) === 'default' ? 'prompt' : Notification.permission as State) } catch { setNote('denied') }
  }
  return { mic, cam, note, askMedia, askNotes, refresh }
}

function Fix() {
  const steps: Record<string, string[]> = {
    iphone: ['Open the Settings app, scroll to Safari.', 'Tap Camera and choose Allow, then Microphone and choose Allow.', 'Come back here and pull down to reload, or close and reopen DEXA Team.'],
    android: ['Tap the icon to the left of the web address (a lock or sliders).', 'Tap Permissions, then set Microphone, Camera and Notifications to Allow.', 'If they are greyed out: phone Settings, Apps, Chrome, Permissions, allow Microphone, Camera and Notifications.', 'Reload the page.'],
    samsung: ['Tap the lock icon by the web address, then Permissions.', 'Allow Microphone, Camera and Notifications.', 'If that does not work: phone Settings, Apps, Samsung Internet, Permissions.', 'Reload the page.'],
    computer: ['Click the icon to the left of the web address.', 'Set Microphone, Camera and Notifications to Allow.', 'Reload the page.'],
  }
  const app = ['Open your phone Settings, then Apps, then DEXA Team, then Permissions.', 'Allow Microphone, Camera and Notifications.', 'Come back to the app.']
  return (
    <div className="fix">
      <b>Something was blocked earlier, so the {inApp ? 'phone' : 'browser'} may not ask again. To turn it back on:</b>
      <ol>{(inApp ? app : steps[device]).map((s) => <li key={s}>{s}</li>)}</ol>
    </div>
  )
}

function Item({ icon, title, note, state, onAsk }: { icon: React.ReactNode; title: string; note: string; state: State; onAsk: () => void }) {
  return (
    <div className="perm">
      <span className="perm-i">{icon}</span>
      <span className="perm-t"><b>{title}</b><small>{state === 'denied' ? 'Blocked' : state === 'granted' ? 'Allowed' : note}</small></span>
      {state === 'granted' ? <span className="perm-ok"><Check size={18} /></span>
        : state === 'denied' ? <button className="btn" onClick={onAsk}><X size={15} className="perm-x" /> Try again</button>
        : <button className="btn primary" onClick={onAsk}>Allow</button>}
    </div>
  )
}

/** Shown after signing in, until the microphone and camera are allowed or it is skipped. */
export function Setup({ onDone }: { onDone: () => void }) {
  const p = usePermissions()
  const blocked = p.mic === 'denied' || p.cam === 'denied' || p.note === 'denied'
  const ready = p.mic === 'granted' && p.cam === 'granted'
  return (
    <div className="setup">
      <div className="setup-in">
        <img src="./icon-192.png" alt="" className="setup-logo" />
        <h1>Set up calls</h1>
        <p className="sub">Tap Allow on each one, then choose Allow when your {inApp ? 'phone' : 'browser'} asks.</p>
        <Item icon={<Mic size={22} />} title="Microphone" note="For voice calls and voice notes" state={p.mic} onAsk={() => void p.askMedia('mic')} />
        <Item icon={<Camera size={22} />} title="Camera" note="For video calls" state={p.cam} onAsk={() => void p.askMedia('cam')} />
        {inApp || typeof Notification === 'undefined' ? null : <Item icon={<Bell size={22} />} title="Notifications" note="So you hear new messages and calls" state={p.note} onAsk={() => void p.askNotes()} />}
        {device === 'iphone' && !inApp && typeof Notification === 'undefined' ? <p className="note">For notifications on iPhone, add DEXA Team to your Home Screen (Share, then Add to Home Screen) and open it from there.</p> : null}
        {blocked ? <Fix /> : null}
        <button className="btn primary big" onClick={() => { try { localStorage.setItem(SEEN, '1') } catch { /* private mode */ } onDone() }}>{ready ? 'Continue' : 'Skip for now'}</button>
      </div>
    </div>
  )
}
export const setupNeeded = () => { try { return localStorage.getItem(SEEN) !== '1' } catch { return true } }

/** A strip at the top of Chats while the microphone or camera is still not allowed. */
export default function Permit({ onOpen }: { onOpen: () => void }) {
  const p = usePermissions()
  if (p.mic === 'granted' && p.cam === 'granted') return null
  if (p.mic === 'unknown' && p.cam === 'unknown' && !setupNeeded()) {
    // the browser cannot say (older Safari): keep the strip until a call has worked once
    try { if (localStorage.getItem('dexa_media_ok') === '1') return null } catch { /* ignore */ }
  }
  const blocked = p.mic === 'denied' || p.cam === 'denied'
  return (
    <button className="permit" onClick={onOpen}>
      <Mic size={20} />
      <span>{blocked
        ? <><b>Microphone or camera blocked</b><small>Tap to see how to turn them back on</small></>
        : <><b>Allow microphone and camera</b><small>Needed for calls. Tap to set up.</small></>}</span>
    </button>
  )
}
