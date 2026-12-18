// A small 3D model of the campus, built with CSS 3D transforms from the same data as the campus map.
// It turns slowly like an architect's model; visitors can drag it, and pause it (WCAG 2.2.2).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { campus, buildingsById, findRoute } from '../lib/campus.js'
import { useReducedMotion } from '../lib/motion.jsx'

const N = campus.nodes
const W = campus.width
const H = campus.height
const TILT = 58
const LAWNS = [[40, 40, 330, 110], [440, 40, 230, 95], [380, 395, 55, 150]]
const TREES = [[70, 70], [120, 118], [175, 66], [250, 120], [320, 72], [345, 128], [470, 62], [540, 110], [610, 58], [650, 112], [395, 430], [418, 505], [30, 300], [30, 370], [960, 330], [960, 400], [690, 640]]
const LABELS = { gate: 'Main Gate', 'block-a': 'Academic Block A', library: 'Central Library', auditorium: 'Main Auditorium' }

const heightOf = (b) => (b.id === 'parking' ? 3 : 24 + (b.floors || 1) * 26)

function Building({ b, dest }) {
  const [x, y, w, d] = b.rect
  const h = heightOf(b)
  const flat = b.id === 'parking'
  return (
    <div data-building={b.id} title={b.name} className={`c3d__bld ${dest ? 'is-dest' : ''} ${flat ? 'is-flat' : ''} c3d__bld--${b.id}`} style={{ left: x, top: y, width: w, height: d, '--h': `${h}px` }}>
      <div className="c3d__shadow" />
      {!flat && (
        <>
          <div className="c3d__wall c3d__wall--n" style={{ width: w, height: h }} />
          <div className="c3d__wall c3d__wall--s" style={{ width: w, height: h, top: d }} />
          <div className="c3d__wall c3d__wall--w" style={{ width: h, height: d }} />
          <div className="c3d__wall c3d__wall--e" style={{ width: h, height: d, left: w }} />
        </>
      )}
      <div className="c3d__roof">
        <span className="c3d__code">{b.code}</span>
      </div>
      {b.id === 'mosque' && <div className="c3d__bb c3d__dome" style={{ left: w / 2, top: d / 2, '--z': `${h}px` }}><i /></div>}
    </div>
  )
}

function Billboard({ x, y, z, children, className = '' }) {
  return (
    <div className={`c3d__bb ${className}`} style={{ left: x, top: y, '--z': `${z}px` }}>
      {children}
    </div>
  )
}

