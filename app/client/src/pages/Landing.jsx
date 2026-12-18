// Public landing page: explains what UniHub is, how to use it and why it helps, before anyone signs in.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
import {
  ArrowRight, Search, Ticket as TicketIcon, QrCode, Navigation, Accessibility, Bell, Users, ScanLine, Download,
  ClipboardCheck, Megaphone, BarChart3, CalendarPlus, Sun, Moon, CheckCircle2, Hourglass, Star, Plus, Keyboard,
  Languages, Type, Contrast, LogIn, Footprints, Building2,
} from 'lucide-react'
import { BrandMark, Plate } from '../components/ui.jsx'
import { ThemePicker } from '../components/AccessibilityPanel.jsx'
import Campus3D from '../components/Campus3D.jsx'
import { get } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import { usePrefs } from '../lib/prefs.jsx'
import { campus } from '../lib/campus.js'
import { fmtTime, fmtDay, dayKey } from '../lib/format.js'
import { CountUp, SplitFlap, Burst, useInView, useReducedMotion, useRevealAll } from '../lib/motion.jsx'

/* ---------- small hooks ---------- */

function useQr(text) {
  const [src, setSrc] = useState(null)
  useEffect(() => {
    let alive = true
    QRCode.toDataURL(text, { margin: 0, width: 240, errorCorrectionLevel: 'M', color: { dark: '#13233F', light: '#FFFFFF' } })
      .then((d) => alive && setSrc(d)).catch(() => {})
    return () => { alive = false }
  }, [text])
  return src
}

/** Steps through phases 0..n on a schedule (ms offsets). Shows the last phase at once with reduced motion. */
function useTimeline(offsets) {
  const reduce = useReducedMotion()
  const [phase, setPhase] = useState(reduce ? offsets.length : 0)
  useEffect(() => {
    if (reduce) { setPhase(offsets.length); return undefined }
    const ids = offsets.map((ms, i) => setTimeout(() => setPhase(i + 1), ms))
    return () => ids.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce])
  return phase
}

function useClock(ms = 1000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

/* ---------- header ---------- */

function LandingNav() {
  const { user } = useAuth()
  const { theme, update, prefs } = usePrefs()
  const [solid, setSolid] = useState(false)
  const bar = useRef(null)

  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight
        const p = max > 0 ? window.scrollY / max : 0
        if (bar.current) bar.current.style.transform = `scaleX(${p})`
        setSolid(window.scrollY > 12)
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [])

  const dark = theme === 'dark'
  return (
    <>
      <div className="lp-progress" ref={bar} aria-hidden="true" />
      <header className={`lp-nav ${solid ? 'is-solid' : ''}`}>
        <div className="lp-wrap lp-nav__inner">
          <Link to="/welcome" className="brand lp-nav__brand" aria-label="UniHub BUKC, top of page" onClick={() => window.scrollTo(0, 0)}>
            <BrandMark size={34} />
            <span className="brand__name">UniHub</span>
          </Link>
          <nav className="lp-nav__links" aria-label="On this page">
            <a href="#how">How it works</a>
            <a href="#campus">Campus</a>
            <a href="#roles">Who it's for</a>
            <a href="#access">Accessibility</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="lp-nav__actions">
            {prefs.contrast !== 'high' && (
              <button type="button" className="icon-btn lp-theme-btn" onClick={() => update({ theme: dark ? 'light' : 'dark' })}
                aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}>
                {dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
              </button>
            )}
            {user ? (
              <Link to="/" className="btn btn--signal btn--sm">Open UniHub <ArrowRight size={16} aria-hidden="true" /></Link>
            ) : (
              <>
                <Link to="/login" className="btn btn--ghost btn--sm lp-nav__signin">Sign in</Link>
                <Link to="/events" className="btn btn--signal btn--sm lp-nav__browse">Browse events</Link>
              </>
            )}
          </div>
        </div>
      </header>
    </>
  )
}

/* ---------- hero ---------- */

