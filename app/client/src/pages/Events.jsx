import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, X, CalendarX2 } from 'lucide-react'
import EventRow from '../components/EventRow.jsx'
import { PageHead, PageLoading, EmptyState } from '../components/ui.jsx'
import { get } from '../lib/api.js'
import { usePrefs } from '../lib/prefs.jsx'
import { dayKey, relativeDayLabel } from '../lib/format.js'
import { emitSignal } from '../lib/lab.jsx'
import { useToast } from '../lib/toast.jsx'

const CATEGORIES = ['workshop', 'seminar', 'society', 'career', 'sports', 'cultural']
const DEPARTMENTS = ['Computer Science', 'Software Engineering', 'Management Sciences', 'Electrical Engineering', 'Humanities']

function range(when) {
  const now = new Date()
  const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0)
  const day = 86400000
  if (when === 'today') return { from: startOfDay.toISOString(), to: new Date(startOfDay.getTime() + day).toISOString() }
  if (when === 'week') return { from: now.toISOString(), to: new Date(startOfDay.getTime() + 7 * day).toISOString() }
  if (when === 'next') return { from: new Date(startOfDay.getTime() + 7 * day).toISOString(), to: new Date(startOfDay.getTime() + 14 * day).toISOString() }
  return {}
}

export default function Events() {
  const { t, lang } = usePrefs()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || ''
  const category = params.get('category') || ''
  const department = params.get('department') || ''
  const when = params.get('when') || ''
  const available = params.get('available') === '1'
  const past = params.get('past') === '1'
  const [gallery,showGallery]=useState(true)
  const [query, setQuery] = useState(q)
  const [events, setEvents] = useState(null)
  const [showFilters, setShowFilters] = useState(false)
  const debounce = useRef(null)

  useEffect(() => setQuery(q), [q])

  const set = (changes) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
    setParams(next, { replace: true })
    if ('category' in changes) emitSignal('events-filtered', { category: changes.category || '' })
  }

  useEffect(() => {
    const ctrl = new AbortController()
    const sp = new URLSearchParams()
    if (q) sp.set('q', q)
    if (category) sp.set('category', category)
    if (department) sp.set('department', `${department},All`)
    if (available) sp.set('available', '1')
    if (past) sp.set('past', '1')
    const r = past ? {} : range(when)
    if (r.from) sp.set('from', r.from)
    if (r.to) sp.set('to', r.to)
    setEvents(null)
    get(`/events?${sp}`, { signal: ctrl.signal })
      .then((d) => setEvents(past ? [...d.events].reverse() : d.events))
      .catch((err) => { if (err.name !== 'AbortError') { setEvents([]); toast.show(err.message, { tone: 'error' }) } })
    return () => ctrl.abort()
  }, [q, category, department, when, available, past, toast])

  const groups = useMemo(() => {
    if (!events) return []
    const map = new Map()
    for (const e of events) {
      const k = dayKey(e.startAt)
      if (!map.has(k)) map.set(k, { key: k, label: relativeDayLabel(e.startAt, lang), items: [] })
      map.get(k).items.push(e)
    }
    return [...map.values()]
  }, [events, lang])

  const activeCount = [category, department, when, available].filter(Boolean).length
  const onSearch = (v) => {
    setQuery(v)
    clearTimeout(debounce.current)
    debounce.current = setTimeout(() => set({ q: v.trim() }), 300)
  }

  return (
    <div>
      <PageHead title={t('navEvents')} intro="Find your next workshop, talk or society event. Full events have a waitlist." />

      <div className="filters" role="search" aria-label="Filter events">
        <div className="filters__row">
          <div className="search-field">
            <Search size={18} aria-hidden="true" />
            <label htmlFor="ev-q" className="visually-hidden">{t('searchEvents')}</label>
            <input id="ev-q" type="search" className="input" value={query} onChange={(e) => onSearch(e.target.value)} placeholder={t('searchPlaceholder')} />
          </div>
          <div className="segmented" role="group" aria-label="Upcoming or past">
            <button type="button" aria-pressed={!past} onClick={() => set({ past: '' })}>{t('upcoming')}</button>
            <button type="button" aria-pressed={past} onClick={() => set({ past: '1', when: '' })}>{t('past')}</button>
          </div>
          <button type="button" className="btn btn--ghost filters__toggle" aria-expanded={showFilters} aria-controls="more-filters" onClick={() => setShowFilters((s) => !s)}>
            <SlidersHorizontal size={18} aria-hidden="true" /> Filters {activeCount > 0 && <span className="badge" style={{ background: 'var(--ink)' }}>{activeCount}</span>}
          </button>
        </div>

        <div className="chips" role="group" aria-label="Event type">
          <button type="button" className="chip" aria-pressed={!category} onClick={() => set({ category: '' })}>{t('allTypes')}</button>
          {CATEGORIES.map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={category === c} onClick={() => set({ category: category === c ? '' : c })}>
              <span className={`chip__dot cat--${c}`} style={{ background: 'var(--cat)' }} aria-hidden="true" /> {t(c)}
            </button>
          ))}
        </div>

        <div id="more-filters" className={`filters__more ${showFilters ? 'is-open' : ''}`}>
          <div className="field">
            <label htmlFor="ev-dept">{t('department')}</label>
            <select id="ev-dept" className="select" value={department} onChange={(e) => set({ department: e.target.value })}>
              <option value="">{t('allDepartments')}</option>
              {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
            </select>
          </div>
          {!past && (
            <div className="field">
              <span className="field__label" id="when-l">Date</span>
              <div className="segmented" role="group" aria-labelledby="when-l">
                {[['', t('anyDate')], ['today', t('today')], ['week', t('thisWeek')], ['next', t('nextWeek')]].map(([v, label]) => (
                  <button key={v || 'any'} type="button" aria-pressed={when === v} onClick={() => set({ when: v })}>{label}</button>
                ))}
              </div>
            </div>
          )}
          <div className="switch-row" style={{ minHeight: 48, alignSelf: 'end' }}>
            <span id="avail-l" style={{ fontWeight: 700, fontSize: 'var(--t-sm)' }}>{t('onlyAvailable')}</span>
            <button type="button" role="switch" className="switch" aria-checked={available} aria-labelledby="avail-l" onClick={() => set({ available: available ? '' : '1' })} />
          </div>
        </div>
      </div>

      <div className="segmented gallery-mode" role="group" aria-label="Event layout"><button aria-pressed={gallery} onClick={()=>showGallery(true)}>Gallery</button><button aria-pressed={!gallery} onClick={()=>showGallery(false)}>List</button></div>
      <p className="results-count" aria-live="polite">
        {events && (
          <>
            {events.length} {events.length === 1 ? 'event' : 'events'}
            {(activeCount > 0 || q) && (
              <button type="button" className="link-btn" style={{ marginInlineStart: 12 }} onClick={() => { setQuery(''); setParams(past ? { past: '1' } : {}, { replace: true }); emitSignal('events-filtered', { category: '' }) }}>
                <X size={14} aria-hidden="true" style={{ display: 'inline', verticalAlign: '-2px' }} /> {t('clearFilters')}
              </button>
            )}
          </>
        )}
      </p>

      {!events ? <PageLoading /> : events.length === 0 ? (
        <EmptyState icon={CalendarX2} title="No events match these filters"
          action={<button type="button" className="btn btn--primary" onClick={() => { setQuery(''); setParams({}, { replace: true }) }}>{t('clearFilters')}</button>}>
          Try another type or date, or clear the filters to see everything coming up.
        </EmptyState>
      ) : (
        groups.map((g) => (
          <section key={g.key} className="day-group" aria-labelledby={`d-${g.key}`}>
            <h2 id={`d-${g.key}`} className="day-group__label">{g.label}</h2>
            <div className={gallery?"event-gallery":"event-list"}>{g.items.map((e) => <EventRow key={e.id} event={e} gallery={gallery} />)}</div>
          </section>
        ))
      )}
    </div>
  )
}
