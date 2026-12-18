// Small motion helpers built on CSS and IntersectionObserver (no animation library).
// Every helper falls back to the final state when the user prefers reduced motion.
import { useEffect, useMemo, useRef, useState } from 'react'
import { usePrefs } from './prefs.jsx'

function systemReduce() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

export function useReducedMotion() {
  const { prefs } = usePrefs()
  const [sys, setSys] = useState(systemReduce)
  useEffect(() => {
    let mq
    try { mq = window.matchMedia('(prefers-reduced-motion: reduce)') } catch { return undefined }
    const on = () => setSys(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return prefs.motion === 'reduce' || sys
}

/** Adds `is-in` to every [data-reveal] element inside rootRef when it scrolls into view. */
export function useRevealAll(rootRef, deps = []) {
  const reduce = useReducedMotion()
  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const items = [...root.querySelectorAll('[data-reveal]:not(.is-in)')]
    if (reduce || typeof IntersectionObserver === 'undefined') {
      items.forEach((el) => el.classList.add('is-in'))
      return undefined
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target) }
      })
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 })
    items.forEach((el) => io.observe(el))
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, ...deps])
}

/** True once the element has been on screen. */
export function useInView(ref, { once = true, threshold = 0.3 } = {}) {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    if (typeof IntersectionObserver === 'undefined') { setInView(true); return undefined }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setInView(true); if (once) io.disconnect() }
      else if (!once) setInView(false)
    }, { threshold })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, once, threshold])
  return inView
}

/** Number that counts up from 0 the first time it is visible. */
export function CountUp({ value, duration = 1200, suffix = '', className }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const inView = useInView(ref, { threshold: 0.5 })
  const target = Number(value) || 0
  const [shown, setShown] = useState(reduce ? target : 0)

  useEffect(() => {
    if (reduce) { setShown(target); return undefined }
    if (!inView) return undefined
    let raf = 0
    const start = performance.now()
    const step = (now) => {
      const p = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(Math.round(target * eased))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [inView, target, duration, reduce])

  return (
    <span ref={ref} className={className}>
      <span aria-hidden="true" className="num">{shown}{suffix}</span>
      <span className="visually-hidden">{target}{suffix}</span>
    </span>
  )
}

/** Text that flips in character by character, like a split-flap departure board. */
export function SplitFlap({ text, delay = 0, step = 28, className = '' }) {
  const chars = useMemo(() => [...String(text ?? '')], [text])
  return (
    <span className={`flap ${className}`}>
      <span className="visually-hidden">{text}</span>
      {chars.map((c, i) => (
        <span key={`${text}-${i}`} className="flap__c" aria-hidden="true" style={{ animationDelay: `${delay + i * step}ms` }}>
          {c === ' ' ? ' ' : c}
        </span>
      ))}
    </span>
  )
}

const BURST_COLOURS = ['#f2b705', '#0b7a75', '#2453c7', '#c8102e', '#6a3fb5', '#ffffff']

/** A short celebratory burst of small squares. Render it with a changing `key` to replay. */
export function Burst({ count = 16 }) {
  const reduce = useReducedMotion()
  const bits = useMemo(() => Array.from({ length: count }, (_, i) => ({
    a: `${Math.round((360 / count) * i + Math.random() * 14)}deg`,
    d: `${-(48 + Math.random() * 46)}px`,
    c: BURST_COLOURS[i % BURST_COLOURS.length],
  })), [count])
  if (reduce) return null
  return (
    <span className="burst" aria-hidden="true">
      {bits.map((b, i) => <i key={i} style={{ '--a': b.a, '--d': b.d, '--c': b.c }} />)}
    </span>
  )
}