function HeroLines() {
  // Transit-map lines that slowly flow behind the hero.
  return (
    <svg className="lp-hero__lines" viewBox="0 0 1200 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path className="lp-line lp-line--gold" d="M-40 520 H260 Q300 520 320 480 L400 320 Q420 280 460 280 H760 Q800 280 820 240 L880 120 Q900 80 940 80 H1260" />
      <path className="lp-line lp-line--teal" d="M-40 160 H180 Q220 160 240 200 L300 320 Q320 360 360 360 H640 Q680 360 700 400 L760 520 Q780 560 820 560 H1260" />
      <path className="lp-line lp-line--blue" d="M520 -40 V140 Q520 180 560 200 L640 240 Q680 260 680 300 V700" />
      {[[260, 520], [460, 280], [760, 280], [940, 80], [240, 200], [640, 360], [820, 560], [520, 140], [680, 300]].map(([x, y], i) => (
        <circle key={i} className="lp-station" cx={x} cy={y} r="9" style={{ animationDelay: `${i * 0.35}s` }} />
      ))}
    </svg>
  )
}

function HeroBoard({ events }) {
  const lang = 'en' // the landing page is written in English
  const now = useClock(1000)
  const rows = (events || []).slice(0, 4)
  const today = dayKey(now.toISOString())
  const time = fmtTime(now.toISOString(), lang)
  const [hm, ampm] = time.split(/\s(?=[ap]m$)/i)
  const [h, m] = (hm || time).split(':')

  return (
    <div className="lp-board" aria-labelledby="lp-board-h">
      <div className="lp-board__head">
        <div>
          <span className="board__live">Live from campus</span>
          <h2 id="lp-board-h" className="lp-board__title">Next at BUKC</h2>
        </div>
        <div className="lp-board__clock num" aria-hidden="true">
          {h}<span className="lp-blink">:</span>{m}{ampm ? <small> {ampm}</small> : null}
        </div>
      </div>
      {events === null ? (
        <div aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton lp-board__skel" />)}</div>
      ) : rows.length === 0 ? (
        <p className="lp-board__empty">No events are scheduled right now. New ones appear here as soon as Student Affairs approves them.</p>
      ) : (
        <ol className="lp-board__rows list-reset">
          {rows.map((e, i) => {
            const full = e.seatsLeft <= 0
            const low = !full && e.seatsLeft <= 5
            return (
              <li key={e.id} className="lp-board__row" style={{ '--i': i }}>
                <span className="lp-board__time">
                  <SplitFlap text={fmtTime(e.startAt, lang)} delay={500 + i * 160} />
                  <small>{dayKey(e.startAt) === today ? 'Today' : fmtDay(e.startAt, lang)}</small>
                </span>
                <span className="lp-board__what">
                  <Link to={`/events/${e.id}`} className="lp-board__event">{e.title}</Link>
                  <Plate venueId={e.venueId} />
                </span>
                <span className={`lp-board__state ${full ? 'is-full' : low ? 'is-low' : ''}`}>
                  {full ? 'Waitlist' : `${e.seatsLeft} seats`}
                </span>
              </li>
            )
          })}
        </ol>
      )}
      <Link to="/events" className="lp-board__all">See every event <ArrowRight size={16} aria-hidden="true" /></Link>
    </div>
  )
}

function Hero({ events }) {
  const { user } = useAuth()
  const [focus,setFocus]=useState('block-a')
  const words = ['Your','campus.']
  const accent = ['Your','way.']
  return (
    <section className="lp-hero" aria-labelledby="lp-title">
      <HeroLines />
      <div className="lp-wrap lp-hero__grid">
        <div className="lp-hero__copy">
          <p className="lp-hero__eyebrow lp-in" style={{ '--d': '0ms' }}>
            <span className="lp-hero__code">BUKC</span> Bahria University Karachi Campus
          </p>
          <h1 id="lp-title" className="lp-hero__title">
            {words.map((w, i) => <span key={i}><span className="lp-word" style={{ '--d': `${120 + i * 70}ms` }}>{w}</span>{' '}</span>)}
            <span className="lp-hero__accent">
              {accent.map((w, i) => <span key={i}><span className="lp-word" style={{ '--d': `${420 + i * 70}ms` }}>{w}</span>{i < accent.length - 1 ? ' ' : ''}</span>)}
            </span>
          </h1>
          <p className="lp-hero__lead lp-in" style={{ '--d': '620ms' }}>
            Find a workshop, reserve your seat and follow a step-free route to the room. Your QR ticket travels with you.
          </p>
          <div className="lp-hero__cta lp-in" style={{ '--d': '760ms' }}>
            <Link to="/events" className="btn btn--signal btn--lg">Browse events <ArrowRight size={18} aria-hidden="true" /></Link>
            {user
              ? <Link to="/" className="btn btn--lg lp-btn-glass">Open my dashboard</Link>
              : <Link to="/signup" className="btn btn--lg lp-btn-glass">Create account</Link>}
          </div>
          <ul className="lp-hero__trust list-reset lp-in" style={{ '--d': '900ms' }}>
            <li><CheckCircle2 size={16} aria-hidden="true" /> Free for BUKC students</li>
            <li><CheckCircle2 size={16} aria-hidden="true" /> Works on any phone</li>
            <li><CheckCircle2 size={16} aria-hidden="true" /> English and اردو</li>
          </ul>
        </div>

        <div className="lp-hero__visual lp-in" style={{ '--d': '300ms' }}>
          <Campus3D destination={focus} onSelect={setFocus} caption={campus.buildings.find(b=>b.id===focus)?.name}/>
          <div className="campus-choices">{[['block-a','Block A'],['library','Library'],['auditorium','Auditorium']].map(([id,name])=><button key={id} aria-pressed={focus===id} onClick={()=>setFocus(id)}>{name}</button>)}
            <Link to={'/map?mode=stepfree&to=bld:'+focus}>Directions</Link></div>
        </div>
      </div>
      <a href="#how" className="lp-scroll-cue" aria-label="Scroll to how it works"><span /></a>
    </section>
  )
}

