import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Plate } from './ui.jsx'
import { SplitFlap } from '../lib/motion.jsx'
import { fmtTime, fmtDay, startsIn, dayKey } from '../lib/format.js'
import { usePrefs } from '../lib/prefs.jsx'

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(id)
  }, [])
  return now
}

function stateOf(e) {
  const label = startsIn(e.startAt, e.endAt)
  if (label === 'Happening now') return { text: 'Happening now', tone: 'now' }
  if (e.seatsLeft <= 0) return { text: 'Full, waitlist open', tone: 'full' }
  if (e.seatsLeft <= 5) return { text: `${e.seatsLeft} seats left`, tone: 'low' }
  return { text: label, tone: '' }
}

/** Home hero: what is on next across campus, styled like a station departure board. */
export default function DepartureBoard({ events, loading }) {
  const { t, lang } = usePrefs()
  const now = useClock()
  const [animate] = useState(() => !sessionStorage.getItem('uh_board_seen'))
  useEffect(() => { try { sessionStorage.setItem('uh_board_seen', '1') } catch { /* ignore */ } }, [])
  const today = dayKey(now.toISOString())
  const rows = events.slice(0, 5)

  return (
    <section className={`board ${animate ? 'board--animate' : ''}`} aria-labelledby="board-title">
      <div className="board__head">
        <div>
          <span className="board__live">Live</span>
          <h1 id="board-title" className="board__title">{t('nextAtBukc')}</h1>
          <p className="board__sub">Workshops, talks and society events across campus.</p>
        </div>
        <div className="board__clock num" aria-hidden="true">
          {fmtTime(now.toISOString(), lang)}
          <small>{fmtDay(now.toISOString(), lang)}</small>
        </div>
      </div>

      {loading ? (
        <div aria-busy="true">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 48, marginBottom: 10, opacity: 0.15 }} />)}
        </div>
      ) : rows.length === 0 ? (
        <p style={{ padding: '1rem 0 1.5rem' }}>Nothing scheduled yet. Check back soon or browse past events.</p>
      ) : (
        <table className="board__table">
          <caption className="visually-hidden">Next five events</caption>
          <thead>
            <tr><th scope="col">Time</th><th scope="col">Event</th><th scope="col">Where</th><th scope="col">Status</th></tr>
          </thead>
          <tbody>
            {rows.map((e) => {
              const st = stateOf(e)
              const isToday = dayKey(e.startAt) === today
              return (
                <tr key={e.id} className="board__row">
                  <td className="board__time">
                    {animate ? <SplitFlap text={fmtTime(e.startAt, lang)} delay={300 + rows.indexOf(e) * 90} /> : fmtTime(e.startAt, lang)}
                    <small>{isToday ? t('today') : fmtDay(e.startAt, lang)}</small>
                  </td>
                  <td className="board__event"><Link to={`/events/${e.id}`}>{e.title}</Link></td>
                  <td className="board__venue"><Plate venueId={e.venueId} /></td>
                  <td className={`board__state ${st.tone ? `board__state--${st.tone}` : ''}`}>{st.text}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      <div className="board__foot"><Link to="/events">{t('seeAllEvents')} <ArrowRight size={16} aria-hidden="true" className="flip-rtl" /></Link></div>
    </section>
  )
}