export default function Campus3D({destination="block-a",path,interactive=false,onSelect,caption,still=false}) {
  const reduce = useReducedMotion()
  const stage = useRef(null)
  const [scale, setScale] = useState(0.5)
  const [paused, setPaused] = useState(still)
  const [drag, setDrag] = useState(0)
  const [dragging, setDragging] = useState(false)
  const start = useRef(null)

  // Fit the 1000 x 700 model inside the stage at any width.
  useEffect(() => {
    const el = stage.current
    if (!el) return undefined
    const fit = () => setScale(Math.min(el.clientWidth / 1270, el.clientHeight / 720, 0.95))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const [zoom,zoomTo]=useState(1)
  const [night,setNight]=useState(document.documentElement.dataset.theme==='dark')
  const dest=buildingsById[destination]||buildingsById['block-a']
  const preview = useMemo(() => findRoute('gate', dest.entry, { stepFree: true }), [dest])
  const route=interactive?path:preview
  const routeD = route ? route.nodes.map((n, i) => `${i ? 'L' : 'M'}${N[n][0]} ${N[n][1]}`).join(' ') : ''


  const onDown = (e) => {
    start.current = { x: e.clientX, drag, id:e.target.closest("[data-building]")?.dataset.building }
    setDragging(true)
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e) => {
    if (!start.current) return
    setDrag(start.current.drag + (e.clientX - start.current.x) * 0.35)
  }
  const onUp = e => {
    if(e.type==='pointerup'&&start.current?.id&&Math.abs(e.clientX-start.current.x)<6)onSelect?.(start.current.id)
    start.current = null; setDragging(false) }

  const spinning = !reduce && !paused && !dragging
  const center = (b) => [b.rect[0] + b.rect[2] / 2, b.rect[1] + b.rect[3] / 2]

  return (
    <div className={night?"c3d night":"c3d day"}>
      <div
        ref={stage}
        className={`c3d__stage ${dragging ? 'is-dragging' : ''}`}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        role="img"
        aria-label={caption||"Illustrative 3D campus model"}
      >
        <div
          className={`c3d__scene ${spinning ? '' : 'is-paused'} ${reduce ? 'is-still' : ''}`}
          style={{ '--s': scale*zoom, '--drag': `${drag}deg`, '--tilt': `${TILT}deg`, width: W, height: H, marginLeft: -W / 2, marginTop: -H / 2 }}
          aria-hidden="true"
        >
          {/* model base with thickness, like an architect's table model */}
          <div className="c3d__base c3d__base--s" style={{ width: W, top: H }} />
          <div className="c3d__base c3d__base--e" style={{ height: H, left: W }} />
          <div className="c3d__base c3d__base--n" style={{ width: W }} />
          <div className="c3d__base c3d__base--w" style={{ height: H }} />

          <svg className="c3d__ground" viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
            <rect width={W} height={H} rx="22" className="c3d__plot" />
            {LAWNS.map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} rx="14" className="c3d__lawn" />)}
            {campus.edges.map(([a, b, kind]) => (
              <line key={`${a}-${b}`} x1={N[a][0]} y1={N[a][1]} x2={N[b][0]} y2={N[b][1]} className={`c3d__path c3d__path--${kind}`} />
            ))}
            {routeD && (
              <>
                <path d={routeD} className="c3d__route-glow" />
                <path d={routeD} className="c3d__route" />
                <circle r={paused||reduce?0:9} className="c3d__walker">
                  {!reduce && !paused && <animateMotion dur="7s" repeatCount="indefinite" path={routeD} keyPoints="0;1" keyTimes="0;1" calcMode="linear" />}
                </circle>
              </>
            )}
            <circle cx={N.gate[0]} cy={N.gate[1]} r="16" className="c3d__gate" />
          </svg>

          {campus.buildings.map((b) => <Building key={b.id} b={b} dest={b.id === destination} />)}

          {TREES.map(([x, y], i) => (
            <Billboard key={i} x={x} y={y} z={0} className="c3d__tree"><i style={{ '--t': `${(i % 4) * 0.15}` }} /></Billboard>
          ))}

          {Object.entries(LABELS).map(([id, text]) => {
            const b = buildingsById[id]
            const [x, y] = b ? center(b) : N.gate
            const z = b ? heightOf(b) + 14 : 24
            return (
              <Billboard key={id} x={x} y={y} z={z} className={`c3d__label ${id === destination ? 'is-dest' : ''}`}>
                <span>{b && <b>{b.code}</b>}{text}</span>
              </Billboard>
            )
          })}
          {destination&&<Billboard x={center(dest)[0]} y={center(dest)[1]} z={heightOf(dest) + 58} className="c3d__pin"><i /></Billboard>}
        </div>
      </div>

      <div className="c3d__bar">
        <span className="c3d__legend"><i className="c3d__legend-route" /> {caption||"Step-free route from Main Gate"}</span>
        <span className="c3d__controls">
          <button className="c3d__btn" aria-label="Zoom out" disabled={zoom<=.8} onClick={()=>zoomTo(Math.max(.8,zoom-.2))}>−</button>
          <button className="c3d__btn" aria-label="Zoom in" disabled={zoom>=1.6} onClick={()=>zoomTo(Math.min(1.6,zoom+.2))}>+</button>
          <button className="c3d__btn" aria-label="Campus lighting" aria-pressed={night} onClick={()=>setNight(!night)}>{night?'☀':'☾'}</button>
          {!reduce && (
            <button type="button" className="c3d__btn" onClick={() => setPaused((p) => !p)} aria-pressed={paused} aria-label={paused ? 'Play the 3D model' : 'Pause the 3D model'}>
              {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
            </button>
          )}
          <button type="button" className="c3d__btn" onClick={() => {setDrag(0);zoomTo(1)}} aria-label="Reset the view"><RotateCcw size={16} aria-hidden="true" /></button>
        </span>
      </div>
      <p className="c3d__hint" aria-hidden="true">Drag to turn the model</p>
    </div>
  )
}
