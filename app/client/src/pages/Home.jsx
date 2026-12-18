import {Week} from '../components/Studio.jsx'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Navigation, Ticket as TicketIcon, Search, Megaphone } from 'lucide-react'
import DepartureBoard from '../components/DepartureBoard.jsx'
import EventRow from '../components/EventRow.jsx'
import { Plate, StatusPill } from '../components/ui.jsx'
import { get } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import { usePrefs } from '../lib/prefs.jsx'
import { fmtLongDay, fmtTime, startsIn, timeAgo } from '../lib/format.js'

const CATEGORIES = ['workshop', 'seminar', 'society', 'career', 'sports', 'cultural']

function karachiHour() {
  return Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Karachi' }).format(new Date()))
}

function Greeting({ user, regs }) {
  const { t } = usePrefs()
  const h = karachiHour()
  const hello = h < 12 ? t('goodMorning') : h < 17 ? t('goodAfternoon') : t('goodEvening')
  const now = new Date()
  const live = regs.filter((r) => new Date(r.event.endAt) > now)
  const tickets = live.filter((r) => r.status === 'confirmed').length
  const waiting = live.filter((r) => r.status === 'waitlisted').length
  const parts = []
  if (tickets) parts.push(`${tickets} upcoming ${tickets === 1 ? 'ticket' : 'tickets'}`)
  if (waiting) parts.push(`${waiting} waitlist ${waiting === 1 ? 'place' : 'places'}`)
  return (
    <div className="greet">
      <div>
        <p className="greet__hi">{hello}, {user.name.split(/\s+/)[0]}</p>
        <p>{parts.length ? `You have ${parts.join(' and ')}.` : 'Nothing booked yet. Find something you like on the board below.'}</p>
      </div>
      <div className="greet__quick">
        <Link to="/events" className="chip"><Search size={16} aria-hidden="true" /> Find events</Link>
        <Link to="/map" className="chip"><Navigation size={16} aria-hidden="true" /> Campus map</Link>
      </div>
    </div>
  )
}

function NextTicket({ reg }) {
  const { t, lang } = usePrefs()
  const e = reg.event
  return (
    <div className="next-ticket">
      <div className="next-ticket__top">
        <StatusPill status={reg.status} />
        <span className="next-ticket__when">{startsIn(e.startAt, e.endAt)}</span>
      </div>
      <h3 className="next-ticket__title"><Link to={`/events/${e.id}`}>{e.title}</Link></h3>
      <p className="next-ticket__meta num">{fmtLongDay(e.startAt, lang)}, {fmtTime(e.startAt, lang)}</p>
      <Plate venueId={e.venueId} size="lg" />
      <div className="next-ticket__actions">
        <Link to={`/tickets/${e.id}`} className="btn btn--primary"><TicketIcon size={18} aria-hidden="true" /> {t('viewTicket')}</Link>
        <Link to={`/map?to=${e.venueId}`} className="btn btn--ghost"><Navigation size={18} aria-hidden="true" /> {t('showWay')}</Link>
      </div>
    </div>
  )
}

