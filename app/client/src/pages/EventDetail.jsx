import {Poster,SaveEvent} from '../components/Studio.jsx'
import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { CalendarDays, Clock, Navigation, Ticket as TicketIcon, UserRound, Mic, CheckCircle2, Hourglass, Star, CalendarX2 } from 'lucide-react'
import { BackLink, CategoryTag, ConfirmDialog, EmptyState, PageLoading, Plate, SeatMeter, StatusPill } from '../components/ui.jsx'
import { get, post, del } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import { usePrefs } from '../lib/prefs.jsx'
import { useToast } from '../lib/toast.jsx'
import { emitSignal, emitUxError } from '../lib/lab.jsx'
import { Burst } from '../lib/motion.jsx'
import { fmtLongDay, fmtTime, durationLabel, floorLabel, startsIn } from '../lib/format.js'

function Feedback({ event, onDone }) {
  const toast = useToast()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    if (!rating) { setError('Choose a rating from 1 to 5 stars.'); emitUxError('rating'); return }
    setBusy(true)
    try {
      await post(`/events/${event.id}/feedback`, { rating, comment })
      toast.show('Thanks, your rating was sent to the organiser.')
      onDone()
    } catch (err) { toast.show(err.message, { tone: 'error' }) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="feedback" noValidate>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontWeight: 700, marginBottom: 6 }}>How was it?</legend>
        <div className="stars" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} className={n <= rating ? 'is-on' : ''} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => { setRating(n); setError('') }}>
              <Star size={30} fill={n <= rating ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
          ))}
        </div>
      </fieldset>
      {error && <p className="field__error" role="alert">{error}</p>}
      <div className="field" style={{ marginTop: 8 }}>
        <label htmlFor="fb-comment">Comment <span style={{ fontWeight: 400, color: 'var(--ink-3)' }}>(optional)</span></label>
        <textarea id="fb-comment" className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} />
      </div>
      <button className="btn btn--primary btn--block" disabled={busy} style={{ marginTop: 12 }}>Send rating</button>
    </form>
  )
}

