// Usability test mode: runs scripted tasks, measures time, clicks and errors, and stores results.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { post } from './api.js'
import { usePrefs } from './prefs.jsx'

export const LAB_TASKS = [
  {
    id: 'T1-register',
    title: 'Register for a workshop',
    text: 'Find the "Figma for Beginners" workshop and register for it.',
    check: (name, d) => name === 'registered' && /figma/i.test(d?.event?.title || ''),
  },
  {
    id: 'T2-ticket',
    title: 'Open your ticket',
    text: 'Open the ticket for the workshop you just registered for.',
    check: (name, d) => name === 'ticket-opened' && /figma/i.test(d?.event?.title || ''),
  },
  {
    id: 'T3-route',
    title: 'Find a step-free route',
    text: 'You use a wheelchair. Find the office of the HOD Computer Science and show a step-free route to it from the Main Gate.',
    check: (name, d) => name === 'route-shown' && d?.to === 'a-hod-cs' && d?.from === 'main-gate' && d?.stepFree,
  },
  {
    id: 'T4-accessibility',
    title: 'Adjust the display',
    text: 'Make the text larger and switch on high contrast.',
    check: (name, d) => name === 'prefs' && d?.text >= 1 && d?.contrast === 'high',
  },
  {
    id: 'T5-filter',
    title: 'Filter events',
    text: 'Show only career events.',
    check: (name, d) => name === 'events-filtered' && d?.category === 'career',
  },
]

export const SUS_ITEMS = [
  'I think that I would like to use this website frequently.',
  'I found the website unnecessarily complex.',
  'I thought the website was easy to use.',
  'I think that I would need the support of a technical person to be able to use this website.',
  'I found the various functions in this website were well integrated.',
  'I thought there was too much inconsistency in this website.',
  'I would imagine that most people would learn to use this website very quickly.',
  'I found the website very cumbersome to use.',
  'I felt very confident using the website.',
  'I needed to learn a lot of things before I could get going with this website.',
]

export function emitSignal(name, data) {
  window.dispatchEvent(new CustomEvent('uh:signal', { detail: { name, data } }))
}
export function emitUxError(reason) {
  window.dispatchEvent(new CustomEvent('uh:uxerror', { detail: { reason } }))
}

const KEY = 'uh_lab'
const INTERACTIVE = 'a,button,input,select,textarea,label,summary,[role="button"],[role="tab"],[role="option"],[role="switch"],[role="radio"],[role="checkbox"],[tabindex]:not([tabindex="-1"])'
const LabContext = createContext(null)

function load() {
  try { return JSON.parse(sessionStorage.getItem(KEY) || 'null') } catch { return null }
}

export function LabProvider({ children }) {
  const [lab, setLab] = useState(load)
  const { subscribe } = usePrefs()
  const labRef = useRef(lab)
  labRef.current = lab

  useEffect(() => {
    try {
      if (lab) sessionStorage.setItem(KEY, JSON.stringify(lab))
      else sessionStorage.removeItem(KEY)
    } catch { /* ignore */ }
  }, [lab])

  const recordResult = useCallback(async (success, gaveUp) => {
    const cur = labRef.current
    if (!cur || cur.state !== 'running') return
    const task = LAB_TASKS[cur.index]
    const result = { taskId: task.id, success, gaveUp, timeMs: Date.now() - cur.startedAt, clicks: cur.clicks, errors: cur.errors }
    const isLast = cur.index >= LAB_TASKS.length - 1
    setLab({ ...cur, state: success ? 'success' : 'skipped', results: [...cur.results, result] })
    try { await post(`/lab/sessions/${cur.sessionId}/results`, result) } catch { /* kept locally in results */ }
    setTimeout(() => {
      setLab((c) => c && { ...c, index: isLast ? c.index : c.index + 1, state: isLast ? 'sus' : 'brief', clicks: 0, errors: 0 })
    }, success ? 1400 : 600)
  }, [])

  // Success signals from the app
  useEffect(() => {
    const onSignal = (e) => {
      const cur = labRef.current
      if (!cur || cur.state !== 'running') return
      const task = LAB_TASKS[cur.index]
      if (task.check(e.detail.name, e.detail.data)) recordResult(true, false)
    }
    window.addEventListener('uh:signal', onSignal)
    const unsub = subscribe((prefs) => onSignal({ detail: { name: 'prefs', data: prefs } }))
    return () => { window.removeEventListener('uh:signal', onSignal); unsub() }
  }, [subscribe, recordResult])

  // Clicks, misclicks and visible errors
  useEffect(() => {
    const onClick = (e) => {
      const cur = labRef.current
      if (!cur || cur.state !== 'running') return
      if (e.target.closest('[data-lab-panel]')) return
      const miss = !e.target.closest(INTERACTIVE)
      setLab((c) => c && { ...c, clicks: c.clicks + 1, errors: c.errors + (miss ? 1 : 0) })
    }
    const onError = () => {
      if (labRef.current?.state === 'running') setLab((c) => c && { ...c, errors: c.errors + 1 })
    }
    document.addEventListener('click', onClick, true)
    window.addEventListener('uh:uxerror', onError)
    return () => { document.removeEventListener('click', onClick, true); window.removeEventListener('uh:uxerror', onError) }
  }, [])

  const start = useCallback(async (participant) => {
    const device = window.matchMedia('(max-width: 899px)').matches ? 'mobile' : 'desktop'
    const d = await post('/lab/sessions', { participant, device })
    setLab({ sessionId: d.session.id, participant, device, index: 0, state: 'brief', clicks: 0, errors: 0, results: [], startedAt: null })
  }, [])

  const beginTask = useCallback(() => setLab((c) => c && { ...c, state: 'running', startedAt: Date.now(), clicks: 0, errors: 0 }), [])
  const giveUp = useCallback(() => recordResult(false, true), [recordResult])

  const submitSus = useCallback(async (answers) => {
    const cur = labRef.current
    const d = await post(`/lab/sessions/${cur.sessionId}/sus`, { answers })
    try { await post(`/lab/sessions/${cur.sessionId}/finish`) } catch { /* ignore */ }
    setLab({ ...cur, state: 'done', susScore: d.score })
    return d.score
  }, [])

  const end = useCallback(() => setLab(null), [])

  const value = useMemo(() => ({ lab, start, beginTask, giveUp, submitSus, end, task: lab ? LAB_TASKS[lab.index] : null }), [lab, start, beginTask, giveUp, submitSus, end])
  return <LabContext.Provider value={value}>{children}</LabContext.Provider>
}

export function useLab() {
  return useContext(LabContext)
}
