import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import './site.css'
import {
  APPLICATIONS, CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PLACEHOLDER, DETAILS, FACT, LOOKING_FOR, MATTERS, NAV,
  PROBLEM, ROADMAP, SOURCES_SIMULATED, STEPS, SYSTEMS, TRUST, VISION,
} from './content'

/** Fades a block in once as it scrolls into view. Visible by default, so it is safe without JS or with reduced motion. */
function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (el.getBoundingClientRect().top < window.innerHeight) return
    el.setAttribute('data-armed', '')
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.setAttribute('data-in', ''); io.disconnect() } }, { rootMargin: '0px 0px -8% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return <div ref={ref} className={`mk-reveal ${className}`} style={{ ['--d' as string]: `${delay}ms` }}>{children}</div>
}

function Logo({ invert = false }: { invert?: boolean }) {
  return <img src="/site/dexa-logo.webp" alt="DEXA" width={640} height={135} className={`mk-logo ${invert ? 'inv' : ''}`} />
}

/** The navigation bar: one grey rounded bar, logo on the left, links and pill buttons on the right. */
function Header() {
  const [open, setOpen] = useState(false)
  return (
    <header className="mk-header">
      <div className="mk-shell">
        <div className="mk-bar">
          <a href="#top" aria-label="DEXA home" className="mk-bar-logo"><Logo /></a>
          <nav className="mk-nav" aria-label="Main">
            {NAV.map(n => <a key={n.href} href={n.href}>{n.title}</a>)}
          </nav>
          <div className="mk-bar-actions">
            <Link to="/login" className="mk-pill mk-pill-light mk-hide-sm">Forged login</Link>
            <a href="#contact" className="mk-pill mk-pill-dark">Get in touch</a>
            <button type="button" className="mk-burger" aria-expanded={open} aria-controls="mk-menu" onClick={() => setOpen(v => !v)}>
              <span className="mk-sr">Menu</span>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
              </svg>
            </button>
          </div>
          {open && (
            <div id="mk-menu" className="mk-menu">
              {NAV.map(n => <a key={n.href} href={n.href} onClick={() => setOpen(false)}>{n.title}</a>)}
              <Link to="/login" onClick={() => setOpen(false)}>Forged login</Link>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

/** Doctor-view content, drawn in HTML. Sample content only. */
function DoctorList({ compact = false }: { compact?: boolean }) {
  const rows: [string, string, string, boolean][] = [
    ['Hospital', 'Admission, 3 days', 'Discharge summary received', true],
    ['Laboratory', 'Recent results', 'Two panels available', true],
    ['Pharmacy', 'Current medicines', 'Four items listed', true],
    ['Clinic', 'Not reachable right now', 'This view may be incomplete', false],
  ]
  return (
    <ul className={`mk-dl ${compact ? 'compact' : ''}`}>
      {rows.map(([src, a, b, ok]) => (
        <li key={src} className={ok ? '' : 'bad'}>
          <span className="mk-src">{src}</span>
          <b>{a}</b>
          <small>{b}</small>
        </li>
      ))}
    </ul>
  )
}

function DoctorCard() {
  return (
    <div className="mk-doc" role="img" aria-label="Illustration with sample content: a doctor view combining a hospital, a laboratory and a pharmacy, with one clinic shown as not reachable.">
      <div className="mk-doc-top"><b>Doctor view</b><span className="mk-chip">Sample content</span></div>
      <p className="mk-doc-consent"><i aria-hidden="true" />Consent active</p>
      <DoctorList />
    </div>
  )
}

function Hero() {
  return (
    <section className="mk-hero" id="top">
      <div className="mk-shell">
        <div className="mk-bento">
          <div className="mk-tile mk-main">
            <span className="mk-chip-pill">Built and tested on simulated sources</span>
            <h1>
              The infrastructure behind better health.
              <svg className="mk-glyph" viewBox="0 0 40 24" width="40" height="24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#0a0a0a" /><circle cx="28" cy="12" r="11" fill="#0a0a0a" stroke="#fff" strokeWidth="3" /></svg>
            </h1>
            <div className="mk-stats">
              <div className="mk-stat"><b>0</b><span>real facilities or patients connected. Simulated sources only.</span></div>
              <div className="mk-stat"><b>{FACT.connected}</b><span>health facilities on the national network under one SA Connect strand. <a href={FACT.href} target="_blank" rel="noreferrer">Source</a></span></div>
            </div>
            <a href="#contact" className="mk-bigcta">Get in touch</a>
          </div>

          <div className="mk-side">
            <div className="mk-tile mk-photo">
              <img src="/site/clinician.webp" alt="A doctor in scrubs working at a laptop in a consulting room" width={612} height={408} {...{ fetchpriority: 'high' }} />
              <span className="mk-float f1"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h10M4 18h16" /></svg>Doctor view</span>
              <span className="mk-float f2"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /><path d="M9 12l2 2 4-4" /></svg>Consent checked</span>
              <div className="mk-photo-card"><b>Healthcare, connected</b><span>Separate systems, one consented view</span></div>
            </div>
            <div className="mk-pair">
              <div className="mk-tile mk-gate-tile">
                <div className="mk-gate-art" aria-hidden="true">
                  <span className="mk-ring"><img src="/site/dexa-logo.webp" alt="" width={64} height={13} /></span>
                  <i className="a" /><i className="b" /><i className="c" />
                </div>
                <p className="mk-gate-label">Gateway</p>
              </div>
              <div className="mk-tile mk-phone-tile">
                <div className="mk-phone" role="img" aria-label="Illustration with sample content: a doctor view on a phone.">
                  <span className="mk-notch" />
                  <p className="mk-phone-h">Doctor view</p>
                  <DoctorList compact />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Problem() {
  return (
    <section id="problem" aria-labelledby="problem-h" className="mk-sec">
      <div className="mk-shell">
        <div className="mk-grid2">
          <Reveal className="mk-tile mk-media">
            <img src="/site/hospital.webp" alt="A private hospital building with an emergency entrance, seen from the car park" width={612} height={408} loading="lazy" decoding="async" />
          </Reveal>
          <Reveal delay={60} className="mk-tile mk-pad">
            <h2 id="problem-h" className="mk-h2">Health records sit in separate, unconnected systems.</h2>
            <p className="mk-body">A patient’s care is spread across private hospitals, provincial systems, clinics, schemes, laboratories and registries. A doctor often cannot see the history. The patient often cannot reach it.</p>
            <ul className="mk-points">
              {PROBLEM.map(p => <li key={p.title}>{p.title}</li>)}
            </ul>
          </Reveal>
        </div>
        <Reveal className="mk-tile mk-black mk-fact">
          <p className="mk-fact-n">{FACT.connected}</p>
          <p className="mk-fact-t">{FACT.text} Being on a network is not the same as sharing records, which is the gap DEXA works on.</p>
          <p className="mk-fact-s">Source: <a href={FACT.href} target="_blank" rel="noreferrer">{FACT.source}</a></p>
        </Reveal>
      </div>
    </section>
  )
}

function Solution() {
  return (
    <section id="solution" aria-labelledby="solution-h" className="mk-sec">
      <div className="mk-shell">
        <div className="mk-tile mk-solution">
          <Reveal className="mk-solution-text">
            <h2 id="solution-h" className="mk-h2">One gateway. Every system stays where it is.</h2>
            <p className="mk-body">DEXA connects independently owned systems and gives a consolidated, consented view.</p>
            <ul className="mk-ticks">
              <li><b>Pull-based.</b> Queried live from the source, when an authorised person asks.</li>
              <li><b>No central copy.</b> Patient data is not stored in a national database.</li>
              <li><b>Ownership stays put.</b> Each facility keeps control of its records.</li>
            </ul>
          </Reveal>
          <Reveal delay={60} className="mk-solution-art"><DoctorCard /></Reveal>
        </div>
      </div>
    </section>
  )
}

function How() {
  return (
    <section id="how" aria-labelledby="how-h" className="mk-sec">
      <div className="mk-shell">
        <h2 id="how-h" className="mk-h2 mk-sec-h">How it works</h2>
        <ol className="mk-steps">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Reveal delay={i * 60} className="mk-tile mk-step">
                <span className="mk-step-n">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </Reveal>
            </li>
          ))}
        </ol>
        <Reveal className="mk-tile mk-pad mk-details">
          {DETAILS.map(d => (
            <div key={d.title}><h3>{d.title}</h3><p>{d.text}</p></div>
          ))}
        </Reveal>
      </div>
    </section>
  )
}

function Why() {
  return (
    <section id="why" aria-labelledby="why-h" className="mk-sec">
      <div className="mk-shell">
        <Reveal className="mk-tile mk-black mk-split">
          <div>
            <h2 id="why-h" className="mk-h2">Why it matters</h2>
            <p className="mk-body">The problems DEXA is built to address. Not promised results.</p>
          </div>
          <ul className="mk-lines-list">
            {MATTERS.map(m => <li key={m.title}><h3>{m.title}</h3><p>{m.text}</p></li>)}
          </ul>
        </Reveal>
      </div>
    </section>
  )
}

function Trust() {
  return (
    <section id="trust" aria-labelledby="trust-h" className="mk-sec">
      <div className="mk-shell">
        <h2 id="trust-h" className="mk-h2 mk-sec-h">Built to be trusted</h2>
        <div className="mk-trust">
          {TRUST.map((t, i) => (
            <Reveal key={t.title} delay={i * 40} className={`mk-tile mk-trust-item t${i} ${i === 0 ? 'mk-black' : ''}`}>
              <h3>{t.title}</h3><p>{t.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

const APP_IMG: Record<string, { src: string; alt: string }> = {
  'Doctor platform': { src: '/site/clinician.webp', alt: 'A doctor in scrubs working at a laptop in a consulting room' },
  'Emergency and referral care': { src: '/site/helicopter.webp', alt: 'A red and white rescue helicopter in flight in front of a cloud-covered mountain' },
}

function Applications() {
  return (
    <section id="applications" aria-labelledby="apps-h" className="mk-sec">
      <div className="mk-shell">
        <h2 id="apps-h" className="mk-h2 mk-sec-h">Where this goes</h2>
        <p className="mk-body mk-sec-p">Nothing here is live. Each item is a vision or planned.</p>
        <ul className="mk-apps">
          {APPLICATIONS.map(a => {
            const img = APP_IMG[a.title]
            return (
              <li key={a.title} className={img ? 'wide' : ''}>
                <Reveal className={`mk-tile mk-app ${img ? 'with-img' : ''}`}>
                  {img && <div className="mk-app-img"><img src={img.src} alt={img.alt} loading="lazy" decoding="async" /></div>}
                  <div className="mk-app-body">
                    <span className={`mk-tag ${a.tag === 'Planned' ? 'planned' : ''}`}>{a.tag}</span>
                    <h3>{a.title}</h3>
                    <p>{a.text}</p>
                  </div>
                </Reveal>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

function Vision() {
  return (
    <section id="vision" aria-labelledby="vision-h" className="mk-sec">
      <div className="mk-shell">
        <div className="mk-tile mk-vision">
          <img src="/site/skyline.webp" alt="An aerial view of a South African city at dusk" loading="lazy" decoding="async" />
          <Reveal className="mk-vision-card">
            <h2 id="vision-h" className="mk-h2">Where this could go</h2>
            <p className="mk-body">We are aiming high, and being plain about it. This is what the work could become, not what exists today.</p>
            <ol className="mk-vlist">
              {VISION.map(v => <li key={v.title}><h3>{v.title}</h3><p>{v.text}</p></li>)}
            </ol>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

function Status() {
  return (
    <section id="roadmap" aria-labelledby="today-h" className="mk-sec">
      <div className="mk-shell mk-grid2">
        <Reveal className="mk-tile mk-pad">
          <h2 id="today-h" className="mk-h2">Where we are today</h2>
          <p className="mk-body">DEXA is at the architecture-and-proof stage: a production-style gateway design, built and tested against a realistic set of simulated sources. No real facility or patient data is connected yet.</p>
          <p className="mk-body">That is deliberate. A system that will hold trust is proved on simulated data first.</p>
          <ul className="mk-chips" aria-label="Simulated source types">
            {SOURCES_SIMULATED.map(s => <li key={s}>{s}</li>)}
          </ul>
        </Reveal>
        <Reveal delay={60} className="mk-tile mk-pad">
          <h2 className="mk-h2">Roadmap</h2>
          <p className="mk-body">No dates yet. The order is what matters.</p>
          <ol className="mk-road">
            {ROADMAP.map(r => (
              <li key={r.stage} className={r.stage.toLowerCase()}>
                <h3>{r.stage}</h3>
                <ul>{r.items.map(it => <li key={it}>{it}</li>)}</ul>
              </li>
            ))}
          </ol>
        </Reveal>
      </div>
    </section>
  )
}

const DEPTH_DOWN = 2

/** Three physical layers in CSS 3D: separate systems, one gateway, one doctor view. Lives in the closing section. */
function Layers() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width - 0.5
      const y = (e.clientY - r.top) / r.height - 0.5
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => { el.style.setProperty('--rx', `${58 - y * 7}deg`); el.style.setProperty('--rz', `${-38 + x * 10}deg`) })
    }
    const leave = () => { el.style.removeProperty('--rx'); el.style.removeProperty('--rz') }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => { cancelAnimationFrame(raf); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave) }
  }, [])
  return (
    <div className="mk-layers" ref={ref} role="img" aria-label="Illustration: six separate health systems on the bottom layer, one DEXA gateway above them, and one doctor view on top. One clinic is shown as not reachable.">
      <div className="mk-scale">
        <div className="mk-scene">
          <div className="mk-shadow" />
          <div className="mk-plate">
            <svg className="mk-lines" viewBox="0 0 520 510" aria-hidden="true">
              {[85, 255, 425].map(y => (
                <g key={y}>
                  <path d={`M210 ${y} C 240 ${y}, 240 255, 260 255`} />
                  <path d={`M310 ${y} C 280 ${y}, 280 255, 260 255`} />
                </g>
              ))}
            </svg>
            {SYSTEMS.map((n, i) => (
              <div key={n} className={`mk-sys ${i % 2 ? 'r' : 'l'} row${Math.floor(i / 2)} ${i === DEPTH_DOWN ? 'down' : ''}`}>
                <b>{n}</b>
                <small>{i === DEPTH_DOWN ? 'Not reachable' : 'Own records'}</small>
              </div>
            ))}
          </div>
          <span className="mk-post mk-post-a" aria-hidden="true" />
          <span className="mk-post mk-post-b" aria-hidden="true" />
          <div className="mk-gate"><img src="/site/dexa-logo.webp" alt="" width={640} height={135} /><small>Gateway</small></div>
          <div className="mk-top"><DoctorCard /></div>
        </div>
      </div>
    </div>
  )
}

/** The closing section: the call to partners on the left, the layered picture of the whole idea on the right. */
function Contact() {
  return (
    <section id="contact" aria-labelledby="contact-h" className="mk-sec">
      <div className="mk-shell">
        <div className="mk-tile mk-black mk-closing">
          <div className="mk-closing-text">
            <h2 id="contact-h" className="mk-h2">Build it with us.</h2>
            <p className="mk-body">DEXA is early. We are looking for people who can help make it real.</p>
            <ul className="mk-asks">
              {LOOKING_FOR.map(l => <li key={l.title}><b>{l.title}</b><span>{l.text}</span></li>)}
            </ul>
            <div className="mk-contact">
              {CONTACT_EMAIL
                ? <a href={`mailto:${CONTACT_EMAIL}`} className="mk-pill mk-pill-white">Email us</a>
                : <p className="mk-ph">{CONTACT_PLACEHOLDER}</p>}
              <p className="mk-ph">{CONTACT_PHONE}</p>
            </div>
          </div>
          <Layers />
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="mk-footer">
      <div className="mk-shell">
        <div className="mk-tile mk-foot">
          <div>
            <Logo />
            <p className="mk-foot-slogan">The infrastructure behind better health.</p>
          </div>
          <nav aria-label="Footer">
            <ul>
              {NAV.map(n => <li key={n.href}><a href={n.href}>{n.title}</a></li>)}
              <li><Link to="/login">Forged login</Link></li>
            </ul>
          </nav>
          <p className="mk-foot-note">© {new Date().getFullYear()} DEXA. DEXA is built and tested against simulated sources and is not connected to real facilities or patient data. Nothing on this page is medical or legal advice.</p>
        </div>
      </div>
    </footer>
  )
}

export default function Site() {
  // Forged locks the page height for its own layout; the public site needs normal scrolling.
  useEffect(() => {
    document.documentElement.classList.add('mk-page')
    document.title = 'DEXA: The infrastructure behind better health'
    const meta = document.createElement('meta')
    meta.name = 'description'
    meta.content = 'DEXA is a gateway that connects independently owned South African health systems and gives a consolidated, consented view with no central copy. Built and tested against simulated sources.'
    document.head.appendChild(meta)
    return () => { document.documentElement.classList.remove('mk-page'); meta.remove(); document.title = 'DEXA Forged' }
  }, [])
  return (
    <div className="mk">
      <a href="#main" className="mk-skip">Skip to content</a>
      <Header />
      <main id="main">
        <Hero />
        <Problem />
        <Solution />
        <How />
        <Why />
        <Trust />
        <Applications />
        <Vision />
        <Status />
        <Contact />
      </main>
      <Footer />
    </div>
  )
}
