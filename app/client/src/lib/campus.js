import campus from '../data/campus.json'

export { campus }

// 1 map unit ≈ 0.5 m; average walking speed ≈ 75 m/min
const METRES_PER_UNIT = 0.5
const WALK_M_PER_MIN = 75

export const buildingsById = Object.fromEntries(campus.buildings.map((b) => [b.id, b]))
export const placesById = Object.fromEntries(campus.places.map((p) => [p.id, p]))

export function placeNode(place) {
  if (!place) return null
  if (place.node) return place.node
  return buildingsById[place.building]?.entry
}

export function searchPlaces(query) {
  const q = query.trim().toLowerCase()
  const all = [
    ...campus.places.map((p) => ({ ...p, kind: 'place', buildingName: buildingsById[p.building]?.name || '' })),
    ...campus.buildings
      .filter((b) => !campus.places.some((p) => p.name === b.name))
      .map((b) => ({ id: `bld:${b.id}`, name: b.name, building: b.id, floor: 0, type: 'building', kind: 'building', buildingName: b.name })),
  ]
  if (!q) return all
  return all
    .map((p) => {
      const hay = `${p.name} ${p.buildingName} ${buildingsById[p.building]?.code || ''}`.toLowerCase()
      const score = hay.startsWith(q) ? 0 : hay.includes(` ${q}`) ? 1 : hay.includes(q) ? 2 : 9
      return { p, score }
    })
    .filter((x) => x.score < 9)
    .sort((a, b) => a.score - b.score || a.p.name.localeCompare(b.p.name))
    .map((x) => x.p)
}

export function resolvePlace(id) {
  if (!id) return null
  if (id.startsWith('bld:')) {
    const b = buildingsById[id.slice(4)]
    return b ? { id, name: b.name, building: b.id, floor: 0, type: 'building' } : null
  }
  return placesById[id] || null
}

function dist(a, b) {
  const [x1, y1] = campus.nodes[a]
  const [x2, y2] = campus.nodes[b]
  return Math.hypot(x2 - x1, y2 - y1)
}

const adjacency = (() => {
  const adj = {}
  for (const [a, b, kind, label] of campus.edges) {
    const len = dist(a, b)
    ;(adj[a] ||= []).push({ to: b, kind, label, len })
    ;(adj[b] ||= []).push({ to: a, kind, label, len })
  }
  return adj
})()

/** Dijkstra over the walkway graph. stepFree skips edges with stairs. */
export function findRoute(fromNode, toNode, { stepFree = false } = {}) {
  if (!fromNode || !toNode) return null
  const distTo = { [fromNode]: 0 }
  const prev = {}
  const done = new Set()
  const queue = [fromNode]
  while (queue.length) {
    queue.sort((a, b) => distTo[a] - distTo[b])
    const u = queue.shift()
    if (done.has(u)) continue
    done.add(u)
    if (u === toNode) break
    for (const e of adjacency[u] || []) {
      if (stepFree && e.kind === 'stairs') continue
      const nd = distTo[u] + e.len
      if (distTo[e.to] === undefined || nd < distTo[e.to]) {
        distTo[e.to] = nd
        prev[e.to] = { node: u, edge: e }
        queue.push(e.to)
      }
    }
  }
  if (distTo[toNode] === undefined) return null
  const nodes = [toNode]
  const edges = []
  let cur = toNode
  while (cur !== fromNode) {
    edges.unshift(prev[cur].edge)
    cur = prev[cur].node
    nodes.unshift(cur)
  }
  const metres = Math.round(distTo[toNode] * METRES_PER_UNIT)
  return { nodes, edges, metres, minutes: Math.max(1, Math.round(metres / WALK_M_PER_MIN)), usesStairs: edges.some((e) => e.kind === 'stairs') }
}

function heading(a, b) {
  const [x1, y1] = campus.nodes[a]
  const [x2, y2] = campus.nodes[b]
  const dx = x2 - x1
  const dy = y2 - y1
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'east' : 'west'
  return dy > 0 ? 'south' : 'north'
}

const TURN = {
  'north>east': 'right', 'east>south': 'right', 'south>west': 'right', 'west>north': 'right',
  'north>west': 'left', 'west>south': 'left', 'south>east': 'left', 'east>north': 'left',
}

/** Turn-by-turn steps in plain language. */
export function describeRoute(route, destination, origin) {
  if (!route) return []
  const steps = []
  let i = 0
  let lastHeading = null
  while (i < route.edges.length) {
    const e = route.edges[i]
    const a = route.nodes[i]
    const h = heading(a, route.nodes[i + 1])
    let len = e.len
    let j = i + 1
    // merge straight segments of the same kind
    while (j < route.edges.length && route.edges[j].kind === e.kind && heading(route.nodes[j], route.nodes[j + 1]) === h) {
      len += route.edges[j].len
      j++
    }
    const m = Math.max(10, Math.round((len * METRES_PER_UNIT) / 10) * 10)
    let text
    if (e.kind === 'stairs') text = `Take the ${e.label || 'steps'} ${h === 'north' ? 'up' : 'down'} (${m} m)`
    else if (e.kind === 'ramp') text = `Use the ${e.label || 'ramp'} heading ${h} (${m} m)`
    else if (!lastHeading) text = `From ${origin?.name || 'the start'}, walk ${h} for ${m} m`
    else if (TURN[`${lastHeading}>${h}`]) text = `Turn ${TURN[`${lastHeading}>${h}`]} and walk ${h} for ${m} m`
    else text = `Continue ${h} for ${m} m`
    steps.push({ text, kind: e.kind })
    lastHeading = h
    i = j
  }
  if (destination) {
    const b = buildingsById[destination.building]
    if (b) {
      let enter = `Enter ${b.name}`
      if (destination.floor > 0) {
        enter += b.lift ? ` and take the lift to the ${ordinal(destination.floor)} floor` : ` and take the stairs to the ${ordinal(destination.floor)} floor`
      }
      steps.push({ text: `${enter}. ${destination.type === 'building' ? '' : `${destination.name} is there.`}`.trim(), kind: 'arrive' })
    } else {
      steps.push({ text: `You have arrived at ${destination.name}.`, kind: 'arrive' })
    }
  }
  return steps
}

export function stepFreeWarning(destination) {
  if (!destination) return null
  const b = buildingsById[destination.building]
  if (b && !b.lift && destination.floor > 0) {
    return `${b.name} has no lift, so the ${ordinal(destination.floor)} floor cannot be reached without stairs. Contact Student Affairs (Admin Block, ground floor) to arrange an accessible room.`
  }
  return null
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'][n % 10 > 3 || Math.floor(n / 10) === 1 ? 0 : n % 10]
  return `${n}${s}`
}

export function routePoints(route) {
  return route ? route.nodes.map((n) => campus.nodes[n]) : []
}
