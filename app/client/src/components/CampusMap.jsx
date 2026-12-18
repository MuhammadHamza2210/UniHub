import { useMemo } from 'react'
import { campus, routePoints } from '../lib/campus.js'

const N = campus.nodes

function pathD(points) {
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ')
}

/**
 * Campus drawn as a route diagram. Buildings are selectable (click or Enter/Space).
 */
export default function CampusMap({ route, stepFree, fromNode, destBuilding, onSelectBuilding, highlight = [] }) {
  const pts = useMemo(() => routePoints(route), [route])
  const d = pathD(pts)
  const length = useMemo(() => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0), [pts])
  const routeColour = stepFree ? 'var(--route)' : 'var(--signal)'
  const end = pts[pts.length - 1]
  const start = fromNode ? N[fromNode] : null

  return (
    <svg className="campus-map" viewBox={`0 0 ${campus.width} ${campus.height}`} role="group" aria-label="Campus map. Select a building to get directions.">
      <defs>
        <pattern id="lawn" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="var(--map-lawn)" />
          <circle cx="4" cy="4" r="1.2" fill="var(--map-lawn-dot)" />
        </pattern>
      </defs>

      <rect width={campus.width} height={campus.height} fill="var(--map-ground)" rx="18" />
      {/* green spaces */}
      <rect x="40" y="40" width="330" height="110" rx="14" fill="url(#lawn)" />
      <rect x="440" y="40" width="230" height="95" rx="14" fill="url(#lawn)" />
      <rect x="380" y="395" width="55" height="150" rx="10" fill="url(#lawn)" />
      <text x="205" y="100" className="map-area-label" textAnchor="middle">Central lawn</text>

      {/* walkways */}
      {campus.edges.map(([a, b, kind, label]) => {
        const [x1, y1] = N[a]
        const [x2, y2] = N[b]
        const key = `${a}-${b}`
        if (kind === 'stairs') {
          return (
            <g key={key}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--map-path)" strokeWidth="12" strokeLinecap="round" />
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--map-stairs)" strokeWidth="12" strokeDasharray="3 7" />
              <text transform={`translate(${x1 - 16} ${(y1 + y2) / 2}) rotate(-90)`} className="map-path-label" textAnchor="middle">{label}</text>
            </g>
          )
        }
        return (
          <g key={key}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={kind === 'ramp' ? 'var(--map-ramp)' : 'var(--map-path)'} strokeWidth="12" strokeLinecap="round" />
            {kind === 'ramp' && <text transform={`translate(${x1 + 20} ${(y1 + y2) / 2}) rotate(-90)`} textAnchor="middle" className="map-path-label map-path-label--ramp">{label}</text>}
          </g>
        )
      })}

      {/* buildings */}
      {campus.buildings.map((b) => {
        const [x, y, w, h] = b.rect
        const isDest = destBuilding === b.id
        const isHi = highlight.includes(b.id)
        const small = h < 80
        return (
          <g
            key={b.id}
            className={`map-bld ${isDest ? 'is-dest' : ''} ${isHi ? 'is-hi' : ''}`}
            role="button"
            tabIndex={0}
            aria-label={`${b.name}${b.lift ? '' : ', no lift'}`}
            aria-pressed={isDest}
            onClick={() => onSelectBuilding?.(b.id)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectBuilding?.(b.id) } }}
          >
            <rect x={x} y={y} width={w} height={h} rx="8" className="map-bld__body" />
            <rect x={x + 8} y={y + 8} width={small ? 30 : 36} height={small ? 24 : 30} rx="4" className="map-bld__code-bg" />
            <text x={x + 8 + (small ? 15 : 18)} y={y + (small ? 26 : 29)} textAnchor="middle" className="map-bld__code">{b.code}</text>
            <text x={x + (small ? 46 : 12)} y={small ? y + 26 : y + h / 2 + 10} className="map-bld__name">{b.name}</text>
            {!b.lift && <text x={x + w - 10} y={y + 26} textAnchor="end" className="map-bld__flag">No lift</text>}
          </g>
        )
      })}

      {/* gate */}
      <g aria-hidden="true">
        <rect x={N.gate[0] - 42} y={N.gate[1] - 44} width="84" height="28" rx="4" fill="var(--plate-code)" stroke="var(--plate-line)" strokeWidth="1.5" />
        <text x={N.gate[0]} y={N.gate[1] - 25} textAnchor="middle" className="map-gate">Main Gate</text>
      </g>

      {/* route */}
      {route && pts.length > 1 && (
        <g aria-hidden="true">
          <path d={d} fill="none" stroke="var(--ink)" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
          <path
            key={d + stepFree}
            d={d}
            fill="none"
            stroke={routeColour}
            strokeWidth="10"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="map-route"
            style={{ strokeDasharray: length, strokeDashoffset: length, '--len': length }}
          />
        </g>
      )}

      {start && (
        <g aria-hidden="true" transform={`translate(${start[0]} ${start[1]})`}>
          <circle r="15" className="map-start-pulse" fill="none" stroke="var(--focus)" strokeWidth="3" />
          <circle r="15" fill="var(--surface)" stroke="var(--ink)" strokeWidth="5" />
          <circle r="5" fill="var(--ink)" />
        </g>
      )}
      {route && end && (
        <g aria-hidden="true" transform={`translate(${end[0]} ${end[1]})`}>
          <ellipse className="map-pin-shadow" cx="0" cy="2" rx="10" ry="3" fill="rgba(0,0,0,0.25)" />
          <g className="map-pin" key={`${end[0]}-${end[1]}`}>
            <path d="M0 0 C -14 -18 -20 -26 -20 -36 A 20 20 0 1 1 20 -36 C 20 -26 14 -18 0 0 Z" fill="var(--alert)" stroke="#fff" strokeWidth="3" />
            <circle cy="-36" r="7" fill="#fff" />
          </g>
        </g>
      )}
    </svg>
  )
}