/* ---------- stats ---------- */

function Stats({ events }) {
  const rooms = campus.places.length
  const items = [
    { v: events ? events.length : 0, label: 'events coming up', icon: CalendarPlus },
    { v: rooms, label: 'rooms, labs and offices mapped', icon: Navigation },
    { v: 6, label: 'event types to filter by', icon: Search },
    { v: 4, label: 'text sizes, plus dark and high-contrast themes', icon: Type },
  ]
  return (
    <section className="lp-stats" aria-label="UniHub in numbers">
      <ul className="lp-wrap lp-stats__grid list-reset">
        {items.map(({ v, label, icon: Icon }, i) => (
          <li key={label} data-reveal style={{ '--d': `${i * 80}ms` }}>
            <Icon size={20} aria-hidden="true" />
            <CountUp value={v} className="lp-stats__v" />
            <span className="lp-stats__k">{label}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ---------- how it works ---------- */

const STEPS = [
  { id: 'find', icon: Search, title: 'Find something worth going to', body: 'Browse the live board, or search by type, department and date. Every event shows how many seats are left.' },
  { id: 'register', icon: TicketIcon, title: 'Register in one tap', body: 'No forms to fill in. If an event is full you join the waitlist and move up automatically when someone cancels.' },
  { id: 'ticket', icon: QrCode, title: 'Show your QR ticket', body: 'Your ticket lives on your phone. The organiser scans it at the door, or types the code if the camera is busy.' },
  { id: 'route', icon: Navigation, title: 'Get there, step-free if you need', body: 'Walking directions to any room, step by step. Step-free routes avoid stairs and warn you about rooms without a lift.' },
]
const STEP_MS = 6000

function ScreenFind() {
  const phase = useTimeline([200, 900, 1700, 2400])
  const query = 'figma'
  const reduce = useReducedMotion()
  const [typed, setTyped] = useState(reduce ? query : '')
  useEffect(() => {
    if (reduce) return undefined
    let i = 0
    const id = setInterval(() => { i += 1; setTyped(query.slice(0, i)); if (i >= query.length) clearInterval(id) }, 140)
    return () => clearInterval(id)
  }, [reduce])
  const list = [
    { t: 'Figma for Beginners', c: 'workshop', s: '9 seats left', keep: true },
    { t: 'Careers in Cloud', c: 'career', s: '24 seats left' },
    { t: 'Debate Society Open Night', c: 'society', s: 'Waitlist' },
  ]
  return (
    <div className="ph-screen">
      <div className="ph-search"><Search size={14} aria-hidden="true" /> <span>{typed}<i className="ph-caret" /></span></div>
      <div className="ph-chips">
        <span className={`ph-chip ${phase >= 2 ? 'is-on' : ''}`}>Workshop</span><span className="ph-chip">Career</span><span className="ph-chip">Society</span>
      </div>
      <div className="ph-list">
        {list.map((e, i) => (
          <div key={e.t} className={`ph-card cat--${e.c} ${phase >= 3 && !e.keep ? 'is-out' : ''} ${phase >= 4 && e.keep ? 'is-hi' : ''}`} style={{ '--i': i }}>
            <span className="ph-date"><b>{12 + i}</b>DEC</span>
            <span className="ph-card__body"><span className="cat">{e.c}</span><strong>{e.t}</strong><small>{e.s}</small></span>
          </div>
        ))}
      </div>
    </div>
  )
}

function ScreenRegister() {
  const phase = useTimeline([900, 1300, 1700])
  const taken = phase >= 2 ? 32 : 31
  return (
    <div className="ph-screen">
      <span className="cat cat--workshop">Workshop</span>
      <strong className="ph-title">Figma for Beginners</strong>
      <span className="ph-meta">Thu 12 Dec · 2:00 pm</span>
      <span className="ph-plate"><Plate venueId="a-lab3" /></span>
      <div className="ph-seats"><span className="num">{40 - taken} seats left</span><span className="ph-bar"><i style={{ width: `${(taken / 40) * 100}%` }} /></span></div>
      <div className="ph-action">
        {phase >= 2 ? (
          <div className="ph-done"><CheckCircle2 size={18} aria-hidden="true" /> You're registered<Burst count={14} /></div>
        ) : (
          <span className={`ph-btn ${phase >= 1 ? 'is-pressed' : ''}`}>Register for this event{phase >= 1 && <i className="ph-ripple" />}</span>
        )}
      </div>
      {phase >= 3 && <span className="ph-toast"><TicketIcon size={14} aria-hidden="true" /> Your ticket is ready</span>}
    </div>
  )
}

function ScreenTicket() {
  const qr = useQr('UH-7KQ4XM')
  const phase = useTimeline([1600, 2300])
  return (
    <div className="ph-screen ph-screen--ticket">
      <div className="ph-ticket">
        <div className="ph-ticket__top"><span className="status status--confirmed">Confirmed</span><strong>Figma for Beginners</strong><small>Computer Lab 3 · 2nd floor</small></div>
        <div className="ph-ticket__stub">
          <span className="ph-qr">{qr && <img src={qr} alt="" />}{phase < 1 && <i className="ph-scanline" />}</span>
          <span className="ph-code">UH-7KQ4XM</span>
        </div>
      </div>
      {phase >= 1 && <div className="ph-checked"><CheckCircle2 size={22} aria-hidden="true" /> Checked in · 1:58 pm</div>}
    </div>
  )
}

function ScreenRoute() {
  const phase = useTimeline([300, 1500])
  return (
    <div className="ph-screen">
      <div className="ph-route-head"><span className="ph-pill"><Accessibility size={13} aria-hidden="true" /> Step-free</span><strong className="num">4 min</strong><small>about 280 m</small></div>
      <svg className="ph-map" viewBox="0 0 220 170" aria-hidden="true">
        <rect width="220" height="170" rx="12" className="ph-map__ground" />
        <rect x="14" y="14" width="70" height="44" rx="6" className="ph-map__bld" /><text x="22" y="32" className="ph-map__code">A</text>
        <rect x="130" y="18" width="76" height="50" rx="6" className="ph-map__bld ph-map__bld--dest" /><text x="138" y="36" className="ph-map__code">B</text>
        <rect x="18" y="104" width="64" height="48" rx="6" className="ph-map__bld" /><text x="26" y="122" className="ph-map__code">L</text>
        <rect x="128" y="108" width="78" height="44" rx="6" className="ph-map__bld" /><text x="136" y="126" className="ph-map__code">AU</text>
        <path d="M30 86 H200 M106 10 V160" className="ph-map__path" />
        <path d="M106 160 V86 H168 V68" className={`ph-map__route ${phase >= 1 ? 'is-on' : ''}`} pathLength="1" />
        <circle cx="106" cy="160" r="6" className="ph-map__start" />
        {phase >= 2 && <g transform="translate(168 64)"><g className="ph-map__pin"><path d="M0 0 C -7 -9 -10 -13 -10 -18 A 10 10 0 1 1 10 -18 C 10 -13 7 -9 0 0 Z" /><circle cy="-18" r="3.5" fill="#fff" /></g></g>}
      </svg>
      <ol className="ph-steps">
        <li className={phase >= 1 ? 'is-in' : ''}><i>1</i> Walk north from the Main Gate</li>
        <li className={phase >= 1 ? 'is-in' : ''} style={{ '--i': 1 }}><i>2</i> Use the ramp, then turn right</li>
        <li className={phase >= 2 ? 'is-in' : ''} style={{ '--i': 2 }}><i>3</i> Take the lift to the 2nd floor</li>
      </ol>
    </div>
  )
}

const SCREENS = { find: ScreenFind, register: ScreenRegister, ticket: ScreenTicket, route: ScreenRoute }

function HowItWorks() {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const wrap = useRef(null)
  const inView = useInView(wrap, { once: false, threshold: 0.35 })
  const reduce = useReducedMotion()
  const auto = inView && !paused && !reduce

  useEffect(() => {
    if (!auto) return undefined
    const id = setTimeout(() => setActive((a) => (a + 1) % STEPS.length), STEP_MS)
    return () => clearTimeout(id)
  }, [auto, active])

  const onKey = (e) => {
    const dir = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const next = (active + dir + STEPS.length) % STEPS.length
    setActive(next)
    document.getElementById(`how-tab-${next}`)?.focus()
  }

  const Screen = SCREENS[STEPS[active].id]
  return (
    <section id="how" className="lp-section" aria-labelledby="how-h">
      <div className="lp-wrap">
        <header className="lp-head" data-reveal>
          <span className="lp-kicker"><span className="lp-kicker__n">01</span> How it works</span>
          <h2 id="how-h">From “what's on?” to “I'm here” in four steps</h2>
          <p>Try the four steps from discovery to arrival.</p>
        </header>

        <div className="lp-how" ref={wrap} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false) }}>
          <div className="lp-how__steps" role="tablist" aria-label="Steps" aria-orientation="vertical" onKeyDown={onKey} data-reveal>
            <span className="lp-how__track" aria-hidden="true"><i style={{ height: `${(active / (STEPS.length - 1)) * 100}%` }} /></span>
            {STEPS.map((s, i) => {
              const Icon = s.icon
              const on = i === active
              return (
                <button key={s.id} id={`how-tab-${i}`} type="button" role="tab" aria-selected={on} aria-controls="how-panel" tabIndex={on ? 0 : -1}
                  className={`lp-how__step ${on ? 'is-on' : ''} ${i < active ? 'is-done' : ''}`} onClick={() => setActive(i)}>
                  <span className="lp-how__dot" aria-hidden="true"><Icon size={18} /></span>
                  <span className="lp-how__text">
                    <span className="lp-how__n">Step {i + 1}</span>
                    <strong>{s.title}</strong>
                    <span className="lp-how__body">{s.body}</span>
                    {on && auto && <span className="lp-how__timer" aria-hidden="true" style={{ animationDuration: `${STEP_MS}ms` }} key={`t${active}`} />}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="lp-phone-wrap" data-reveal style={{ '--d': '120ms' }}>
            <div className="lp-phone" id="how-panel" role="tabpanel" aria-labelledby={`how-tab-${active}`}>
              <div className="lp-phone__notch" aria-hidden="true" />
              <div className="lp-phone__bar" aria-hidden="true"><BrandMark size={18} /> <span>UniHub</span></div>
              <div className="lp-phone__screen" aria-hidden="true" key={active}><Screen /></div>
              <p className="visually-hidden">{STEPS[active].title}. {STEPS[active].body}</p>
            </div>
            <div className="lp-phone__glow" aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- 3D campus ---------- */

function CampusSection({events}) {
  return (
    <section id="campus" className="lp-section lp-section--alt" aria-labelledby="campus-h">
      <div className="lp-wrap lp-campus">
        <div className="lp-campus__copy" data-reveal>
          <span className="lp-kicker"><span className="lp-kicker__n">02</span> Campus</span>
          <h2 id="campus-h">Know the campus before you arrive</h2>
          <p>Explore a sample plan of Bahria University Karachi Campus. Choose where you are going and UniHub draws the way, step-free if you need it.</p>
          <ul className="lp-checks list-reset">
            <li><Navigation size={18} aria-hidden="true" /> Directions to {campus.places.length} rooms, labs and offices</li>
            <li><Accessibility size={18} aria-hidden="true" /> Step-free routes that avoid the Central steps</li>
            <li><Building2 size={18} aria-hidden="true" /> A warning when a room is upstairs with no lift</li>
          </ul>
          <Link to="/map?to=a-lab3&mode=stepfree" className="btn btn--primary">Open the campus map <ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
        <div data-reveal style={{ '--d': '120ms' }}>
          <HeroBoard events={events}/>
        </div>
      </div>
    </section>
  )
}

/* ---------- roles ---------- */

const ROLES = [
  {
    id: 'student', label: 'Students', demo: 'student', demoLabel: 'student',
    title: 'Spend less time searching and more time taking part',
    points: [
      { icon: Search, t: 'Everything in one list', d: 'Workshops, seminars, career talks, sports and society events, with seats left shown up front.' },
      { icon: Hourglass, t: 'A fair waitlist', d: 'If an event is full you keep your place in line and get the seat automatically when someone cancels.' },
      { icon: Bell, t: 'Updates that matter', d: 'A notification when your waitlist place becomes a seat, or when an event moves or is cancelled.' },
      { icon: Star, t: 'Your voice counts', d: 'Rate events afterwards so societies know what to run again.' },
    ],
  },
  {
    id: 'organiser', label: 'Organisers', demo: 'organiser', demoLabel: 'organiser',
    title: 'Run a full event without a spreadsheet',
    points: [
      { icon: CalendarPlus, t: 'Create an event in minutes', d: 'Inline checks catch problems early and a live preview shows how students will see it.' },
      { icon: Users, t: 'Know who is coming', d: 'Attendee list with search and filters, and a one-click CSV download.' },
      { icon: ScanLine, t: 'Fast check-in', d: 'Scan tickets with your phone camera. Green means admit; red explains why not.' },
      { icon: Accessibility, t: 'Accessible by default', d: 'Get a warning when you pick an upstairs room in a building without a lift.' },
    ],
  },
  {
    id: 'admin', label: 'Student Affairs', demo: 'admin', demoLabel: 'Student Affairs',
    title: 'Quality control and a clear view of campus life',
    points: [
      { icon: ClipboardCheck, t: 'Review before publishing', d: 'Approve events, or send them back with a note explaining what to change.' },
      { icon: Megaphone, t: 'Announcements', d: 'Post campus-wide messages straight to everyone’s home screen.' },
      { icon: BarChart3, t: 'Live numbers', d: 'Students, registrations and check-ins at a glance.' },
      { icon: Download, t: 'Usability evidence', d: 'A built-in usability lab records task times, errors and SUS scores, with a CSV export.' },
    ],
  },
]

function Roles() {
  const { user } = useAuth()
  const [active, setActive] = useState(0)
  const role = ROLES[active]
  const onKey = (e) => {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const rtl = document.documentElement.dir === 'rtl' ? -1 : 1
    const next = (active + dir * rtl + ROLES.length) % ROLES.length
    setActive(next)
    document.getElementById(`role-tab-${next}`)?.focus()
  }
  return (
    <section id="roles" className="lp-section" aria-labelledby="roles-h">
      <div className="lp-wrap">
        <header className="lp-head" data-reveal>
          <span className="lp-kicker"><span className="lp-kicker__n">03</span> Who it's for</span>
          <h2 id="roles-h">One app, three ways it helps</h2>
          <p>Each person sees the tools they need, and nothing they don't.</p>
        </header>

        <div className="lp-roles" data-reveal>
          <div className="lp-roles__tabs" role="tablist" aria-label="Choose a role" onKeyDown={onKey}>
            {ROLES.map((r, i) => (
              <button key={r.id} id={`role-tab-${i}`} type="button" role="tab" aria-selected={i === active} aria-controls="role-panel" tabIndex={i === active ? 0 : -1}
                className="lp-roles__tab" onClick={() => setActive(i)}>{r.label}</button>
            ))}
            <span className="lp-roles__ink" aria-hidden="true" style={{ '--i': active }} />
          </div>

          <div id="role-panel" role="tabpanel" aria-labelledby={`role-tab-${active}`} className="lp-roles__panel" key={role.id}>
            <h3 className="lp-roles__title">{role.title}</h3>
            <ul className="lp-roles__grid list-reset">
              {role.points.map(({ icon: Icon, t, d }, i) => (
                <li key={t} className="lp-card" style={{ '--i': i }}>
                  <span className="lp-card__icon"><Icon size={22} aria-hidden="true" /></span>
                  <strong>{t}</strong>
                  <p>{d}</p>
                </li>
              ))}
            </ul>
            {!user && (
              <div className="lp-roles__try">
                <Link to={`/login?demo=${role.demo}`} className="btn btn--primary"><LogIn size={18} aria-hidden="true" /> Try the {role.demoLabel} demo</Link>
                <span>Opens sign-in with the demo account already filled in. No sign-up needed.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- accessibility playground ---------- */

function MiniSwitch({ id, label, hint, icon: Icon, checked, onChange }) {
  return (
    <div className="switch-row lp-switch">
      <span className="lp-switch__label" id={`${id}-l`}>
        <Icon size={18} aria-hidden="true" />
        <span>{label}{hint && <small>{hint}</small>}</span>
      </span>
      <button type="button" role="switch" className="switch" aria-checked={checked} aria-labelledby={`${id}-l`} onClick={() => onChange(!checked)} />
    </div>
  )
}

function AccessSection() {
  const { prefs, update, reset } = usePrefs()
  const sizes = ['Default', 'Large', 'Larger', 'Largest']
  return (
    <section id="access" className="lp-section lp-section--alt" aria-labelledby="access-h">
      <div className="lp-wrap lp-access">
        <div className="lp-access__copy" data-reveal>
          <span className="lp-kicker"><span className="lp-kicker__n">04</span> Accessibility</span>
          <h2 id="access-h">Comfortable for every student. Try it here.</h2>
          <p>These are the real settings. Change them and the whole page updates. Your choice carries over into the app and follows your account to other devices.</p>
          <ul className="lp-checks list-reset">
            <li><Keyboard size={18} aria-hidden="true" /> Full keyboard use, a skip link and visible focus</li>
            <li><Accessibility size={18} aria-hidden="true" /> Step-free routes and warnings about rooms without a lift</li>
            <li><Languages size={18} aria-hidden="true" /> English or Urdu, with right-to-left layout</li>
            <li><Footprints size={18} aria-hidden="true" /> Large touch targets and Reduce motion</li>
          </ul>
        </div>

        <div className="lp-access__panel panel" data-reveal style={{ '--d': '120ms' }} aria-label="Try the display settings" role="group">
          <div className="lp-access__row">
            <span className="field__label" id="lp-size">Text size</span>
            <div className="text-steps" role="group" aria-labelledby="lp-size">
              {sizes.map((n, i) => (
                <button key={n} type="button" aria-pressed={prefs.text === i} onClick={() => update({ text: i })} aria-label={n} style={{ fontSize: `${1 + i * 0.16}rem` }}>A</button>
              ))}
            </div>
          </div>
          <div className="lp-access__row">
            <span className="field__label" id="lp-theme">Theme</span>
            <ThemePicker idPrefix="lp" />
          </div>
          <MiniSwitch id="lp-hc" icon={Contrast} label="High contrast" hint="Black on white with stronger borders" checked={prefs.contrast === 'high'} onChange={(v) => update({ contrast: v ? 'high' : 'normal' })} />
          <MiniSwitch id="lp-dys" icon={Type} label="Dyslexia-friendly font" hint="OpenDyslexic with wider spacing" checked={prefs.font === 'dyslexic'} onChange={(v) => update({ font: v ? 'dyslexic' : 'default' })} />
          <MiniSwitch id="lp-mo" icon={Footprints} label="Reduce motion" hint="Turns off animations" checked={prefs.motion === 'reduce'} onChange={(v) => update({ motion: v ? 'reduce' : 'auto' })} />
          <div className="lp-access__preview" aria-hidden="true">
            <span className="cat cat--workshop">Workshop</span>
            <strong>Intro to React</strong>
            <span>Computer Lab 3, 2nd floor · 2:00 pm</span>
          </div>
          <button type="button" className="link-btn" onClick={reset}>Reset to defaults</button>
        </div>
      </div>
    </section>
  )
}

/* ---------- FAQ ---------- */

const FAQ = [
  ['Do I need an account to look around?', 'No. Anyone can browse events and use the campus map. You only need to sign in with your university email to register, get tickets and receive notifications.'],
  ['What happens when an event is full?', 'Tap “Join the waitlist”. You see your position, and if someone cancels, the seat goes to the first person in line automatically. We send you a notification when it happens.'],
  ['How do I show my ticket at the door?', 'Open My tickets and tap the event. The organiser scans the QR code. If the camera cannot read it, they can type the short code printed under it.'],
  ['I use a wheelchair. Can UniHub help me get to the room?', 'Yes. On the campus map choose “Step-free route”. It avoids stairs, and tells you if a room is upstairs in a building without a lift so you can contact Student Affairs in advance.'],
  ['Can I make the text bigger or use dark mode?', 'Yes. Press the Aa button at the top of any screen to change text size, theme, contrast, font, motion and language. Your settings are saved to your profile.'],
  ['I run a society. How do I publish an event?', 'Sign in with an organiser account and choose Create event. Student Affairs reviews it, usually within a day, and you get a notification when it goes live.'],
]

function Faq() {
  const [open, setOpen] = useState(0)
  return (
    <section id="faq" className="lp-section" aria-labelledby="faq-h">
      <div className="lp-wrap lp-faq">
        <header className="lp-head" data-reveal>
          <span className="lp-kicker"><span className="lp-kicker__n">05</span> Questions</span>
          <h2 id="faq-h">Good to know</h2>
          <p>Still unsure? Press the Help button (?) inside the app for a guided tour.</p>
        </header>
        <div className="lp-faq__list" data-reveal>
          {FAQ.map(([q, a], i) => {
            const isOpen = open === i
            return (
              <div key={q} className={`lp-faq__item ${isOpen ? 'is-open' : ''}`}>
                <h3>
                  <button type="button" id={`faq-q-${i}`} aria-expanded={isOpen} aria-controls={`faq-a-${i}`} onClick={() => setOpen(isOpen ? -1 : i)}>
                    <span>{q}</span>
                    <Plus size={20} aria-hidden="true" className="lp-faq__icon" />
                  </button>
                </h3>
                <div className="lp-faq__a" id={`faq-a-${i}`} role="region" aria-labelledby={`faq-q-${i}`}>
                  <div><p>{a}</p></div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ---------- closing ---------- */

function FinalCta() {
  const { user } = useAuth()
  return (
    <section className="lp-final" aria-labelledby="final-h">
      <div className="lp-wrap lp-final__inner" data-reveal>
        <h2 id="final-h">Your next workshop is one tap away.</h2>
        <p>See what is on this week, or sign in to keep your tickets in one place.</p>
        <div className="lp-hero__cta">
          <Link to="/events" className="btn btn--signal btn--lg">Browse events <ArrowRight size={18} aria-hidden="true" /></Link>
          {user
            ? <Link to="/" className="btn btn--lg lp-btn-glass">Open my dashboard</Link>
            : <Link to="/login" className="btn btn--lg lp-btn-glass">Sign in</Link>}
        </div>
        {!user && <p className="lp-final__demo">Trying it out? The sign-in page has one-click demo accounts for a student, an organiser and Student Affairs.</p>}
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="lp-footer">
      <div className="lp-wrap lp-footer__inner">
        <div className="lp-footer__brand">
          <span className="brand"><BrandMark size={30} /><span className="brand__name">UniHub</span></span>
          <p>Every event on campus, and the way to get there.</p>
        </div>
        <nav aria-label="Footer" className="lp-footer__links">
          <Link to="/events">Events</Link>
          <Link to="/map">Campus map</Link>
          <Link to="/login">Sign in</Link>
          <Link to="/signup">Create account</Link>
        </nav>
        <p className="lp-footer__credit">HCI Lab semester project (SEL-320, BS CS-6B), Bahria University Karachi Campus. Built by Muhammad Hamza, Abdullah and Rahoul Kumar.</p>
      </div>
    </footer>
  )
}

export default function Landing() {
  const rootRef = useRef(null)
  const [events, setEvents] = useState(null)

  useEffect(() => {
    document.title = 'UniHub BUKC: campus events and wayfinding'
    get('/events').then((d) => setEvents(d.events)).catch(() => setEvents([]))
    return () => { document.title = 'UniHub BUKC' }
  }, [])
  useRevealAll(rootRef, [])

  const skip = useCallback((e) => { e.preventDefault(); document.getElementById('lp-main')?.focus() }, [])
  const memoEvents = useMemo(() => events, [events])

  return (
    <div className="lp" ref={rootRef} dir="ltr" lang="en">
      <a href="#lp-main" className="skip-link" onClick={skip}>Skip to main content</a>
      <LandingNav />
      <main id="lp-main" tabIndex={-1}>
        <Hero events={memoEvents} />
        <Stats events={memoEvents} />
        <HowItWorks />
        <CampusSection events={memoEvents}/>
        <Roles />
        <AccessSection />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  )
}
