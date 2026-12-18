const TZ = 'Asia/Karachi'

const locale = (lang) => (lang === 'ur' ? 'ur-PK' : 'en-GB')

export function fmtTime(iso, lang = 'en') {
  return new Intl.DateTimeFormat(locale(lang), { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ }).format(new Date(iso))
}

export function fmtDay(iso, lang = 'en') {
  return new Intl.DateTimeFormat(locale(lang), { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ }).format(new Date(iso))
}

export function fmtLongDay(iso, lang = 'en') {
  return new Intl.DateTimeFormat(locale(lang), { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ }).format(new Date(iso))
}

export function dateParts(iso, lang = 'en') {
  const d = new Date(iso)
  const part = (opts) => new Intl.DateTimeFormat(locale(lang), { ...opts, timeZone: TZ }).format(d)
  return { day: part({ day: 'numeric' }), month: part({ month: 'short' }), weekday: part({ weekday: 'short' }) }
}

/** Key for grouping by Karachi calendar day, e.g. 2026-12-02 */
export function dayKey(iso) {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TZ }).format(new Date(iso))
}

export function relativeDayLabel(iso, lang = 'en') {
  const k = dayKey(iso)
  const today = dayKey(new Date().toISOString())
  const tomorrow = dayKey(new Date(Date.now() + 86400000).toISOString())
  if (k === today) return lang === 'ur' ? 'آج' : 'Today'
  if (k === tomorrow) return lang === 'ur' ? 'کل' : 'Tomorrow'
  return fmtLongDay(iso, lang)
}

/** "in 25 min", "in 3 h", "now", "ended" */
export function startsIn(startIso, endIso) {
  const now = Date.now()
  const s = new Date(startIso).getTime()
  const e = new Date(endIso).getTime()
  if (now >= e) return 'Ended'
  if (now >= s) return 'Happening now'
  const mins = Math.round((s - now) / 60000)
  if (mins < 60) return `Starts in ${mins} min`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `Starts in ${hours} h`
  const days = Math.round(hours / 24)
  return days === 1 ? 'Starts tomorrow' : `In ${days} days`
}

export function durationLabel(startIso, endIso) {
  const mins = Math.round((new Date(endIso) - new Date(startIso)) / 60000)
  if (mins < 60) return `${mins} min`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

export function floorLabel(floor) {
  if (floor === 0) return 'Ground floor'
  if (floor == null) return ''
  const s = ['th', 'st', 'nd', 'rd'][floor % 10 > 3 || Math.floor(floor / 10) === 1 ? 0 : floor % 10]
  return `${floor}${s} floor`
}

export function timeAgo(iso) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const h = Math.round(mins / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  return d === 1 ? 'yesterday' : `${d} days ago`
}

/** Convert ISO to value for <input type="datetime-local"> in Karachi time */
export function toLocalInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const p = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ }).formatToParts(d)
  const g = (t) => p.find((x) => x.type === t).value
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour') === '24' ? '00' : g('hour')}:${g('minute')}`
}

/** Karachi is UTC+5 all year (no DST) */
export function fromLocalInput(value) {
  if (!value) return null
  return new Date(`${value}:00+05:00`).toISOString()
}