export default function Home() {
  const { user } = useAuth()
  const { t } = usePrefs()
  const nav = useNavigate()
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [regs, setRegs] = useState([])
  const [news, setNews] = useState([])
  const [place, setPlace] = useState('')

  useEffect(() => {
    get('/events').then((d) => setEvents(d.events)).catch(() => {}).finally(() => setLoading(false))
    get('/announcements').then((d) => setNews(d.announcements.slice(0, 4))).catch(() => {})
  }, [])
  useEffect(() => {
    if (!user) { setRegs([]); return }
    get('/me/registrations').then((d) => setRegs(d.registrations)).catch(() => {})
  }, [user])

  const next = useMemo(() => regs
    .filter((r) => (r.status === 'confirmed' || r.status === 'waitlisted') && new Date(r.event.endAt) > new Date())
    .sort((a, b) => new Date(a.event.startAt) - new Date(b.event.startAt))[0], [regs])

  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c, events.filter((e) => e.category === c).length])), [events])
  const weekEnd = Date.now() + 7 * 86400000
  const thisWeek = events.filter((e) => new Date(e.startAt).getTime() < weekEnd).slice(5, 9)

  return (
    <div className="home">
      {user && <Greeting user={user} regs={regs} />}
      <div className="planner"><DepartureBoard events={events} loading={loading} /><Week events={events} regs={regs}/></div>

      <div className="home__grid">
        <div className="home__main">
          <section className="section" aria-labelledby="next-h" style={{ marginTop: 0 }}>
            <div className="section__head"><h2 id="next-h">{t('yourNextTicket')}</h2>{user && <Link to="/tickets">{t('myTickets')}</Link>}</div>
            {!user ? (
              <div className="panel signin-prompt">
                <p><strong>Register in one tap and keep your tickets on your phone.</strong></p>
                <p style={{ color: 'var(--ink-2)' }}>Sign in with your university email to register, join waitlists and get reminders.</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  <Link to="/login" className="btn btn--primary">{t('signIn')}</Link>
                  <Link to="/signup" className="btn btn--ghost">{t('signUp')}</Link>
                </div>
              </div>
            ) : next ? (
              <NextTicket reg={next} />
            ) : (
              <div className="panel">
                <p><strong>You have no upcoming events.</strong></p>
                <p style={{ color: 'var(--ink-2)', marginTop: 4 }}>Pick something from the board above or browse all events.</p>
                <Link to="/events" className="btn btn--primary" style={{ marginTop: 12 }}>{t('seeAllEvents')}</Link>
              </div>
            )}
          </section>

          <section className="section" aria-labelledby="types-h">
            <div className="section__head"><h2 id="types-h">{t('browseByType')}</h2></div>
            <ul className="type-grid list-reset">
              {CATEGORIES.map((c) => (
                <li key={c}>
                  <Link to={`/events?category=${c}`} className={`type-tile cat--${c}`}>
                    <span className="type-tile__name">{t(c)}</span>
                    <span className="type-tile__count num">{counts[c] || 0} upcoming</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {thisWeek.length > 0 && (
            <section className="section" aria-labelledby="later-h">
              <div className="section__head"><h2 id="later-h">Later this week</h2><Link to="/events?when=week">{t('thisWeek')}</Link></div>
              <div className="event-list">{thisWeek.map((e) => <EventRow key={e.id} event={e} />)}</div>
            </section>
          )}
        </div>

        <aside className="home__side">
          <section className="panel find-room" aria-labelledby="find-h">
            <h2 id="find-h" className="panel__title">Find your way</h2>
            <p style={{ color: 'var(--ink-2)', marginBottom: 12 }}>Rooms, labs, offices and step-free routes.</p>
            <form role="search" onSubmit={(e) => { e.preventDefault(); nav(`/map${place.trim() ? `?q=${encodeURIComponent(place.trim())}` : ''}`) }} className="find-room__form">
              <label htmlFor="home-place" className="visually-hidden">{t('findPlace')}</label>
              <input id="home-place" className="input" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="e.g. Examination Department" />
              <button className="btn btn--primary" type="submit"><Search size={18} aria-hidden="true" /> <span className="visually-hidden">Find</span></button>
            </form>
            <div className="find-room__quick">
              {[['a-lab3', 'Computer Lab 3'], ['admin-exams', 'Exams office'], ['lib-reading', 'Library']].map(([id, label]) => (
                <Link key={id} to={`/map?to=${id}`} className="chip">{label}</Link>
              ))}
            </div>
          </section>

          <section className="panel" aria-labelledby="news-h" style={{ marginTop: 16 }}>
            <h2 id="news-h" className="panel__title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Megaphone size={20} aria-hidden="true" /> {t('announcements')}</h2>
            {news.length === 0 ? <p style={{ color: 'var(--ink-2)' }}>No announcements right now.</p> : (
              <ul className="news list-reset">
                {news.map((n) => (
                  <li key={n.id}>
                    <strong>{n.title}</strong>
                    <p>{n.body}</p>
                    <time dateTime={n.createdAt || n.created_at}>{timeAgo(n.createdAt || n.created_at)}</time>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}

