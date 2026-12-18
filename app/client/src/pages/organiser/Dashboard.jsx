import {Capacity} from '../../components/Studio.jsx'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Users, Pencil, ScanLine, CalendarPlus } from 'lucide-react'
import { DateBox, EmptyState, PageHead, PageLoading, Plate, StatusPill } from '../../components/ui.jsx'
import { get } from '../../lib/api.js'
import { useAuth } from '../../lib/auth.jsx'
import { usePrefs } from '../../lib/prefs.jsx'
import { fmtTime } from '../../lib/format.js'

export default function OrganiserDashboard() {
  const { user } = useAuth()
  const { lang } = usePrefs()
  const [events, setEvents] = useState(null)
  const [tab, setTab] = useState('upcoming')

  useEffect(() => { get('/organiser/events').then((d) => setEvents(d.events)).catch(() => setEvents([])) }, [])
  if (!events) return <PageLoading />

  const now = new Date()
  const upcoming = events.filter((e) => new Date(e.endAt) >= now).sort((a, b) => new Date(a.startAt) - new Date(b.startAt))
  const past = events.filter((e) => new Date(e.endAt) < now).sort((a, b) => new Date(b.startAt) - new Date(a.startAt))
  const shown = tab === 'upcoming' ? upcoming : past
  const total = (k) => events.reduce((s, e) => s + (e.stats?.[k] || 0), 0)
  const pending = events.filter((e) => e.status === 'pending').length
  const rated = events.filter((e) => e.stats?.feedbackAvg)
  const avg = rated.length ? (rated.reduce((s, e) => s + e.stats.feedbackAvg, 0) / rated.length).toFixed(1) : '–'

  return (
    <div>
      <PageHead title="Organiser dashboard" intro={`Signed in as ${user.name}. Create events, watch registrations and check people in at the door.`}
        actions={<>
          <Link to="/organiser/check-in" className="btn btn--ghost"><ScanLine size={18} aria-hidden="true" /> Check-in</Link>
          <Link to="/organiser/new" className="btn btn--signal"><Plus size={18} aria-hidden="true" /> Create event</Link>
        </>} />

      <div className="stats" style={{ marginBottom: 28 }}>
        <div className="stat"><div className="stat__v">{upcoming.length}</div><div className="stat__k">Upcoming events</div></div>
        <div className="stat"><div className="stat__v">{total('confirmed') + total('attended')}</div><div className="stat__k">Registrations</div></div>
        <div className="stat"><div className="stat__v">{total('waitlisted')}</div><div className="stat__k">People on waitlists</div></div>
        <div className="stat"><div className="stat__v">{avg}</div><div className="stat__k">Average rating</div></div>
      </div>

      <Capacity events={shown}/>{pending > 0 && <p className="notice" style={{ marginBottom: 20 }}>{pending} {pending === 1 ? 'event is' : 'events are'} waiting for Student Affairs to review. You'll get a notification when they're published.</p>}

      <div className="segmented" role="group" aria-label="Which events" style={{ marginBottom: 16 }}>
        <button type="button" aria-pressed={tab === 'upcoming'} onClick={() => setTab('upcoming')}>Upcoming ({upcoming.length})</button>
        <button type="button" aria-pressed={tab === 'past'} onClick={() => setTab('past')}>Past ({past.length})</button>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={CalendarPlus} title={tab === 'upcoming' ? 'No upcoming events' : 'No past events'} action={tab === 'upcoming' && <Link to="/organiser/new" className="btn btn--primary">Create your first event</Link>}>
          {tab === 'upcoming' ? 'Events you create appear here after you send them for review.' : 'Finished events and their ratings will show here.'}
        </EmptyState>
      ) : (
        <ul className="org-list list-reset">
          {shown.map((e) => {
            const taken = (e.stats?.confirmed || 0) + (e.stats?.attended || 0)
            return (
              <li key={e.id} className="org-row">
                <DateBox iso={e.startAt} />
                <div className="org-row__body">
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <StatusPill status={e.status} />
                    <span className="num" style={{ color: 'var(--ink-2)', fontSize: 'var(--t-sm)' }}>{fmtTime(e.startAt, lang)}</span>
                  </div>
                  <Link to={`/events/${e.id}`} className="org-row__title">{e.title}</Link>
                  <Plate venueId={e.venueId} />
                  {e.status === 'rejected' && e.rejectReason && <p className="field__error">Review note: {e.rejectReason}</p>}
                </div>
                <div className="org-row__numbers num" aria-label={`${taken} of ${e.capacity} seats taken, ${e.stats?.waitlisted || 0} waiting, ${e.stats?.attended || 0} checked in`}>
                  <span><strong>{taken}</strong>/{e.capacity} seats</span>
                  <span>{e.stats?.waitlisted || 0} waiting</span>
                  <span>{e.stats?.attended || 0} checked in</span>
                </div>
                <div className="org-row__actions">
                  <Link to={`/organiser/events/${e.id}/attendees`} className="btn btn--ghost btn--sm"><Users size={16} aria-hidden="true" /> Attendees</Link>
                  {tab === 'upcoming' && <Link to={`/organiser/events/${e.id}/edit`} className="btn btn--ghost btn--sm"><Pencil size={16} aria-hidden="true" /> Edit</Link>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