function ActionPanel({ event, onChange }) {
  const { user } = useAuth()
  const { t } = usePrefs()
  const toast = useToast()
  const loc = useLocation()
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [justRegistered, setJustRegistered] = useState(false)
  const my = event.my && event.my.status !== 'cancelled' ? event.my : null
  const ended = new Date(event.endAt) < new Date()
  const started = new Date(event.startAt) < new Date()
  const full = event.seatsLeft <= 0

  const [clash,setClash]=useState(null)
  useEffect(()=>{
    let live=true
    setClash(null)
    if(user && !my && !ended && !full) get('/me/registrations').then(d=>{
      if(live)setClash(d.registrations.find(r=>r.status==='confirmed' && String(r.event.id)!==String(event.id) && new Date(r.event.startAt)<new Date(event.endAt) && new Date(r.event.endAt)>new Date(event.startAt))?.event)
    }).catch(()=>{})
    return ()=>{live=false}
  },[user,event.id,event.my,full])
  const register = async () => {
    setBusy(true)
    try {
      const d = await post(`/events/${event.id}/register`)
      onChange(d.event)
      setJustRegistered(true)
      emitSignal('registered', { event: d.event })
      window.dispatchEvent(new Event('uh:refresh-notifications'))
      if (d.event.my?.status === 'waitlisted') toast.show(`You're number ${d.event.my.waitlistPosition} on the waitlist. We'll notify you if a seat opens.`, { tone: 'info' })
      else toast.show(`Registered for ${event.title}. Your ticket is ready.`)
    } catch (err) { toast.show(err.message, { tone: 'error' }) } finally { setBusy(false) }
  }

  const cancel = async () => {
    setBusy(true)
    try {
      const d = await del(`/events/${event.id}/register`)
      onChange(d.event)
      setConfirm(false)
      setJustRegistered(false)
      toast.show(my?.status === 'waitlisted' ? 'You left the waitlist.' : 'Registration cancelled. Your seat was released.', {
        tone: 'info',
        action: d.event.seatsLeft > 0 ? { label: 'Undo', onClick: register } : undefined,
      })
    } catch (err) { toast.show(err.message, { tone: 'error' }) } finally { setBusy(false) }
  }

  let body
  if (ended) {
    if (my && (my.status === 'attended' || my.status === 'confirmed') && !my.hasFeedback) {
      body = (<><p className="action__lead">This event has ended. Your rating helps the organiser plan the next one.</p><Feedback event={event} onDone={() => onChange({ ...event, my: { ...my, hasFeedback: true } })} /></>)
    } else if (my?.hasFeedback) {
      body = <p className="action__lead"><CheckCircle2 size={18} aria-hidden="true" style={{ display: 'inline', verticalAlign: '-3px', color: 'var(--route)' }} /> You rated this event. Thank you.</p>
    } else {
      body = <p className="action__lead">This event has ended.</p>
    }
  } else if (!user) {
    body = (
      <>
        <p className="action__lead">Sign in with your university email to register.</p>
        <Link to={`/login?next=${encodeURIComponent(loc.pathname)}`} className="btn btn--primary btn--lg btn--block">{t('signIn')} to register</Link>
      </>
    )
  } else if (my?.status === 'confirmed' || my?.status === 'attended') {
    body = (
      <>
        <div className={`action__done ${justRegistered ? 'is-new' : ''}`}>
          <CheckCircle2 size={26} aria-hidden="true" />
          {justRegistered && <Burst />}
          <div><strong>You're registered</strong><p>Ticket {my.ticketCode}. Show the QR code at the entrance.</p></div>
        </div>
        <Link to={`/tickets/${event.id}`} className="btn btn--primary btn--lg btn--block"><TicketIcon size={20} aria-hidden="true" /> {t('viewTicket')}</Link>
        {!started && <button type="button" className="btn btn--danger btn--block" onClick={() => setConfirm(true)}>{t('cancelRegistration')}</button>}
      </>
    )
  } else if (my?.status === 'waitlisted') {
    body = (
      <>
        <div className="action__done action__done--wait">
          <Hourglass size={24} aria-hidden="true" />
          <div><strong>You're number {my.waitlistPosition} on the waitlist</strong><p>If someone cancels, you get their seat automatically and we send you a notification.</p></div>
        </div>
        <button type="button" className="btn btn--danger btn--block" onClick={() => setConfirm(true)}>{t('leaveWaitlist')}</button>
      </>
    )
  } else if (full) {
    body = (
      <>
        <p className="action__lead">All {event.capacity} seats are taken. {event.waitlistCount > 0 ? `${event.waitlistCount} ${event.waitlistCount === 1 ? 'person is' : 'people are'} waiting.` : 'Nobody is waiting yet.'}</p>
        <button type="button" className="btn btn--signal btn--lg btn--block" onClick={register} disabled={busy}>{busy && <span className="spinner" aria-hidden="true" />} {t('joinWaitlist')}</button>
      </>
    )
  } else {
    body = (
      <>
        {clash&&<div className="notice notice--alert" role="alert"><div><strong>Schedule conflict</strong><p>{clash.title} overlaps by {Math.ceil((Math.min(Date.parse(event.endAt),Date.parse(clash.endAt))-Math.max(Date.parse(event.startAt),Date.parse(clash.startAt)))/60000)} minutes.</p><Link to="/tickets">Review my tickets</Link></div></div>}
        <p className="action__lead">Free for BUKC students. You'll get a QR ticket straight away.</p>
        <button type="button" className="btn btn--signal btn--lg btn--block" onClick={register} disabled={busy}>{busy && <span className="spinner" aria-hidden="true" />} {clash?'Register anyway':t('registerNow')}</button>
      </>
    )
  }

  return (
    <div className="action panel">
      <SeatMeter event={event} />
      {body}
      <ConfirmDialog open={confirm} busy={busy} onClose={() => setConfirm(false)} onConfirm={cancel}
        title={my?.status === 'waitlisted' ? 'Leave the waitlist?' : 'Cancel your registration?'}
        confirmLabel={my?.status === 'waitlisted' ? t('leaveWaitlist') : t('cancelRegistration')}>
        <p>{my?.status === 'waitlisted' ? 'You will lose your place in line.' : 'Your seat goes to the next person on the waitlist. You can register again later if seats are still free.'}</p>
      </ConfirmDialog>
    </div>
  )
}

