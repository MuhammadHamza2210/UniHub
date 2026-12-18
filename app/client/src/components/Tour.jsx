// First-run guided tour: a spotlight moves between the main controls with a short explanation of each.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { BrandMark } from './ui.jsx'
import { useAuth, isAdmin, isOrganiser } from '../lib/auth.jsx'
import { useLab } from '../lib/lab.jsx'

const EVENT = 'uh:tour'
const keyFor = (user) => `uh_tour_done:${user ? user.id : 'guest'}`

/** Start the tour from anywhere (help menu, profile page). */
export function startTour() {
  window.dispatchEvent(new Event(EVENT))
}

function buildSteps(user) {
  const first = user?.name?.split(/\s+/)[0]
  const steps = [
    {
      id: 'welcome',
      title: first ? `Welcome to UniHub, ${first}` : 'Welcome to UniHub',
      body: 'Here is a 30-second tour of the main screens. You can skip it now and replay it any time from the Help button.',
    },
    { id: 'events', target: 'events', title: 'Find events', body: 'Workshops, talks, career sessions and society events. Filter by type, department or date, then register in one tap. If an event is full, you join the waitlist automatically.' },
    { id: 'map', target: 'map', title: 'Find your way', body: 'Search any room, lab or office and get walking directions. Choose “Step-free route” to avoid stairs.' },
    { id: 'tickets', target: 'tickets', title: 'Your tickets', body: 'Each registration gives you a QR ticket. Show it at the door. Your waitlist places are kept here too.' },
  ]
  if (isOrganiser(user)) steps.push({ id: 'organiser', target: 'organiser', title: 'Organiser tools', body: 'Create events, see who has registered, download the list and check people in with your phone camera.' })
  if (isAdmin(user)) steps.push({ id: 'review', target: 'review', title: 'Review events', body: 'New events wait here until you approve them or ask the organiser for changes. You can also post announcements.' })
  if (user) steps.push({ id: 'bell', target: 'bell', title: 'Notifications', body: 'We tell you here when a waitlist place turns into a seat, when an event changes, or when your event is published.' })
  steps.push(
    { id: 'a11y', target: 'a11y', title: 'Make it comfortable', body: 'Change the text size, switch to dark mode or high contrast, use a dyslexia-friendly font, or read UniHub in Urdu.' },
    { id: 'help', target: 'help', title: 'Help is always here', body: 'Replay this tour or read how UniHub works from the Help button. That is everything. Enjoy campus!' },
  )
  return steps
}

function visibleTarget(name) {
  if (!name) return null
  return [...document.querySelectorAll(`[data-tour="${name}"]`)].find((el) => el.getClientRects().length > 0) || null
}

const PAD = 6
const GAP = 14

