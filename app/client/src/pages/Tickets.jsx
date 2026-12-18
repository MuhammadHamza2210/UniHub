import { useRef, useEffect, useMemo, useState } from 'react'
import { useNavigate, Link, useParams } from 'react-router-dom'
import { Ticket as TicketIcon, Navigation, Info, LogIn } from 'lucide-react'
import Ticket from '../components/Ticket.jsx'
import { BackLink, DateBox, EmptyState, PageHead, PageLoading, Plate, StatusPill } from '../components/ui.jsx'
import { get } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import { usePrefs } from '../lib/prefs.jsx'
import { fmtTime, startsIn, fmtLongDay } from '../lib/format.js'
import { emitSignal } from '../lib/lab.jsx'

function SignInFirst() {
  const { t } = usePrefs()
  return (
    <EmptyState icon={LogIn} title="Sign in to see your tickets" action={<Link to="/login?next=/tickets" className="btn btn--primary">{t('signIn')}</Link>}>
      Your tickets and waitlist places are saved to your account.
    </EmptyState>
  )
}

function useRegistrations() {
  const { user } = useAuth()
  const [regs, setRegs] = useState(null)
  useEffect(() => {
    if (!user) return
    get('/me/registrations').then((d) => setRegs(d.registrations)).catch(() => setRegs([]))
  }, [user])
  return regs
}

export default function Tickets() {
  const { user } = useAuth()
  const { t, lang } = usePrefs()
  const regs = useRegistrations()
  const [tab, setTab] = useState('upcoming')

  const { upcoming, past } = useMemo(() => {
    const now = new Date()
    const list = (regs || []).filter((r) => r.status !== 'cancelled')
    return {
      upcoming: list.filter((r) => new Date(r.event.endAt) >= now).sort((a, b) => new Date(a.event.startAt) - new Date(b.event.startAt)),
      past: list.filter((r) => new Date(r.event.endAt) < now).sort((a, b) => new Date(b.event.startAt) - new Date(a.event.startAt)),
    }
  }, [regs])

  if (!user) return <SignInFirst />
  if (!regs) return <PageLoading />
  const shown = tab === 'upcoming' ? upcoming : past

  return (
    <div>
      <PageHead title={t('navTickets')} intro="Open a ticket to show its QR code at the entrance." />
      <div className="segmented" role="group" aria-label="Which tickets" style={{ marginBottom: 20 }}>
        <button type="button" aria-pressed={tab === 'upcoming'} onClick={() => setTab('upcoming')}>{t('upcoming')} <span className="num">({upcoming.length})</span></button>
        <button type="button" aria-pressed={tab === 'past'} onClick={() => setTab('past')}>{t('past')} <span className="num">({past.length})</span></button>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={TicketIcon} title={tab === 'upcoming' ? 'No upcoming tickets' : 'No past events yet'}
          action={tab === 'upcoming' && <Link to="/events" className="btn btn--primary">{t('seeAllEvents')}</Link>}>
          {tab === 'upcoming' ? 'When you register for an event, its ticket appears here.' : 'Events you attended will be listed here so you can rate them.'}
        </EmptyState>
      ) : (
        <ul className="ticket-list list-reset">
          {shown.map((r) => (
            <li key={r.id} className="ticket-row">
              <DateBox iso={r.event.startAt} />
              <div className="ticket-row__body">
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <StatusPill status={r.status} />
                  <span className="ticket-row__when">{tab === 'upcoming' ? startsIn(r.event.startAt, r.event.endAt) : fmtLongDay(r.event.startAt, lang)}</span>
                </div>
                <Link to={`/events/${r.event.id}`} className="ticket-row__title">{r.event.title}</Link>
                <span className="venue-line"><Plate venueId={r.event.venueId} /> <span className="num">{fmtTime(r.event.startAt, lang)}</span></span>
              </div>
              <div className="ticket-row__actions">
                {tab === 'upcoming' ? (
                  <>
                    <Link to={`/tickets/${r.event.id}`} className="btn btn--primary btn--sm"><TicketIcon size={16} aria-hidden="true" /> {r.status === 'waitlisted' ? 'Waitlist place' : t('viewTicket')}</Link>
                    <Link to={`/map?to=${r.event.venueId}`} className="btn btn--ghost btn--sm"><Navigation size={16} aria-hidden="true" /> {t('showWay')}</Link>
                  </>
                ) : (
                  <Link to={`/events/${r.event.id}`} className="btn btn--ghost btn--sm">{r.hasFeedback || r.event.my?.hasFeedback ? 'Event details' : t('feedback')}</Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function TicketPage() {
  const { eventId } = useParams()
  const nav=useNavigate()
  const touch=useRef(null)
  const { user } = useAuth()
  const { t } = usePrefs()
  const regs = useRegistrations()
  const reg = regs?.find((r) => String(r.event.id) === String(eventId) && r.status !== 'cancelled')

  useEffect(() => { if (reg) emitSignal('ticket-opened', { event: reg.event }) }, [reg])

  if (!user) return <SignInFirst />
  if (!regs) return <PageLoading />
  if (!reg) {
    return (
      <EmptyState icon={TicketIcon} title="No ticket for this event" action={<Link to={`/events/${eventId}`} className="btn btn--primary">Go to the event</Link>}>
        You are not registered for this event, or the registration was cancelled.
      </EmptyState>
    )
  }
  const wallet=regs.filter(r=>r.status==='confirmed'&&Date.parse(r.event.endAt)>Date.now()).sort((a,b)=>Date.parse(a.event.startAt)-Date.parse(b.event.startAt))
  const position=wallet.indexOf(reg)
  function move(step){
    if(position<0||wallet.length<2)return
    nav('/tickets/'+wallet[(position+step+wallet.length)%wallet.length].event.id,{replace:true})
  }
  return (
    <div className="ticket-page">
      <BackLink to="/tickets">{t('navTickets')}</BackLink>
      {position>=0 && wallet.length>1 && <nav className="wallet" aria-label="Upcoming confirmed tickets">
        <button className="chip" onClick={()=>move(-1)}>Previous</button>
        <span aria-live="polite">Ticket {position+1} of {wallet.length}</span>
        <button className="chip" onClick={()=>move(1)}>Next</button>
      </nav>}
      <div onTouchStart={e=>{touch.current=e.touches[0]}} onTouchEnd={e=>{
        const a=touch.current,b=e.changedTouches[0]
        if(a&&Math.abs(a.clientX-b.clientX)>70&&Math.abs(a.clientY-b.clientY)<45&&!document.querySelector('dialog[open]'))move(a.clientX>b.clientX?1:-1)
        touch.current=null
      }}><Ticket key={reg.event.id} event={reg.event} registration={reg} /></div>
      <div className="ticket-page__help">
        {reg.status!=='waitlisted'&&<div className="notice notice--route"><Info size={18} aria-hidden="true" /><p>Turn your screen brightness up at the entrance so the scanner reads the code quickly. The code also works if read out loud.</p></div>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to={`/map?to=${reg.event.venueId}`} className="btn btn--route"><Navigation size={18} aria-hidden="true" /> {t('showWay')}</Link>
          <Link to={`/events/${reg.event.id}`} className="btn btn--ghost">Event details</Link>
        </div>
      </div>
    </div>
  )
}
