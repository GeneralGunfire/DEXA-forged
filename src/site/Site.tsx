import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Link } from 'react-router-dom'
import './site.css'

const Scene3D = lazy(() => import('./Scene3D'))
// While the new look is reviewed, only the hero and the problem section are shown. Set to false to show the whole page.
const PREVIEW = true
import {
  APPLICATIONS, CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PLACEHOLDER, DETAILS, FACT, LOOKING_FOR, MATTERS, NAV,
  ROADMAP, SOURCES_SIMULATED, STEPS, SYSTEMS, TRUST, VISION,
} from './content'

/** Small scroll reveal. Content is visible by default; below-the-fold blocks are armed after mount and shown once. */
function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (el.getBoundingClientRect().top < window.innerHeight) return
    el.setAttribute('data-armed', '')
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.setAttribute('data-in', ''); io.disconnect() } }, { rootMargin: '0px 0px -10% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return <div ref={ref} className={`mk-reveal ${className}`} style={{ ['--d' as string]: `${delay}ms` }}>{children}</div>
}

function Logo() {
  return <img src="/site/dexa-logo.webp" alt="DEXA" width={640} height={135} className="mk-logo" />
}

function Header() {
  const [open, setOpen] = useState(false)
  return (
    <header className="mk-header">
      <div className="mk-wrap mk-header-in">
        <a href="#top" aria-label="DEXA home"><Logo /></a>
        <nav className="mk-nav" aria-label="Main">
          {NAV.map(n => <a key={n.href} href={n.href}>{n.title}</a>)}
        </nav>
        <div className="mk-header-actions">
          <Link to="/login" className="mk-btn mk-btn-outline mk-hide-sm">Forged login</Link>
          <a href="#contact" className="mk-btn mk-btn-primary">Get in touch</a>
          <button type="button" className="mk-burger" aria-expanded={open} aria-controls="mk-menu" onClick={() => setOpen(v => !v)}>
            <span className="mk-sr">Menu</span>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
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
    </header>
  )
}

/** The signature graphic: separate systems on the left, one gateway, one consented view on the right. */
function GatewayGraphic() {
  const ys = [50, 120, 190, 260, 330, 400]
  return (
    <svg className="mk-gw" viewBox="0 0 640 470" role="img" aria-labelledby="gw-t gw-d">
      <title id="gw-t">Many separate health systems connecting through one gateway</title>
      <desc id="gw-d">Six independently owned systems each connect to the DEXA gateway. The gateway returns one consented view to a doctor. One clinic is unreachable, and the view says so.</desc>
      {ys.map((y, i) => {
        const down = i === 2
        return (
          <g key={SYSTEMS[i]} className="gw-in" style={{ ['--i' as string]: i }}>
            <path d={`M176 ${y + 20} C 250 ${y + 20}, 250 235, 300 235`} className={down ? 'gw-line gw-down' : 'gw-line gw-flow'} />
            <rect x="8" y={y} width="168" height="40" rx="10" className="gw-node" />
            <circle cx="28" cy={y + 20} r="5" className={down ? 'gw-dot gw-dot-down' : 'gw-dot'} />
            <text x="44" y={y + 25} className="gw-label">{SYSTEMS[i]}</text>
          </g>
        )
      })}
      <g className="gw-in" style={{ ['--i' as string]: 6 }}>
        <circle cx="352" cy="235" r="70" className="gw-ring" />
        <circle cx="352" cy="235" r="52" className="gw-hub" />
        <text x="352" y="231" textAnchor="middle" className="gw-hub-t">DEXA</text>
        <text x="352" y="251" textAnchor="middle" className="gw-hub-s">gateway</text>
      </g>
      <g className="gw-in" style={{ ['--i' as string]: 7 }}>
        <path d="M404 235 L 452 235" className="gw-line gw-flow" />
        <rect x="452" y="155" width="180" height="160" rx="14" className="gw-card" />
        <text x="470" y="184" className="gw-card-h">Doctor view</text>
        <rect x="470" y="198" width="144" height="9" rx="4.5" className="gw-bar" />
        <rect x="470" y="218" width="112" height="9" rx="4.5" className="gw-bar" />
        <rect x="470" y="238" width="128" height="9" rx="4.5" className="gw-bar" />
        <rect x="470" y="262" width="144" height="38" rx="8" className="gw-warn" />
        <text x="480" y="278" className="gw-warn-t">Clinics</text>
        <text x="480" y="293" className="gw-warn-t">not reachable</text>
      </g>
    </svg>
  )
}

