import Campus3D from '../components/Campus3D.jsx'
import {campus} from '../lib/campus.js'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Accessibility, Footprints, MapPin, ArrowDownUp, AlertTriangle, CircleDot, Search, X } from 'lucide-react'
import CampusMap from '../components/CampusMap.jsx'
import { Plate } from '../components/ui.jsx'
import { buildingsById, describeRoute, findRoute, placeNode, resolvePlace, searchPlaces, stepFreeWarning } from '../lib/campus.js'
import { usePrefs } from '../lib/prefs.jsx'
import { emitSignal } from '../lib/lab.jsx'
import { floorLabel } from '../lib/format.js'

/** Accessible combobox for picking a campus place. */
function PlacePicker({ label, value, onChange, placeholder, autoFocus, initialQuery = '' }) {
  const [query, setQuery] = useState(initialQuery)
  const [open, setOpen] = useState(Boolean(initialQuery))
  const [active, setActive] = useState(0)
  const id = useId()
  const inputRef = useRef(null)
  const results = useMemo(() => searchPlaces(query).slice(0, 8), [query])
  const selected = resolvePlace(value)

  useEffect(() => { setActive(0) }, [query])

  const choose = (p) => { onChange(p.id); setQuery(''); setOpen(false) }

  if (selected && !open) {
    return (
      <div className="field">
        <span className="field__label" id={`${id}-l`}>{label}</span>
        <div className="picked">
          <span className="picked__what">
            <Plate buildingId={selected.building} label={selected.name} />
            {selected.building && <span className="picked__floor">{floorLabel(selected.floor)}</span>}
          </span>
          <button type="button" className="icon-btn" aria-label={`Change ${label.toLowerCase()}`} onClick={() => { setOpen(true); setTimeout(() => inputRef.current?.focus(), 0) }}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="field combo">
      <label htmlFor={id}>{label}</label>
      <div className="search-field">
        <Search size={18} aria-hidden="true" />
        <input
          ref={inputRef}
          id={id}
          className="input"
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? `${id}-opt-${active}` : undefined}
          autoComplete="off"
          autoFocus={autoFocus}
          value={query}
          placeholder={placeholder}
          onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, results.length - 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
            else if (e.key === 'Enter' && open && results[active]) { e.preventDefault(); choose(results[active]) }
            else if (e.key === 'Escape') { setOpen(false) }
          }}
        />
      </div>
      {open && (
        <ul id={`${id}-list`} role="listbox" className="combo__list" aria-label={`${label} suggestions`}>
          {results.length === 0 && <li className="combo__empty" role="presentation">No place called "{query}". Try a room number like B-305 or a building name.</li>}
          {results.map((p, i) => (
            <li key={p.id} id={`${id}-opt-${i}`} role="option" aria-selected={i === active} className="combo__opt"
              onMouseDown={(e) => { e.preventDefault(); choose(p) }} onMouseEnter={() => setActive(i)}>
              <span className="combo__code" aria-hidden="true">{buildingsById[p.building]?.code || '•'}</span>
              <span>
                <strong>{p.name}</strong>
                <small>{p.building ? `${p.buildingName}${p.type !== 'building' ? `, ${floorLabel(p.floor).toLowerCase()}` : ''}` : 'Campus entrance'}</small>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function MapPage() {
  const { t } = usePrefs()
  const [params, setParams] = useSearchParams()
  const to = params.get('to') || ''
  const from = params.get('from') || 'main-gate'
  const stepFree = params.get('mode') === 'stepfree'
  const initialQuery = params.get('q') || ''

  const set = (changes) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
    next.delete('q')
    setParams(next, { replace: true })
  }

  const [three,toggle]=useState(false)
  const fromPlace = resolvePlace(from)
  const toPlace = resolvePlace(to)
  const route = useMemo(() => (fromPlace && toPlace ? findRoute(placeNode(fromPlace), placeNode(toPlace), { stepFree }) : null), [fromPlace, toPlace, stepFree])
  const steps = useMemo(() => describeRoute(route, toPlace, fromPlace), [route, toPlace, fromPlace])
  const warning = stepFree ? stepFreeWarning(toPlace) : null
  const shortestUsesStairs = useMemo(() => {
    if (!fromPlace || !toPlace || stepFree) return false
    return findRoute(placeNode(fromPlace), placeNode(toPlace))?.usesStairs
  }, [fromPlace, toPlace, stepFree])

  useEffect(() => {
    if (route) emitSignal('route-shown', { from, to, stepFree })
  }, [route, from, to, stepFree])

  return (
    <div className="map-page">
      <div className="map-page__panel">
        <h1 style={{ fontSize: 'var(--t-xl)' }}>{t('navMap')}</h1>
        <p style={{ color: 'var(--ink-2)', marginTop: 4 }}>Pick where you're going, or tap a building on the map.</p>

        <div className="route-form">
          <PlacePicker label={t('from')} value={from} onChange={(id) => set({ from: id })} placeholder="Where are you now?" />
          <button type="button" className="icon-btn icon-btn--outlined route-form__swap" aria-label="Swap start and destination" disabled={!to}
            onClick={() => set({ from: to, to: from })}>
            <ArrowDownUp size={18} aria-hidden="true" />
          </button>
          <PlacePicker label={t('to')} value={to} onChange={(id) => set({ to: id })} placeholder={t('findPlace')} initialQuery={initialQuery} />
        </div>

        <div className="segmented route-mode" role="group" aria-label="Route type">
          <button type="button" aria-pressed={!stepFree} onClick={() => set({ mode: '' })}><Footprints size={18} aria-hidden="true" /> {t('shortest')}</button>
          <button type="button" aria-pressed={stepFree} onClick={() => set({ mode: 'stepfree' })}><Accessibility size={18} aria-hidden="true" /> {t('stepFree')}</button>
        </div>

        {route ? (
          <section className="route-summary" aria-live="polite" aria-labelledby="dir-h">
            <div className="route-summary__head">
              <div className="route-summary__time num"><strong>{route.minutes} min</strong> walk, about {route.metres} m</div>
              <span className={`status ${stepFree ? 'status--confirmed' : 'status--attended'}`}>{stepFree ? 'No stairs on route' : route.usesStairs ? 'Includes steps' : 'No stairs on route'}</span>
            </div>
            {shortestUsesStairs && <p className="route-hint">This route uses the Central steps. Choose <button type="button" className="link-btn" onClick={() => set({ mode: 'stepfree' })}>{t('stepFree')}</button> to avoid them.</p>}
            {warning && <div className="notice notice--alert" style={{ marginTop: 12 }}><AlertTriangle size={18} aria-hidden="true" /><p>{warning}</p></div>}
            <h2 id="dir-h" className="visually-hidden">{t('directions')}</h2>
            <ol className="steps">
              <li className="steps__item steps__item--start"><CircleDot size={18} aria-hidden="true" /> <span>Start at {fromPlace.name}</span></li>
              {steps.map((s, i) => (
                <li key={i} className={`steps__item steps__item--${s.kind}`}>
                  {s.kind === 'arrive' ? <MapPin size={18} aria-hidden="true" /> : <span className="steps__n num" aria-hidden="true">{i + 1}</span>}
                  <span>{s.text}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : toPlace && fromPlace ? (
          <div className="notice notice--alert" role="alert" style={{ marginTop: 16 }}><AlertTriangle size={18} aria-hidden="true" /><p>No route found between these places{stepFree ? ' without stairs' : ''}.</p></div>
        ) : (
          <div className="map-legend" aria-label="Map key">
            <span><i className="lg lg--path" /> Walkway</span>
            <span><i className="lg lg--stairs" /> Steps</span>
            <span><i className="lg lg--ramp" /> Ramp</span>
            <span><i className="lg lg--route" /> Your route</span>
          </div>
        )}
      </div>

      <div className="map-page__canvas">
        <div className="segmented map-mode"><button aria-pressed={!three} onClick={()=>toggle(false)}>2D map</button><button aria-pressed={three} onClick={()=>toggle(true)}>3D campus</button></div>
        {three?<><Campus3D interactive still path={route} destination={toPlace?.building||null} caption={route?fromPlace.name+' to '+toPlace.name:'Select a building'} onSelect={id=>set({to:'bld:'+id})}/>
        <div className="row-tools">{Object.values(buildingsById).filter(b=>toPlace?.building===b.id).map(b=><select key={b.id} className="select" aria-label="Room in selected building" value={to} onChange={e=>set({to:e.target.value})}><option value={'bld:'+b.id}>{b.name}</option>{campus.places.filter(p=>p.building===b.id).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>)}</div></>:<CampusMap route={route} stepFree={stepFree} fromNode={placeNode(fromPlace)} destBuilding={toPlace?.building}
          onSelectBuilding={(bid) => set({ to: `bld:${bid}` })} />}
        <p className="map-note">Schematic campus plan for the prototype, not to scale.</p>
      </div>
    </div>
  )
}
