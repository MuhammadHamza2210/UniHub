import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { buildingsById, placesById } from '../lib/campus.js'
import { dateParts, floorLabel } from '../lib/format.js'
import { usePrefs } from '../lib/prefs.jsx'

export function BrandMark({ size = 36 }) {
  return (
    <svg className="brand__mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#F2B705" />
      <path d="M18 15v21a14 14 0 0 0 28 0V15" fill="none" stroke="#13233F" strokeWidth="8" strokeLinecap="round" />
      <circle cx="32" cy="36" r="4.5" fill="#13233F" />
    </svg>
  )
}

/** Wayfinding sign: [A] Computer Lab 3 */
export function Plate({ venueId, buildingId, label, size }) {
  const place = venueId ? placesById[venueId] : null
  const b = buildingsById[buildingId || place?.building]
  const text = label ?? place?.name ?? b?.name ?? 'Venue to be announced'
  return (
    <span className={`plate ${size === 'lg' ? 'plate--lg' : ''}`}>
      <span className="plate__code" aria-hidden="true">{b?.code || '•'}</span>
      <span className="plate__label">{text}</span>
    </span>
  )
}

export function VenueLine({ event, showFloor = true }) {
  return (
    <span className="venue-line">
      <Plate venueId={event.venueId} />
      {showFloor && event.floor != null && <span>{event.buildingName}, {floorLabel(event.floor).toLowerCase()}</span>}
    </span>
  )
}

export function CategoryTag({ category }) {
  const { t } = usePrefs()
  return <span className={`cat cat--${category}`}>{t(category)}</span>
}

export function SeatMeter({ event, compact = false }) {
  const { t } = usePrefs()
  const pct = Math.min(100, Math.round((event.seatsTaken / Math.max(1, event.capacity)) * 100))
  const full = event.seatsLeft <= 0
  const low = !full && event.seatsLeft <= Math.max(3, event.capacity * 0.15)
  const label = full ? (event.waitlistCount ? `${t('full')}, ${event.waitlistCount} waiting` : t('full')) : `${event.seatsLeft} ${t('seatsLeft')}`
  return (
    <div className={`seats ${full ? 'seats--full' : low ? 'seats--low' : ''}`}>
      <div className="seats__label num">
        <span>{label}</span>
        {!compact && <span>{event.seatsTaken}/{event.capacity}</span>}
      </div>
      <div className="seats__bar" role="img" aria-label={`${event.seatsTaken} of ${event.capacity} seats taken`}>
        <div className="seats__fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function StatusPill({ status }) {
  const { t } = usePrefs()
  const labels = { confirmed: t('confirmed'), waitlisted: t('waitlisted'), attended: t('attended'), cancelled: t('cancelled'), pending: 'Awaiting review', published: 'Published', rejected: 'Changes needed' }
  return <span className={`status status--${status}`}>{labels[status] || status}</span>
}

export function DateBox({ iso }) {
  const { lang } = usePrefs()
  const p = dateParts(iso, lang)
  return (
    <span className="datebox" aria-hidden="true">
      <span className="datebox__wd">{p.weekday}</span>
      <span className="datebox__d num">{p.day}</span>
      <span className="datebox__m">{p.month}</span>
    </span>
  )
}

export function PageHead({ title, intro, actions, children }) {
  return (
    <header className="page-head">
      <div className="page-head__text">
        {children}
        <h1>{title}</h1>
        {intro && <p>{intro}</p>}
      </div>
      {actions && <div className="page-head__actions">{actions}</div>}
    </header>
  )
}

export function BackLink({ to, children }) {
  return (
    <Link to={to} className="back-link">
      <ArrowLeft size={18} aria-hidden="true" /> {children}
    </Link>
  )
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="empty">
      {Icon && <span className="empty__icon"><Icon size={28} aria-hidden="true" /></span>}
      <h2 className="h3" style={{ fontSize: 'var(--t-lg)' }}>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

export function Spinner({ label = 'Loading' }) {
  return <span className="spinner" role="status" aria-label={label} />
}

export function PageLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="visually-hidden">Loading</span>
      <div className="skeleton" style={{ height: 40, width: '40%', marginBottom: 24 }} />
      {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 84, marginBottom: 12 }} />)}
    </div>
  )
}

/** Accessible confirm dialog built on <dialog>. */
export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = 'Keep it', tone = 'danger', busy, onConfirm, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="dialog" onClose={onClose} aria-labelledby="dlg-title">
      <div className="dialog__body">
        <h2 id="dlg-title" style={{ fontSize: 'var(--t-lg)' }}>{title}</h2>
        {children}
      </div>
      <div className="dialog__actions">
        <button type="button" className="btn btn--ghost" onClick={onClose}>{cancelLabel}</button>
        <button type="button" className={`btn ${tone === 'danger' ? 'btn--danger' : 'btn--primary'}`} onClick={onConfirm} disabled={busy}>
          {busy && <span className="spinner" aria-hidden="true" />} {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}

export function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
}