export default function EventDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const { lang, t } = usePrefs()
  const [event, setEvent] = useState(null)
  const [error, setError] = useState(null)

  const load = useCallback(() => {
    get(`/events/${id}`).then((d) => setEvent(d.event)).catch((err) => setError(err))
  }, [id])
  useEffect(() => { load() }, [load, user])

  if (error) return <EmptyState icon={CalendarX2} title="We couldn't find that event" action={<Link to="/events" className="btn btn--primary">{t('seeAllEvents')}</Link>}>{error.message}</EmptyState>
  if (!event) return <PageLoading />

  return (
    <article>
      <BackLink to="/events">{t('navEvents')}</BackLink>
      <div className="detail-grid">
        <div className="detail-main">
          <Poster event={event}/><header className="detail-head"><SaveEvent event={event}/>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <CategoryTag category={event.category} />
              <span style={{ color: 'var(--ink-3)', fontSize: 'var(--t-sm)' }}>{event.department}</span>
              {event.status !== 'published' && <StatusPill status={event.status} />}
            </div>
            <h1 className="detail-head__title">{event.title}</h1>
            {event.summary && <p className="detail-head__summary">{event.summary}</p>}
          </header>

          <dl className="facts">
            <div className="fact"><CalendarDays aria-hidden="true" /><div><dt>Date</dt><dd>{fmtLongDay(event.startAt, lang)}</dd></div></div>
            <div className="fact"><Clock aria-hidden="true" /><div><dt>Time</dt><dd className="num">{fmtTime(event.startAt, lang)} to {fmtTime(event.endAt, lang)} <span className="fact__sub">({durationLabel(event.startAt, event.endAt)}, {startsIn(event.startAt, event.endAt).toLowerCase()})</span></dd></div></div>
            {event.speaker && <div className="fact"><Mic aria-hidden="true" /><div><dt>Speaker</dt><dd>{event.speaker}</dd></div></div>}
            <div className="fact"><UserRound aria-hidden="true" /><div><dt>Organised by</dt><dd>{event.organiser?.name}</dd></div></div>
          </dl>

          <section className="venue-card" aria-labelledby="venue-h">
            <div>
              <h2 id="venue-h" className="visually-hidden">Venue</h2>
              <Plate venueId={event.venueId} size="lg" />
              <p style={{ marginTop: 10, color: 'var(--ink-2)' }}>{event.buildingName}, {floorLabel(event.floor).toLowerCase()}</p>
            </div>
            <Link to={`/map?to=${event.venueId}`} className="btn btn--route"><Navigation size={18} aria-hidden="true" /> {t('showWay')}</Link>
          </section>
        </div>

        <div className="action-col">
          <ActionPanel event={event} onChange={setEvent} />
        </div>

        <div className="detail-about">
          <section className="prose" aria-labelledby="about-h">
            <h2 id="about-h">About this event</h2>
            {(event.description || '').split(/\n+/).map((para, i) => <p key={i}>{para}</p>)}
            {event.rating?.count > 0 && <p className="rating-line"><Star size={16} fill="currentColor" aria-hidden="true" /> Rated {event.rating.average.toFixed(1)} out of 5 by {event.rating.count} attendees</p>}
          </section>
        </div>
      </div>
    </article>
  )
}
