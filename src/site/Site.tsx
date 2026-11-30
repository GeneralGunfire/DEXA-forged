import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import './site.css'
import { ROADMAP } from '../data/roadmap'
import { CONTACT_EMAIL, HERO_FRAMES, NAV, PRINCIPLES, PROBLEM, STEPS, WHAT, WHO } from './content'

/** Fades a block in once it scrolls into view. Visible by default, so it is safe without JS or with reduced motion. */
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

function Logo({ className = '' }: { className?: string }) {
  return <img src="/site/dexa-logo.webp" alt="DEXA" width={640} height={135} className={`mk-logo ${className}`} />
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
          <Link to="/login" className="mk-btn mk-btn-primary">Forged login</Link>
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
          </div>
        )}
      </div>
    </header>
  )
}

function Hero() {
  return (
    <section className="mk-hero" id="top">
      <div className="mk-wrap mk-hero-text">
        <p className="mk-eyebrow">The infrastructure behind better health.</p>
        <h1>One consented view of a patient, across systems that stay separate.</h1>
        <p className="mk-lead">DEXA is a gateway that connects independently owned health systems in South Africa and gives authorised people a consolidated view, with the patient’s consent, without keeping a central copy.</p>
        <div className="mk-cta">
          <a href="#what" className="mk-btn mk-btn-primary">See what DEXA does</a>
          <a href="#how" className="mk-btn mk-btn-outline">How it works</a>
        </div>
        <p className="mk-status" role="note">
          <strong>Early stage.</strong> DEXA is built and tested against simulated sources. It is not connected to any real facility or real patient data.
        </p>
      </div>
      <div className="mk-frames">
        {HERO_FRAMES.map(f => (
          <div key={f.src + f.className} className={`mk-frame ${f.className}`}>
            <img src={f.src} alt={f.alt} loading={f.priority ? 'eager' : 'lazy'} decoding="async" {...(f.priority ? { fetchpriority: 'high' } : {})} style={{ objectPosition: f.position }} />
          </div>
        ))}
      </div>
    </section>
  )
}

