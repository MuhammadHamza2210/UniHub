import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, MessageSquareWarning, ClipboardCheck, Megaphone } from 'lucide-react'
import { CategoryTag, ConfirmDialog, EmptyState, PageHead, PageLoading, Plate } from '../../components/ui.jsx'
import { get, post } from '../../lib/api.js'
import { usePrefs } from '../../lib/prefs.jsx'
import { useToast } from '../../lib/toast.jsx'
import { fmtLongDay, fmtTime, floorLabel } from '../../lib/format.js'

function Announce() {
  const toast = useToast()
  const [f, setF] = useState({ title: '', body: '' })
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (!f.title.trim() || !f.body.trim()) { toast.show('Add a title and a message.', { tone: 'error' }); return }
    setBusy(true)
    try { await post('/admin/announcements', f); setF({ title: '', body: '' }); toast.show('Announcement posted on the home page.') }
    catch (err) { toast.show(err.message, { tone: 'error' }) } finally { setBusy(false) }
  }
  return (
    <form className="panel" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="panel__title" style={{ display: 'flex', gap: 8, alignItems: 'center', margin: 0 }}><Megaphone size={20} aria-hidden="true" /> Post an announcement</h2>
      <div className="field"><label htmlFor="an-title">Title</label><input id="an-title" className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={80} /></div>
      <div className="field"><label htmlFor="an-body">Message</label><textarea id="an-body" className="textarea" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} maxLength={400} /></div>
      <button className="btn btn--primary" disabled={busy}>Post announcement</button>
    </form>
  )
}

export default function Review() {
  const { lang } = usePrefs()
  const toast = useToast()
  const [events, setEvents] = useState(null)
  const [stats, setStats] = useState(null)
  const [rejecting, setRejecting] = useState(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    get('/admin/events?status=pending').then((d) => setEvents(d.events)).catch(() => setEvents([]))
    get('/admin/stats').then(setStats).catch(() => {})
  }, [])
  useEffect(load, [load])

  const approve = async (e) => {
    setBusy(true)
    try { await post(`/admin/events/${e.id}/approve`); toast.show(`Published "${e.title}". The organiser was notified.`); load() }
    catch (err) { toast.show(err.message, { tone: 'error' }) } finally { setBusy(false) }
  }
  const reject = async () => {
    if (!reason.trim()) { toast.show('Tell the organiser what to change.', { tone: 'error' }); return }
    setBusy(true)
    try { await post(`/admin/events/${rejecting.id}/reject`, { reason: reason.trim() }); toast.show('Sent back to the organiser with your note.', { tone: 'info' }); setRejecting(null); setReason(''); load() }
    catch (err) { toast.show(err.message, { tone: 'error' }) } finally { setBusy(false) }
  }

  if (!events) return <PageLoading />

  return (
    <div>
      <PageHead title="Review events" intro="Check new events before students can see them: clear title, suitable venue, sensible time and capacity." />
      {stats && (
        <div className="stats" style={{ marginBottom: 28 }}>
          <div className="stat"><div className="stat__v">{stats.students}</div><div className="stat__k">Students</div></div>
          <div className="stat"><div className="stat__v">{stats.upcoming}</div><div className="stat__k">Upcoming events</div></div>
          <div className="stat"><div className="stat__v">{stats.registrations}</div><div className="stat__k">Registrations</div></div>
          <div className="stat"><div className="stat__v">{stats.checkins}</div><div className="stat__k">Check-ins</div></div>
        </div>
      )}

      <div className="two-col">
        <section aria-labelledby="pending-h">
          <h2 id="pending-h" style={{ marginBottom: 12 }}>Waiting for review ({events.length})</h2>
          {events.length === 0 ? (
            <EmptyState icon={ClipboardCheck} title="All caught up">New events from organisers will appear here.</EmptyState>
          ) : (
            <ul className="list-reset review-list">
              {events.map((e) => (
                <li key={e.id} className="panel review-item">
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <CategoryTag category={e.category} />
                    <span style={{ color: 'var(--ink-3)', fontSize: 'var(--t-sm)' }}>by {e.organiser?.name}</span>
                  </div>
                  <h3><Link to={`/events/${e.id}`}>{e.title}</Link></h3>
                  <p style={{ color: 'var(--ink-2)' }}>{e.summary}</p>
                  <dl className="kv">
                    <dt>When</dt><dd className="num">{fmtLongDay(e.startAt, lang)}, {fmtTime(e.startAt, lang)} to {fmtTime(e.endAt, lang)}</dd>
                    <dt>Where</dt><dd><Plate venueId={e.venueId} /> <span style={{ fontWeight: 400 }}>{floorLabel(e.floor)}</span></dd>
                    <dt>Seats</dt><dd className="num">{e.capacity}</dd>
                  </dl>
                  <div className="review-item__actions">
                    <button type="button" className="btn btn--route" onClick={() => approve(e)} disabled={busy}><Check size={18} aria-hidden="true" /> Approve and publish</button>
                    <button type="button" className="btn btn--ghost" onClick={() => setRejecting(e)}><MessageSquareWarning size={18} aria-hidden="true" /> Request changes</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <Announce />
      </div>

      <ConfirmDialog open={!!rejecting} busy={busy} onClose={() => { setRejecting(null); setReason('') }} onConfirm={reject} tone="primary"
        title="Request changes" confirmLabel="Send to organiser" cancelLabel="Cancel">
        <div className="field">
          <label htmlFor="rej-reason">What should the organiser change?</label>
          <textarea id="rej-reason" className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. The auditorium is booked that evening. Please choose another time." />
        </div>
      </ConfirmDialog>
    </div>
  )
}
