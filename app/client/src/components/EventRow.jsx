import {Poster} from '../components/Studio.jsx'
import { Link } from 'react-router-dom'
import { Clock } from 'lucide-react'
import { CategoryTag, DateBox, Plate, SeatMeter, StatusPill } from './ui.jsx'
import { fmtTime, fmtLongDay } from '../lib/format.js'
import { usePrefs } from '../lib/prefs.jsx'

export default function EventRow({ event, gallery=false }) {
  const { lang } = usePrefs()
  const my = event.my && event.my.status !== 'cancelled' ? event.my : null
  return (
    <Link to={`/events/${event.id}`} className={`event-row cat--${event.category}`} aria-label={`${event.title}, ${fmtLongDay(event.startAt, lang)} at ${fmtTime(event.startAt, lang)}, ${event.venueName}`}>
      {gallery?<div className="cover"><Poster event={event}/><DateBox iso={event.startAt}/></div>:<DateBox iso={event.startAt} />}
      <div className="event-row__body">
        <div className="event-row__meta">
          <CategoryTag category={event.category} />
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Clock size={15} aria-hidden="true" /> {fmtTime(event.startAt, lang)}
          </span>
        </div>
        <span className="event-row__title">{event.title}</span>
        <span className="event-row__meta"><Plate venueId={event.venueId} /></span>
      </div>
      <div className="event-row__side">
        {my ? <StatusPill status={my.status} /> : null}
        <SeatMeter event={event} compact />
      </div>
    </Link>
  )
}