function Hero() {
  return (
    <section className="mk-hero" id="top">
      <div className="mk-wrap">
        <div className="mk-hero-img">
          <img src="/site/ambulance.webp" alt="An ambulance seen from above on a tree-lined road, with paramedics beside a stretcher" width={1600} height={810} {...{ fetchpriority: 'high' }} />
          <div className="mk-hero-card">
            <h1>The infrastructure behind better health.</h1>
            <p className="mk-lead">DEXA connects South Africa’s health records without replacing anyone’s systems.</p>
            <div className="mk-cta">
              <a href="#how" className="mk-btn mk-btn-primary mk-btn-lg">See how it works</a>
              <a href="#contact" className="mk-btn mk-btn-outline mk-btn-lg">Get in touch</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}


const STAGES = [
  { from: 0 },
  { from: 0.2, title: 'Health records sit in separate systems.', text: 'Private hospitals, provincial systems, clinics, schemes, laboratories and registries. Different formats. Different identifiers. Each one owned by someone else.' },
  { from: 0.5, title: 'One gateway connects them.', text: 'Every system stays where it is. DEXA fetches live, with consent, and keeps no central copy.' },
  { from: 0.78, title: 'One consented view for the doctor.', text: 'If a source cannot be reached, the view says so. Illustration only: DEXA is built and tested against simulated sources.' },
]
const stageAt = (p: number) => STAGES.reduce((acc, st, i) => (p >= st.from ? i : acc), 0)

/** The 3D hero. The section is tall and its stage is pinned; scrolling drives the scene. */
function ScrollHero() {
  const outer = useRef<HTMLElement>(null)
  const progress = useRef(0)
  const [stage, setStage] = useState(0)
  const [active, setActive] = useState(true)
  const [mode, setMode] = useState<'3d' | 'static'>('3d')

  useEffect(() => {
    let gl = false
    try { const c = document.createElement('canvas'); gl = !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { /* no webgl */ }
    if (!gl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) setMode('static')
  }, [])

  useEffect(() => {
    if (mode !== '3d') return
    const el = outer.current
    if (!el) return
    const onScroll = () => {
      const r = el.getBoundingClientRect()
      const total = r.height - window.innerHeight
      const p = Math.min(1, Math.max(0, total > 0 ? -r.top / total : 0))
      progress.current = p
      setStage(prev => { const n = stageAt(p); return n === prev ? prev : n })
      setActive(r.bottom > 0 && r.top < window.innerHeight)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll) }
  }, [mode])

  if (mode === 'static') return <Hero />

  const st = STAGES[stage]
  return (
    <section ref={outer} className="mk-scrollhero" id="top" aria-label="DEXA connects separate health systems">
      <div className="mk-stage">
        <Suspense fallback={null}>
          <div className="mk-canvas"><Scene3D progress={progress} active={active} /></div>
        </Suspense>
        <div className="mk-scrim" aria-hidden="true" />
        <div className="mk-wrap mk-stage-in">
          <AnimatePresence mode="wait">
            <motion.div
              key={stage}
              className="mk-caption"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
            >
              {stage === 0 ? (
                <>
                  <h1>The infrastructure behind better health.</h1>
                  <p className="mk-lead">DEXA connects South Africa’s health records without replacing anyone’s systems.</p>
                  <div className="mk-cta">
                    <a href="#how" className="mk-btn mk-btn-primary mk-btn-lg">See how it works</a>
                    <a href="#contact" className="mk-btn mk-btn-outline mk-btn-lg">Get in touch</a>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="mk-caption-h">{st.title}</h2>
                  <p className="mk-lead">{st.text}</p>
                </>
              )}
            </motion.div>
          </AnimatePresence>
          <ol className="mk-rail" aria-hidden="true">
            {STAGES.map((_, i) => <li key={i} className={i === stage ? 'on' : i < stage ? 'past' : ''} />)}
          </ol>
          {stage === 0 && <p className="mk-scrollhint" aria-hidden="true">Scroll</p>}
        </div>
      </div>
    </section>
  )
}

function Problem() {
  return (
    <section id="problem" aria-labelledby="problem-h" className="mk-sec">
      <div className="mk-wrap mk-row">
        <Reveal className="mk-row-img"><img src="/site/hospital.webp" alt="A private hospital building with an emergency entrance, seen from the car park" width={612} height={408} loading="lazy" decoding="async" /></Reveal>
        <Reveal delay={60} className="mk-row-text">
          <h2 id="problem-h" className="mk-h2">South African health records sit in separate, unconnected systems.</h2>
          <p className="mk-body">A patient’s care is spread across private hospitals, provincial public systems, clinics, medical schemes, laboratories and registries. Each keeps its own records, in its own format, under its own identifiers.</p>
          <p className="mk-body">A doctor often cannot see a patient’s history, and patients cannot easily reach their own.</p>
          <figure className="mk-fact">
            <p><span className="mk-big">{FACT.connected}</span> {FACT.text}</p>
            <figcaption>Source: <a href={FACT.href} target="_blank" rel="noreferrer">{FACT.source}</a>. Being on a network is not the same as sharing records, which is the gap DEXA works on.</figcaption>
          </figure>
        </Reveal>
      </div>
    </section>
  )
}

function DoctorMock() {
  return (
    <div className="mk-mock" role="img" aria-label="Illustration of a doctor view with sample content: a patient summary combining a hospital, a laboratory and a pharmacy, with one clinic shown as not reachable.">
      <div className="mk-mock-top"><span className="mk-mock-dots" aria-hidden="true" /><span>Patient summary</span><span className="mk-chip">Sample content</span></div>
      <div className="mk-mock-body">
        <div className="mk-mock-id"><span className="mk-avatar" aria-hidden="true" /><div><b>Sample patient</b><small>Consent active</small></div></div>
        <ul>
          <li><span className="mk-src ok">Hospital</span><b>Admission, 3 days</b><small>Discharge summary received</small></li>
          <li><span className="mk-src ok">Laboratory</span><b>Recent results</b><small>Two panels available</small></li>
          <li><span className="mk-src ok">Pharmacy</span><b>Current medicines</b><small>Four items listed</small></li>
          <li><span className="mk-src bad">Clinic</span><b>Not reachable right now</b><small>This view may be incomplete</small></li>
        </ul>
      </div>
    </div>
  )
}

function Solution() {
  return (
    <section id="solution" aria-labelledby="solution-h" className="mk-sec mk-band">
      <div className="mk-wrap mk-row mk-flip">
        <Reveal className="mk-row-text">
          <h2 id="solution-h" className="mk-h2">One gateway. Every system stays where it is.</h2>
          <p className="mk-body">DEXA is a gateway that connects independently owned systems and gives a consolidated, consented view.</p>
          <ul className="mk-ticks">
            <li><b>Pull-based.</b> Information is queried live from the source when an authorised person asks.</li>
            <li><b>No central copy.</b> Patient data is not stored in a national database.</li>
            <li><b>Ownership stays put.</b> Each facility keeps control of its own records.</li>
          </ul>
        </Reveal>
        <Reveal delay={60} className="mk-row-img mk-card-plain"><GatewayGraphic /></Reveal>
      </div>
    </section>
  )
}

const stepIcons = [
  <path key="c" d="M9 8H6a3 3 0 000 6h3m6-6h3a3 3 0 010 6h-3M8 11h8" />,
  <path key="m" d="M4 6h6v6H4zM14 12h6v6h-6zM10 9h2a2 2 0 012 2v1" />,
  <path key="s" d="M5 5h14M5 12h14M5 19h14M9 5v14" />,
  <path key="a" d="M12 4a4 4 0 100 8 4 4 0 000-8zM5 20a7 7 0 0114 0" />,
]

function How() {
  return (
    <section id="how" aria-labelledby="how-h" className="mk-sec">
      <div className="mk-wrap">
        <h2 id="how-h" className="mk-h2">How it works</h2>
        <Reveal className="mk-flow">
          <ol className="mk-steps">
            {STEPS.map((s, i) => (
              <li key={s.title} style={{ ['--i' as string]: i }}>
                <span className="mk-step-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{stepIcons[i]}</svg></span>
                <h3>{i + 1}. {s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </Reveal>
        <dl className="mk-details">
          {DETAILS.map(d => (
            <Reveal key={d.title}><dt>{d.title}</dt><dd>{d.text}</dd></Reveal>
          ))}
        </dl>
      </div>
    </section>
  )
}

function Matters() {
  return (
    <section id="why" aria-labelledby="why-h" className="mk-sec">
      <div className="mk-wrap mk-row">
        <Reveal className="mk-row-img"><img src="/site/patient-care.webp" alt="A nurse sharing a high five with a young patient in a wheelchair" width={1200} height={628} loading="lazy" decoding="async" /></Reveal>
        <div className="mk-row-text">
          <h2 id="why-h" className="mk-h2">Why it matters</h2>
          <p className="mk-body">These are the problems DEXA is built to address. They are not promised results.</p>
          <ul className="mk-rows">
            {MATTERS.map(m => (
              <li key={m.title}><Reveal><h3>{m.title}</h3><p>{m.text}</p></Reveal></li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function Trust() {
  return (
    <section id="trust" aria-labelledby="trust-h" className="mk-sec">
      <div className="mk-wrap">
        <h2 id="trust-h" className="mk-h2">Built different</h2>
        <div className="mk-trust">
          {TRUST.map((t, i) => (
            <Reveal key={t.title} delay={i * 40} className={`mk-trust-item ${i === 0 ? 'lead' : ''}`}>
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
  'Patient access': { src: '/site/patient-care.webp', alt: 'A nurse sharing a high five with a young patient in a wheelchair' },
  'Public-health analytics': { src: '/site/skyline.webp', alt: 'An aerial view of a South African city at dusk' },
}

function Applications() {
  return (
    <section id="applications" aria-labelledby="apps-h" className="mk-sec mk-band">
      <div className="mk-wrap">
        <h2 id="apps-h" className="mk-h2">Where this goes</h2>
        <p className="mk-body">Nothing here is live. Each item is marked as a vision or as planned.</p>
        <ul className="mk-apps">
          {APPLICATIONS.map(a => {
            const img = APP_IMG[a.title]
            return (
              <li key={a.title} className={a.first ? 'first' : ''}>
                <Reveal>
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
        <div className="mk-mock-wrap"><DoctorMock /></div>
      </div>
    </section>
  )
}

function Vision() {
  return (
    <section id="vision" aria-labelledby="vision-h" className="mk-vision">
      <img className="mk-vision-img" src="/site/skyline.webp" alt="An aerial view of a South African city at dusk" loading="lazy" decoding="async" />
      <div className="mk-wrap mk-vision-in">
        <div className="mk-vision-card">
          <h2 id="vision-h" className="mk-h2">Where this could go</h2>
          <p className="mk-body">We are aiming high, and we are being plain about it: this is what the work could become, not what exists today.</p>
          <ol className="mk-vlist">
            {VISION.map(v => <li key={v.title}><h3>{v.title}</h3><p>{v.text}</p></li>)}
          </ol>
        </div>
      </div>
    </section>
  )
}

function Today() {
  return (
    <section id="today" aria-labelledby="today-h" className="mk-sec mk-band">
      <div className="mk-wrap mk-today">
        <Reveal>
          <h2 id="today-h" className="mk-h2">Where we are today</h2>
          <p className="mk-body">DEXA is at the architecture-and-proof stage. It is a production-style gateway design, built and tested against a realistic set of simulated sources. No real facility or patient data is connected yet.</p>
          <p className="mk-body">That is deliberate. It is how a system that will hold trust is built safely: prove it on simulated data first, then talk to real facilities.</p>
        </Reveal>
        <Reveal delay={80}>
          <ul className="mk-sim" aria-label="Simulated source types">
            {SOURCES_SIMULATED.map(s => <li key={s}><span aria-hidden="true" />{s}<small>simulated</small></li>)}
          </ul>
        </Reveal>
      </div>
    </section>
  )
}

function Roadmap() {
  return (
    <section id="roadmap" aria-labelledby="roadmap-h" className="mk-sec">
      <div className="mk-wrap">
        <h2 id="roadmap-h" className="mk-h2">Roadmap</h2>
        <p className="mk-body">No dates yet. The order is what matters.</p>
        <ol className="mk-timeline">
          {ROADMAP.map((r, i) => (
            <li key={r.stage} className={r.stage.toLowerCase()} style={{ ['--i' as string]: i }}>
              <Reveal>
                <h3>{r.stage}</h3>
                <ul>{r.items.map(it => <li key={it}>{it}</li>)}</ul>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Contact() {
  return (
    <section id="contact" aria-labelledby="contact-h" className="mk-sec mk-band">
      <div className="mk-wrap mk-split">
        <div>
          <h2 id="contact-h" className="mk-h2">For investors and partners</h2>
          <p className="mk-body">DEXA is early, and we are looking for the right people to build it with.</p>
          <div className="mk-contact">
            {CONTACT_EMAIL
              ? <a href={`mailto:${CONTACT_EMAIL}`} className="mk-btn mk-btn-primary mk-btn-lg">Email us</a>
              : <p className="mk-ph">{CONTACT_PLACEHOLDER}</p>}
            <p className="mk-ph">{CONTACT_PHONE}</p>
          </div>
        </div>
        <ul className="mk-rows">
          {LOOKING_FOR.map(l => <li key={l.title}><Reveal><h3>{l.title}</h3><p>{l.text}</p></Reveal></li>)}
        </ul>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="mk-footer">
      <div className="mk-wrap mk-footer-in">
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
      </div>
      <div className="mk-foot-base">
        <div className="mk-wrap mk-foot-base-in">
          <p>© {new Date().getFullYear()} DEXA. DEXA is built and tested against simulated sources and is not connected to real facilities or patient data. Nothing on this page is medical or legal advice.</p>
          <a href="#top">Back to top</a>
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
        <ScrollHero />
        <Problem />
        {!PREVIEW && <>
          <Solution />
          <How />
          <Matters />
          <Trust />
          <Applications />
          <Vision />
          <Today />
          <Roadmap />
          <Contact />
        </>}
      </main>
      <Footer />
    </div>
  )
}
