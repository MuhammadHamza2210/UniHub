import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Download, ScanLine, Search, Users } from 'lucide-react'
import { BackLink, EmptyState, PageHead, PageLoading, StatusPill } from '../../components/ui.jsx'
import { get } from '../../lib/api.js'
import { usePrefs } from '../../lib/prefs.jsx'
import { fmtLongDay, fmtTime } from '../../lib/format.js'

function toCsv(rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const head = ['Name', 'Email', 'Department', 'Status', 'Ticket', 'Checked in']
  return [head, ...rows.map((r) => [r.name, r.email, r.department, r.status, r.ticketCode, r.checkedInAt || ''])].map((r) => r.map(esc).join(',')).join('\n')
}

export default function Attendees() {
  const { id } = useParams()
  const { lang } = usePrefs()
  const [event, setEvent] = useState(null)
  const [list, setList] = useState(null)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    get(`/events/${id}`).then((d) => setEvent(d.event)).catch(() => {})
    get(`/organiser/events/${id}/attendees`).then((d) => setList(d.attendees)).catch(() => setList([]))
  }, [id])

  const shown = useMemo(() => (list || [])
    .filter((a) => filter === 'all' || a.status === filter)
    .filter((a) => !q || `${a.name} ${a.email} ${a.ticketCode}`.toLowerCase().includes(q.toLowerCase())), [list, q, filter])

  if (!list || !event) return <PageLoading />
  const count = (s) => list.filter((a) => a.status === s).length

  const download = () => {
    const blob = new Blob([toCsv(list)], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `attendees-${event.id}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div>
      <BackLink to="/organiser">Organiser dashboard</BackLink>
      <PageHead title="Attendees" intro={`${event.title}, ${fmtLongDay(event.startAt, lang)} at ${fmtTime(event.startAt, lang)}`}
        actions={<>
          <button type="button" className="btn btn--ghost" onClick={download} disabled={!list.length}><Download size={18} aria-hidden="true" /> Download CSV</button>
          <Link to={`/organiser/check-in?event=${event.id}`} className="btn btn--signal"><ScanLine size={18} aria-hidden="true" /> Check people in</Link>
        </>} />

      <div className="stats" style={{ marginBottom: 20 }}>
        <div className="stat"><div className="stat__v">{count('confirmed') + count('attended')}<span style={{ fontSize: 'var(--t-md)', color: 'var(--ink-3)' }}>/{event.capacity}</span></div><div className="stat__k">Registered</div></div>
        <div className="stat"><div className="stat__v">{count('attended')}</div><div className="stat__k">Checked in</div></div>
        <div className="stat"><div className="stat__v">{count('waitlisted')}</div><div className="stat__k">On waitlist</div></div>
      </div>

      <div className="filters__row" style={{ marginBottom: 12 }}>
        <div className="search-field" style={{ flex: '1 1 16rem' }}>
          <Search size={18} aria-hidden="true" />
          <label htmlFor="att-q" className="visually-hidden">Search attendees</label>
          <input id="att-q" type="search" className="input" placeholder="Search by name, email or ticket" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="segmented" role="group" aria-label="Status">
          {[['all', 'All'], ['confirmed', 'Not yet arrived'], ['attended', 'Checked in'], ['waitlisted', 'Waitlist']].map(([v, l]) => (
            <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)}>{l}</button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? <EmptyState icon={Users} title="Nobody here yet">{list.length ? 'No attendees match this search.' : 'Registrations will appear here as students sign up.'}</EmptyState> : (
        <div className="table-wrap">
          <table className="table">
            <caption className="visually-hidden">Attendees for {event.title}</caption>
            <thead><tr><th scope="col">Name</th><th scope="col">Department</th><th scope="col">Status</th><th scope="col">Ticket</th><th scope="col">Checked in</th></tr></thead>
            <tbody>
              {shown.map((a) => (
                <tr key={a.ticketCode}>
                  <td><strong>{a.name}</strong><br /><span style={{ color: 'var(--ink-3)' }}>{a.email}</span></td>
                  <td>{a.department}</td>
                  <td><StatusPill status={a.status} /></td>
                  <td className="num">{a.ticketCode}</td>
                  <td className="num">{a.checkedInAt ? fmtTime(a.checkedInAt, lang) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
