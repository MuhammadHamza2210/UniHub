import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AlertCircle, Send } from 'lucide-react'
import EventRow from '../../components/EventRow.jsx'
import { BackLink, ConfirmDialog, PageHead, PageLoading } from '../../components/ui.jsx'
import { get, post, put } from '../../lib/api.js'
import { useAuth, isAdmin } from '../../lib/auth.jsx'
import { usePrefs } from '../../lib/prefs.jsx'
import { useToast } from '../../lib/toast.jsx'
import { campus, buildingsById, placesById } from '../../lib/campus.js'
import { fromLocalInput, toLocalInput } from '../../lib/format.js'
import { emitUxError } from '../../lib/lab.jsx'

const CATEGORIES = ['workshop', 'seminar', 'society', 'career', 'sports', 'cultural']
const DEPARTMENTS = ['All', 'Computer Science', 'Software Engineering', 'Management Sciences', 'Electrical Engineering', 'Humanities']
const VENUES = campus.places.filter((p) => p.type === 'venue' || p.type === 'room')

const empty = { title: '', summary: '', description: '', category: 'workshop', department: 'Computer Science', venueId: '', start: '', end: '', capacity: 40, speaker: '' }

export default function EventForm() {
  const { id } = useParams()
  const editing = Boolean(id)
  const { user } = useAuth()
  const { t } = usePrefs()
  const toast = useToast()
  const nav = useNavigate()
  const [f, setF] = useState(editing ? null : empty)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)

  useEffect(() => {
    if (!editing) return
    get(`/events/${id}`).then(({ event: e }) => setF({
      title: e.title, summary: e.summary || '', description: e.description || '', category: e.category, department: e.department,
      venueId: e.venueId, start: toLocalInput(e.startAt), end: toLocalInput(e.endAt), capacity: e.capacity, speaker: e.speaker || '', status: e.status,
    })).catch((err) => toast.show(err.message, { tone: 'error' }))
  }, [editing, id, toast])

  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); if (errors[k]) setErrors({ ...errors, [k]: '' }) }

  const preview = useMemo(() => {
    if (!f) return null
    const place = placesById[f.venueId]
    const startAt = fromLocalInput(f.start) || new Date(Date.now() + 86400000).toISOString()
    return {
      id: 0, title: f.title || 'Your event title', category: f.category, venueId: f.venueId, venueName: place?.name || 'Venue',
      startAt, endAt: fromLocalInput(f.end) || startAt, capacity: Number(f.capacity) || 0, seatsTaken: 0, seatsLeft: Number(f.capacity) || 0, waitlistCount: 0,
    }
  }, [f])

  if (!f) return <PageLoading />

  const validate = () => {
    const e = {}
    if (f.title.trim().length < 5) e.title = 'Give the event a title of at least 5 characters.'
    if (f.summary.trim().length < 10) e.summary = 'Write a one-line summary (at least 10 characters).'
    if (f.description.trim().length < 20) e.description = 'Describe the event in a sentence or two (at least 20 characters).'
    if (!f.venueId) e.venueId = 'Choose where the event happens.'
    if (!f.start) e.start = 'Choose a start date and time.'
    else if (!editing && new Date(fromLocalInput(f.start)) < new Date()) e.start = 'The start time is in the past.'
    if (!f.end) e.end = 'Choose an end time.'
    else if (f.start && new Date(fromLocalInput(f.end)) <= new Date(fromLocalInput(f.start))) e.end = 'The event must end after it starts.'
    const cap = Number(f.capacity)
    if (!Number.isInteger(cap) || cap < 1 || cap > 1000) e.capacity = 'Capacity must be a whole number from 1 to 1000.'
    return e
  }

  const submit = async (ev) => {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) {
      emitUxError('event-form')
      document.getElementById(`ef-${Object.keys(e)[0]}`)?.focus()
      return
    }
    setBusy(true)
    const body = {
      title: f.title.trim(), summary: f.summary.trim(), description: f.description.trim(), category: f.category, department: f.department,
      venueId: f.venueId, startAt: fromLocalInput(f.start), endAt: fromLocalInput(f.end), capacity: Number(f.capacity), speaker: f.speaker.trim(),
    }
    try {
      const d = editing ? await put(`/organiser/events/${id}`, body) : await post('/organiser/events', body)
      toast.show(d.event.status === 'published' ? (editing ? 'Changes saved.' : 'Event published.') : 'Sent to Student Affairs for review. You will be notified when it is published.')
      nav('/organiser')
    } catch (err) { toast.show(err.message, { tone: 'error' }) } finally { setBusy(false) }
  }

  const cancelEvent = async () => {
    setBusy(true)
    try {
      await post(`/organiser/events/${id}/cancel`)
      toast.show('Event cancelled. Everyone registered has been notified.', { tone: 'info' })
      nav('/organiser')
    } catch (err) { toast.show(err.message, { tone: 'error' }) } finally { setBusy(false) }
  }

  const err = (k) => errors[k] && <p className="field__error" id={`ef-${k}-err`}><AlertCircle size={16} aria-hidden="true" /> {errors[k]}</p>
  const aria = (k) => ({ id: `ef-${k}`, 'aria-invalid': !!errors[k] || undefined, 'aria-describedby': errors[k] ? `ef-${k}-err` : undefined })
  const byBuilding = campus.buildings.map((b) => ({ b, venues: VENUES.filter((v) => v.building === b.id) })).filter((g) => g.venues.length)
  const selectedBuilding = buildingsById[placesById[f.venueId]?.building]

  return (
    <div>
      <BackLink to="/organiser">Organiser dashboard</BackLink>
      <PageHead title={editing ? 'Edit event' : 'Create an event'} intro={isAdmin(user) ? 'Events you create as an administrator are published straight away.' : 'Student Affairs reviews new events, usually within a day.'} />

      <div className="form-layout">
        <form onSubmit={submit} noValidate className="form-card panel">
          <fieldset className="form-section">
            <legend>What</legend>
            <div className="field"><label htmlFor="ef-title">Title</label><input className="input" value={f.title} onChange={set('title')} maxLength={90} {...aria('title')} />{err('title')}</div>
            <div className="field"><label htmlFor="ef-summary">One-line summary</label><input className="input" value={f.summary} onChange={set('summary')} maxLength={140} {...aria('summary')} />{err('summary') || <p className="field__hint">{140 - f.summary.length} characters left. Shown in lists.</p>}</div>
            <div className="field"><label htmlFor="ef-description">Description</label><textarea className="textarea" value={f.description} onChange={set('description')} rows={5} {...aria('description')} />{err('description') || <p className="field__hint">What will attendees learn or do? What should they bring?</p>}</div>
            <div className="field">
              <span className="field__label" id="ef-cat-l">Type</span>
              <div className="chips" role="radiogroup" aria-labelledby="ef-cat-l">
                {CATEGORIES.map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={f.category === c} className="chip" aria-pressed={f.category === c} onClick={() => setF({ ...f, category: c })}>
                    <span className={`chip__dot cat--${c}`} style={{ background: 'var(--cat)' }} aria-hidden="true" /> {t(c)}
                  </button>
                ))}
              </div>
            </div>
            <div className="form-row">
              <div className="field"><label htmlFor="ef-department">Department</label><select className="select" value={f.department} onChange={set('department')} {...aria('department')}>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</select></div>
              <div className="field"><label htmlFor="ef-speaker">Speaker <span style={{ fontWeight: 400, color: 'var(--ink-3)' }}>(optional)</span></label><input className="input" value={f.speaker} onChange={set('speaker')} {...aria('speaker')} /></div>
            </div>
          </fieldset>

          <fieldset className="form-section">
            <legend>Where and when</legend>
            <div className="field">
              <label htmlFor="ef-venueId">Venue</label>
              <select className="select" value={f.venueId} onChange={set('venueId')} {...aria('venueId')}>
                <option value="">Choose a room or venue…</option>
                {byBuilding.map(({ b, venues }) => (
                  <optgroup key={b.id} label={`${b.code}: ${b.name}${b.lift ? '' : ' (no lift)'}`}>
                    {venues.map((v) => <option key={v.id} value={v.id}>{v.name}{v.floor ? `, floor ${v.floor}` : ', ground floor'}</option>)}
                  </optgroup>
                ))}
              </select>
              {err('venueId')}
              {selectedBuilding && !selectedBuilding.lift && placesById[f.venueId]?.floor > 0 && (
                <p className="notice" style={{ marginTop: 8 }}>This room is upstairs in a building without a lift. Wheelchair users will not be able to attend. Consider a ground-floor room.</p>
              )}
            </div>
            <div className="form-row">
              <div className="field"><label htmlFor="ef-start">Starts</label><input className="input" type="datetime-local" value={f.start} onChange={set('start')} {...aria('start')} />{err('start')}</div>
              <div className="field"><label htmlFor="ef-end">Ends</label><input className="input" type="datetime-local" value={f.end} onChange={set('end')} min={f.start || undefined} {...aria('end')} />{err('end')}</div>
            </div>
            <div className="field" style={{ maxWidth: '12rem' }}><label htmlFor="ef-capacity">Seats</label><input className="input" type="number" min="1" max="1000" inputMode="numeric" value={f.capacity} onChange={set('capacity')} {...aria('capacity')} />{err('capacity')}</div>
          </fieldset>

          <div className="form-actions">
            {editing && f.status !== 'cancelled' && <button type="button" className="btn btn--danger" onClick={() => setConfirmCancel(true)}>Cancel event</button>}
            <button type="button" className="btn btn--ghost" onClick={() => nav('/organiser')}>Discard</button>
            <button className="btn btn--primary btn--lg" disabled={busy}>{busy ? <span className="spinner" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />} {editing ? 'Save changes' : isAdmin(user) ? 'Publish event' : 'Send for review'}</button>
          </div>
        </form>

        <aside className="form-preview" aria-label="Preview">
          <p className="form-preview__label">Preview in the events list</p>
          <div className="event-list" style={{ pointerEvents: 'none' }}>{preview && <EventRow event={preview} />}</div>
        </aside>
      </div>

      <ConfirmDialog open={confirmCancel} busy={busy} onClose={() => setConfirmCancel(false)} onConfirm={cancelEvent} title="Cancel this event?" confirmLabel="Cancel event" cancelLabel="Keep event">
        <p>Everyone registered or on the waitlist will get a notification. This cannot be undone.</p>
      </ConfirmDialog>
    </div>
  )
}
