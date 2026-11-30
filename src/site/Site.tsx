import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import './site.css'
import {
  APPLICATIONS, CONTACT_EMAIL, CONTACT_PLACEHOLDER, DETAILS, FACT, LOOKING_FOR, MATTERS, NAV,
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

/** Counts up once when it scrolls into view. Shows the final number straight away with reduced motion. */
function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [v, setV] = useState(to)
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    setV(0)
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / 1300)
        setV(Math.round(to * (1 - Math.pow(1 - k, 3))))
        if (k < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [to])
  return <span ref={ref} className="mk-count">{v.toLocaleString('en-US')}</span>
}

/** Scrolls to a section by id. Used for every in-page link so it works even when the link itself is removed on click (the mobile menu). */
function goTo(e: React.MouseEvent, href: string, after?: () => void) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
  const el = document.getElementById(href.slice(1))
  if (!el) return
  e.preventDefault()
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  history.replaceState(null, '', href)
  el.setAttribute('tabindex', '-1')
  el.focus({ preventScroll: true })
  after?.()
}

function Logo() {
  return <img src="/site/dexa-logo.webp" alt="DEXA" width={640} height={135} className="mk-logo" />
}

/** The navigation bar: one grey rounded bar. Highlights the section you are in, firms up once you scroll, and the menu closes on Escape or an outside tap. */
function Header() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState('')
  const bar = useRef<HTMLDivElement>(null)
  const burger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const els = NAV.map(n => document.getElementById(n.href.slice(1))).filter((e): e is HTMLElement => !!e)
    const io = new IntersectionObserver(entries => { entries.forEach(e => { if (e.isIntersecting) setActive(e.target.id) }) }, { rootMargin: '-40% 0px -55% 0px' })
    els.forEach(el => io.observe(el))
    const top = () => { if (window.scrollY < 200) setActive('') }
    window.addEventListener('scroll', top, { passive: true })
    return () => { io.disconnect(); window.removeEventListener('scroll', top) }
  }, [])

  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); burger.current?.focus() } }
    const away = (e: PointerEvent) => { if (bar.current && !bar.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', away)
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', away) }
  }, [open])

  return (
    <header className="mk-header">
      <div className="mk-shell">
        <div ref={bar} className={`mk-bar ${scrolled ? 'scrolled' : ''}`}>
          <a href="#top" aria-label="DEXA home" className="mk-bar-logo" onClick={e => goTo(e, '#top')}><Logo /></a>
          <nav className="mk-nav" aria-label="Main">
            {NAV.map(n => <a key={n.href} href={n.href} onClick={e => goTo(e, n.href)} aria-current={active === n.href.slice(1) ? 'true' : undefined}>{n.title}</a>)}
          </nav>
          <div className="mk-bar-actions">
            <Link to="/login" className="mk-pill mk-pill-light mk-hide-sm">Forged login</Link>
            <a href="#contact" className="mk-pill mk-pill-dark" onClick={e => goTo(e, '#contact')}>Get in touch</a>
            <button ref={burger} type="button" className="mk-burger" aria-expanded={open} aria-controls="mk-menu" onClick={() => setOpen(v => !v)}>
              <span className="mk-sr">{open ? 'Close menu' : 'Open menu'}</span>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
              </svg>
            </button>
          </div>
          {open && (
            <div id="mk-menu" className="mk-menu">
              {NAV.map(n => <a key={n.href} href={n.href} onClick={e => goTo(e, n.href, () => setOpen(false))} aria-current={active === n.href.slice(1) ? 'true' : undefined}>{n.title}</a>)}
              <Link to="/login" onClick={() => setOpen(false)} className="mk-menu-login">Forged login</Link>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

/** Doctor-view content, drawn in HTML. Sample content only. */
function DoctorCard({ photo = false }: { photo?: boolean }) {
  const rows: [string, string, string, boolean][] = [
    ['Hospital', 'Admission, 3 days', 'Discharge summary received', true],
    ['Laboratory', 'Recent results', 'Two panels available', true],
    ['Pharmacy', 'Current medicines', 'Four items listed', true],
    ['Clinic', 'Not reachable right now', 'This view may be incomplete', false],
  ]
  return (
    <div className="mk-doc" role="img" aria-label="Illustration with sample content: a doctor view combining a hospital, a laboratory and a pharmacy, with one clinic shown as not reachable.">
      <div className="mk-doc-top">
        {photo && <img src="/site/clinician.webp" alt="" width={612} height={408} className="mk-doc-avatar" />}
        <div><b>Doctor view</b><p className="mk-doc-consent"><i aria-hidden="true" />Consent active</p></div>
        <span className="mk-chip">Sample content</span>
      </div>
      <ul className="mk-dl">
        {rows.map(([src, a, b, ok]) => (
          <li key={src} className={ok ? '' : 'bad'}>
            <span className="mk-src">{src}</span>
            <b>{a}</b>
            <small>{b}</small>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Hero() {
  return (
    <section className="mk-hero" id="top">
      <div className="mk-shell">
        <div className="mk-split-hero">
          <div className="mk-hero-copy">
            <h1><span className="mk-h1-a">The infrastructure</span> <span className="mk-h1-b">behind better health.</span></h1>
            <p className="mk-lead">DEXA connects South Africa’s health records without replacing anyone’s systems.</p>
          </div>
          <div className="mk-hero-photo">
            <img src="/site/ambulance-full.webp" alt="An ambulance seen from above on a tree-lined road, with paramedics beside a stretcher, and the DEXA logo" width={1920} height={1280} {...{ fetchpriority: 'high' }} />
          </div>
        </div>

        <dl className="mk-facts">
          <div><dt>0</dt><dd>real facilities or patients connected. Simulated sources only.</dd></div>
          <div><dt><CountUp to={1895} /></dt><dd>health facilities on the national network under one SA Connect strand. <a href={FACT.href} target="_blank" rel="noreferrer">Source</a></dd></div>
          <div className="mk-facts-list"><dt className="mk-sr">Connects</dt><dd>{SYSTEMS.join('  ·  ')}</dd></div>
        </dl>
      </div>
    </section>
  )
}

function Problem() {
  return (
    <section id="problem" aria-labelledby="problem-h" className="mk-sec">
      <div className="mk-shell">
        <Reveal><h2 id="problem-h" className="mk-h2 mk-wide">Health records sit in separate, <em>unconnected</em> systems.</h2></Reveal>
        <div className="mk-two">
          <Reveal className="mk-media"><img src="/site/hospital.webp" alt="A private hospital building with an emergency entrance, seen from the car park" width={612} height={408} loading="lazy" decoding="async" /></Reveal>
          <Reveal delay={60}>
            <p className="mk-big-body">A patient’s care is spread across private hospitals, provincial systems, clinics, schemes, laboratories and registries. A doctor often cannot see the history. The patient often cannot reach it.</p>
            <ul className="mk-rules">
              {PROBLEM.map(p => <li key={p.title}>{p.title}</li>)}
            </ul>
          </Reveal>
        </div>
        <Reveal className="mk-bignum">
          <p className="mk-bignum-n"><CountUp to={1895} /></p>
          <p className="mk-bignum-t">{FACT.text} Being on a network is not the same as sharing records, which is the gap DEXA works on. <span>Source: <a href={FACT.href} target="_blank" rel="noreferrer">{FACT.source}</a></span></p>
        </Reveal>
      </div>
    </section>
  )
}

function Solution() {
  return (
    <section id="solution" aria-labelledby="solution-h" className="mk-sec mk-band">
      <div className="mk-shell mk-two mk-center">
        <Reveal>
          <h2 id="solution-h" className="mk-h2">One gateway. Every system <em>stays where it is.</em></h2>
          <p className="mk-body">DEXA connects independently owned systems and gives a consolidated, consented view.</p>
          <ul className="mk-rules mk-rules-tight">
            <li><b>Pull-based.</b> Queried live from the source, when an authorised person asks.</li>
            <li><b>No central copy.</b> Patient data is not stored in a national database.</li>
            <li><b>Ownership stays put.</b> Each facility keeps control of its records.</li>
          </ul>
        </Reveal>
        <Reveal delay={60} className="mk-solution-art"><DoctorCard /></Reveal>
      </div>
    </section>
  )
}

function How() {
  return (
    <section id="how" aria-labelledby="how-h" className="mk-sec">
      <div className="mk-shell">
        <Reveal><h2 id="how-h" className="mk-h2">How it <em>works</em></h2></Reveal>
        <ol className="mk-steps">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Reveal delay={i * 60}>
                <span className="mk-step-n">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </Reveal>
            </li>
          ))}
        </ol>
        <dl className="mk-details">
          {DETAILS.map(d => (
            <Reveal key={d.title}><dt>{d.title}</dt><dd>{d.text}</dd></Reveal>
          ))}
        </dl>
      </div>
    </section>
  )
}

function Why() {
  return (
    <section id="why" aria-labelledby="why-h" className="mk-sec mk-band">
      <div className="mk-shell mk-split">
        <div>
          <h2 id="why-h" className="mk-h2">Why it <em>matters</em></h2>
          <p className="mk-body">The problems DEXA is built to address. Not promised results.</p>
        </div>
        <ul className="mk-rules">
          {MATTERS.map(m => <li key={m.title}><Reveal><h3>{m.title}</h3><p>{m.text}</p></Reveal></li>)}
        </ul>
      </div>
    </section>
  )
}

function Trust() {
  return (
    <section id="trust" aria-labelledby="trust-h" className="mk-sec">
      <div className="mk-shell mk-split">
        <div>
          <h2 id="trust-h" className="mk-h2">Built to be <em>trusted</em></h2>
        </div>
        <ul className="mk-rules">
          {TRUST.map(t => <li key={t.title}><Reveal><h3>{t.title}</h3><p>{t.text}</p></Reveal></li>)}
        </ul>
      </div>
    </section>
  )
}

const APP_IMG: Record<string, { src: string; alt: string }> = {
  'Doctor platform': { src: '/site/clinician.webp', alt: 'A doctor in scrubs working at a laptop in a consulting room' },
  'Emergency and referral care': { src: '/site/helicopter.webp', alt: 'A red and white rescue helicopter in flight in front of a cloud-covered mountain' },
}

function Applications() {
  const feature = APPLICATIONS.filter(a => APP_IMG[a.title])
  const rest = APPLICATIONS.filter(a => !APP_IMG[a.title])
  return (
    <section id="applications" aria-labelledby="apps-h" className="mk-sec mk-band">
      <div className="mk-shell">
        <Reveal><h2 id="apps-h" className="mk-h2">Where this <em>goes</em></h2></Reveal>
        <p className="mk-body">Nothing here is live. Each item is a vision or planned.</p>
        <div className="mk-feat">
          {feature.map(a => (
            <Reveal key={a.title} className="mk-feat-item">
              <div className="mk-feat-img"><img src={APP_IMG[a.title].src} alt={APP_IMG[a.title].alt} loading="lazy" decoding="async" /></div>
              <div className="mk-feat-text">
                <h3>{a.title}</h3>
                <p>{a.text}</p>
                <span className={`mk-tag ${a.tag === 'Planned' ? 'planned' : ''}`}>{a.tag}</span>
              </div>
            </Reveal>
          ))}
        </div>
        <ul className="mk-apps">
          {rest.map(a => (
            <li key={a.title}>
              <div><h3>{a.title}</h3><p>{a.text}</p></div>
              <span className={`mk-tag ${a.tag === 'Planned' ? 'planned' : ''}`}>{a.tag}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Vision() {
  return (
    <section id="vision" aria-labelledby="vision-h" className="mk-sec">
      <div className="mk-shell">
        <div className="mk-vision">
          <img src="/site/skyline.webp" alt="An aerial view of a South African city at dusk" loading="lazy" decoding="async" />
          <Reveal className="mk-vision-card">
            <h2 id="vision-h" className="mk-h2">Where this <em>could go</em></h2>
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
    <section id="roadmap" aria-labelledby="today-h" className="mk-sec mk-band">
      <div className="mk-shell">
        <div className="mk-two">
          <Reveal>
            <h2 id="today-h" className="mk-h2">Where we are <em>today</em></h2>
            <p className="mk-body">DEXA is at the architecture-and-proof stage: a production-style gateway design, built and tested against a realistic set of simulated sources. No real facility or patient data is connected yet.</p>
            <p className="mk-body">That is deliberate. A system that will hold trust is proved on simulated data first.</p>
            <ul className="mk-chips" aria-label="Simulated source types">
              {SOURCES_SIMULATED.map(s => <li key={s}>{s}</li>)}
            </ul>
          </Reveal>
          <Reveal delay={60}>
            <h2 className="mk-h2">Roadmap</h2>
            <p className="mk-body">No dates yet. The order is what matters.</p>
            <ol className="mk-road">
              {ROADMAP.map(r => (
                <li key={r.stage}>
                  <h3>{r.stage}</h3>
                  <ul>{r.items.map(it => <li key={it}>{it}</li>)}</ul>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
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
      <div className="mk-shell mk-closing">
        <div>
          <h2 id="contact-h" className="mk-h2">Build it <em>with us.</em></h2>
          <p className="mk-body">DEXA is early. We are looking for people who can help make it real.</p>
          <ul className="mk-asks">
            {LOOKING_FOR.map(l => <li key={l.title}><b>{l.title}</b><span>{l.text}</span></li>)}
          </ul>
          <div className="mk-contact">
            {CONTACT_EMAIL
              ? <a href={`mailto:${CONTACT_EMAIL}`} className="mk-bigcta">Email us</a>
              : <p className="mk-ph">{CONTACT_PLACEHOLDER}</p>}
          </div>
        </div>
        <Layers />
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="mk-footer">
      <div className="mk-shell">
        <div className="mk-foot">
          <div>
            <Logo />
            <p className="mk-foot-slogan">The infrastructure behind better health.</p>
          </div>
          <nav aria-label="Footer">
            <ul>
              {NAV.map(n => <li key={n.href}><a href={n.href} onClick={e => goTo(e, n.href)}>{n.title}</a></li>)}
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
