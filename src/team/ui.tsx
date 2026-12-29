import { useEffect, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Users } from 'lucide-react'
import { useStore, type Member } from './store'

export function Avatar({ m, size = 44, group, ring }: { m?: Member | null; size?: number; group?: string; ring?: boolean }) {
  const online = useStore((s) => (m ? s.online.has(m.id) : false))
  const initials = (group ?? m?.name ?? '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
  return (
    <span className={'av' + (ring ? ' av-ring' : '')} style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {m?.avatarUrl ? <img src={m.avatarUrl} alt="" /> : group ? <Users size={size * 0.45} /> : initials}
      {m && !group ? <i className={online ? 'dot on' : 'dot'} style={{ width: size * 0.28, height: size * 0.28 }} aria-label={online ? 'Online' : 'Offline'} /> : null}
    </span>
  )
}

export function Top({ title, sub, back, right, onTitle }: { title: ReactNode; sub?: ReactNode; back?: boolean | string; right?: ReactNode; onTitle?: () => void }) {
  const nav = useNavigate()
  return (
    <header className="top">
      {back ? <button className="ib" aria-label="Back" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}><ChevronLeft size={24} /></button> : null}
      <button className="top-t" onClick={onTitle} disabled={!onTitle}>
        <b>{title}</b>{sub ? <small>{sub}</small> : null}
      </button>
      <div className="top-r">{right}</div>
    </header>
  )
}

/** A panel that slides up from the bottom. Back (or tapping outside) closes it. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const prev = window.__teamBack
    window.__teamBack = () => { onClose(); return true }
    return () => { window.__teamBack = prev }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <i className="grip" />
        {title ? <h2>{title}</h2> : null}
        {children}
      </div>
    </div>
  )
}

export const Empty = ({ icon, title, note, children }: { icon: ReactNode; title: string; note?: string; children?: ReactNode }) => (
  <div className="empty">{icon}<b>{title}</b>{note ? <p>{note}</p> : null}{children}</div>
)

declare global { interface Window { __teamBack?: () => boolean } }