function Problem() {
  return (
    <section id="problem" aria-labelledby="problem-h" className="mk-sec mk-border">
      <div className="mk-wrap mk-split">
        <div className="mk-sticky">
          <p className="mk-kicker">The problem</p>
          <h2 id="problem-h">South African health records sit in separate, unconnected systems.</h2>
          <p className="mk-muted">The care a person receives is spread across many providers. Their records are not.</p>
        </div>
        <ol className="mk-list">
          {PROBLEM.map(p => (
            <li key={p.n}>
              <Reveal className="mk-row">
                <span className="mk-num">{p.n}</span>
                <div><h3>{p.title}</h3><p className="mk-muted">{p.text}</p></div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function What() {
  return (
    <section id="what" aria-labelledby="what-h" className="mk-sec mk-band">
      <div className="mk-wrap">
        <p className="mk-kicker">What DEXA does</p>
        <h2 id="what-h" className="mk-narrow">A gateway that joins systems up without taking them over.</h2>
        <div className="mk-cards">
          {WHAT.map((w, i) => (
            <Reveal key={w.title} delay={i * 70} className="mk-card">
              <h3>{w.title}</h3>
              <p className="mk-muted">{w.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

function How() {
  return (
    <section id="how" aria-labelledby="how-h" className="mk-sec">
      <div className="mk-wrap">
        <p className="mk-kicker">How it works</p>
        <h2 id="how-h" className="mk-narrow">Four steps, each one visible.</h2>
        <ol className="mk-steps">
          {STEPS.map((s, i) => (
            <li key={s.n}>
              <Reveal delay={i * 70}>
                <span className="mk-dot" aria-hidden="true" />
                <p className="mk-num">{s.n}</p>
                <h3>{s.title}</h3>
                <p className="mk-muted">{s.text}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Principles() {
  return (
    <section id="principles" aria-labelledby="principles-h" className="mk-sec mk-border">
      <div className="mk-wrap mk-split">
        <div>
          <p className="mk-kicker">Principles</p>
          <h2 id="principles-h">How DEXA is designed to be trusted.</h2>
        </div>
        <dl className="mk-dl">
          {PRINCIPLES.map(p => (
            <Reveal key={p.title} className="mk-dl-item">
              <dt>{p.title}</dt>
              <dd className="mk-muted">{p.text}</dd>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  )
}

function Who() {
  return (
    <section id="who" aria-labelledby="who-h" className="mk-sec mk-band">
      <div className="mk-wrap">
        <p className="mk-kicker">Who it is for</p>
        <h2 id="who-h" className="mk-narrow">Doctors first, then patients, then government analytics.</h2>
        <ol className="mk-who">
          {WHO.map((w, i) => (
            <li key={w.title}>
              <Reveal delay={i * 70} className="mk-who-card">
                <div className="mk-who-img"><img src={w.image} alt={w.alt} loading="lazy" decoding="async" style={{ objectPosition: w.position }} /></div>
                <p className="mk-num">Priority {w.n}</p>
                <h3>{w.title}</h3>
                <p className="mk-muted">{w.text}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Roadmap() {
  return (
    <section id="roadmap" aria-labelledby="roadmap-h" className="mk-sec">
      <div className="mk-wrap mk-split">
        <div className="mk-sticky">
          <p className="mk-kicker">Roadmap</p>
          <h2 id="roadmap-h">What is being built, in order.</h2>
          <p className="mk-muted">Plans, not promises. Dates are not given, and the order may change.</p>
        </div>
        <ol className="mk-list">
          {ROADMAP.map((r, i) => (
            <li key={r.title}>
              <Reveal className="mk-row">
                <span className="mk-num">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h3>{r.title} <span className={`mk-tag ${r.status === 'In progress' ? 'on' : ''}`}>{r.status}</span></h3>
                  <p className="mk-muted">{r.text}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Involved() {
  return (
    <section id="contact" aria-labelledby="contact-h" className="mk-sec mk-band">
      <div className="mk-wrap mk-involved">
        <div>
          <p className="mk-kicker">Get involved</p>
          <h2 id="contact-h">Interested in the work?</h2>
          <p className="mk-muted mk-narrow">DEXA is at an early stage. If you work in healthcare, health information or public health and want to follow or shape what is built, we would like to hear from you.</p>
        </div>
        <div className="mk-cta">
          {CONTACT_EMAIL && <a href={`mailto:${CONTACT_EMAIL}`} className="mk-btn mk-btn-primary">Email us</a>}
          <Link to="/login" className={`mk-btn ${CONTACT_EMAIL ? 'mk-btn-outline' : 'mk-btn-primary'}`}>Forged login</Link>
        </div>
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
          <p className="mk-muted mk-foot-slogan">The infrastructure behind better health.</p>
        </div>
        <nav aria-label="Footer">
          <p className="mk-kicker">Explore</p>
          <ul>
            {NAV.map(n => <li key={n.href}><a href={n.href}>{n.title}</a></li>)}
            <li><Link to="/login">Forged login</Link></li>
          </ul>
        </nav>
      </div>
      <div className="mk-foot-base">
        <div className="mk-wrap mk-foot-base-in">
          <p>DEXA is built and tested against simulated sources. It is not connected to real facilities or real patient data.</p>
          <a href="#top">Back to top ↑</a>
        </div>
      </div>
    </footer>
  )
}

export default function Site() {
  // The Forged app locks the page height for its own layout; the public site needs normal scrolling.
  useEffect(() => {
    document.documentElement.classList.add('mk-page')
    document.title = 'DEXA: The infrastructure behind better health'
    const meta = document.createElement('meta')
    meta.name = 'description'
    meta.content = 'DEXA is a gateway that connects independently owned South African health systems and gives a consolidated, consented view, without a central copy. Built and tested against simulated sources.'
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
        <What />
        <How />
        <Principles />
        <Who />
        <Roadmap />
        <Involved />
      </main>
      <Footer />
    </div>
  )
}