export default function Tour() {
  const { user, ready } = useAuth()
  const { lab } = useLab()
  const loc = useLocation()
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)
  const [spot, setSpot] = useState(null)
  const [cardPos, setCardPos] = useState(null)
  const cardRef = useRef(null)
  const lastFocus = useRef(null)
  const labRef = useRef(lab)
  labRef.current = lab
  const pathRef = useRef(loc.pathname)
  pathRef.current = loc.pathname

  const allSteps = useMemo(() => buildSteps(user), [user])
  // Skip steps whose control is hidden at this screen size (for example organiser links on a phone).
  const steps = useMemo(() => (open ? allSteps.filter((s) => !s.target || visibleTarget(s.target)) : allSteps), [allSteps, open])
  const step = steps[Math.min(index, steps.length - 1)]

  const begin = useCallback(() => {
    if (labRef.current) return
    lastFocus.current = document.activeElement
    setIndex(0)
    setOpen(true)
  }, [])

  const finish = useCallback(() => {
    setOpen(false)
    setSpot(null)
    try { localStorage.setItem(keyFor(user), '1') } catch { /* ignore */ }
    setTimeout(() => lastFocus.current?.focus?.(), 0)
  }, [user])

  // Replay on request.
  useEffect(() => {
    window.addEventListener(EVENT, begin)
    return () => window.removeEventListener(EVENT, begin)
  }, [begin])

  // First visit after signing in: start automatically, but never during a usability-lab session.
  useEffect(() => {
    if (!ready || !user) return undefined
    let done = false
    try { done = localStorage.getItem(keyFor(user)) === '1' } catch { done = true }
    if (done) return undefined
    const id = setTimeout(() => {
      if (!labRef.current && !pathRef.current.startsWith('/lab')) begin()
    }, 900)
    return () => clearTimeout(id)
  }, [ready, user, begin])

  useEffect(() => { if (lab && open) setOpen(false) }, [lab, open])

  // Measure the highlighted control and place the card next to it.
  const place = useCallback(() => {
    if (!open || !step) return
    const el = visibleTarget(step.target)
    const card = cardRef.current
    const vw = window.innerWidth
    const vh = window.innerHeight
    const cw = card?.offsetWidth || 340
    const ch = card?.offsetHeight || 220
    if (!el) {
      setSpot(null)
      setCardPos({ left: Math.max(16, (vw - cw) / 2), top: Math.max(16, (vh - ch) / 2) })
      return
    }
    const r = el.getBoundingClientRect()
    const s = { left: r.left - PAD, top: r.top - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 }
    setSpot(s)
    const clampX = (x) => Math.min(Math.max(16, x), vw - cw - 16)
    const clampY = (y) => Math.min(Math.max(16, y), vh - ch - 16)
    let pos
    if (s.left + s.width + GAP + cw <= vw - 16 && s.left < vw / 3) pos = { left: s.left + s.width + GAP, top: clampY(s.top + s.height / 2 - ch / 2), side: 'right' }
    else if (s.top + s.height + GAP + ch <= vh - 16) pos = { left: clampX(s.left + s.width / 2 - cw / 2), top: s.top + s.height + GAP, side: 'below' }
    else pos = { left: clampX(s.left + s.width / 2 - cw / 2), top: Math.max(16, s.top - GAP - ch), side: 'above' }
    setCardPos(pos)
  }, [open, step])

  useLayoutEffect(() => { place() }, [place, index])
  useEffect(() => {
    if (!open) return undefined
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open, place])

  // Keyboard: Esc skips, arrows move, Tab stays inside the card.
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); finish() }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setIndex((i) => Math.min(i + 1, steps.length - 1)) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)) }
      else if (e.key === 'Tab' && cardRef.current) {
        const items = cardRef.current.querySelectorAll('button')
        const firstEl = items[0]
        const lastEl = items[items.length - 1]
        if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus() }
        else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus() }
        else if (!cardRef.current.contains(document.activeElement)) { e.preventDefault(); firstEl.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, finish, steps.length])

  useEffect(() => {
    if (open) cardRef.current?.querySelector('.tour__next')?.focus({ preventScroll: true })
  }, [open, index])

  if (!open || !step) return null
  const last = index >= steps.length - 1

  return (
    <div className="tour" role="presentation">
      <div className={`tour__spot ${spot ? '' : 'tour__spot--none'}`} style={spot || undefined} aria-hidden="true" />
      <div
        ref={cardRef}
        className={`tour__card tour__card--${cardPos?.side || 'center'}`}
        style={cardPos ? { left: cardPos.left, top: cardPos.top } : { visibility: 'hidden' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        key={step.id}
      >
        <div className="tour__top">
          {step.id === 'welcome' ? <BrandMark size={34} /> : <span className="tour__count num">{index + 1} / {steps.length}</span>}
          <button type="button" className="tour__skip" onClick={finish} aria-label="Close the tour"><X size={18} aria-hidden="true" /></button>
        </div>
        <h2 id="tour-title" className="tour__title">{step.title}</h2>
        <p id="tour-body" className="tour__body">{step.body}</p>
        <div className="tour__dots" aria-hidden="true">
          {steps.map((s, i) => <span key={s.id} className={i === index ? 'is-on' : i < index ? 'is-done' : ''} />)}
        </div>
        <div className="tour__actions">
          {index === 0
            ? <button type="button" className="btn btn--ghost btn--sm" onClick={finish}>Skip tour</button>
            : <button type="button" className="btn btn--ghost btn--sm" onClick={() => setIndex((i) => i - 1)}><ArrowLeft size={16} aria-hidden="true" className="flip-rtl" /> Back</button>}
          <button type="button" className="btn btn--signal btn--sm tour__next" onClick={() => (last ? finish() : setIndex((i) => i + 1))}>
            {last ? <><Check size={16} aria-hidden="true" /> Done</> : index === 0 ? <>Start the tour <ArrowRight size={16} aria-hidden="true" className="flip-rtl" /></> : <>Next <ArrowRight size={16} aria-hidden="true" className="flip-rtl" /></>}
          </button>
        </div>
        <p className="visually-hidden" aria-live="polite">Step {index + 1} of {steps.length}: {step.title}</p>
      </div>
    </div>
  )
}
