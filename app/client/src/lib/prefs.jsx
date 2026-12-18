import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { patch } from './api.js'
import { useAuth } from './auth.jsx'
import { translate } from './i18n.js'

const DEFAULTS = { text: 0, contrast: 'normal', font: 'default', motion: 'auto', lang: 'en', theme: 'system' }
const KEY = 'uh_prefs'
const PrefsContext = createContext(null)

function systemDark() {
  try { return window.matchMedia('(prefers-color-scheme: dark)').matches } catch { return false }
}

/** The theme actually shown: high contrast always uses its own light palette. */
export function resolveTheme(prefs, sysDark = systemDark()) {
  if (prefs.contrast === 'high') return 'light'
  if (prefs.theme === 'dark' || prefs.theme === 'light') return prefs.theme
  return sysDark ? 'dark' : 'light'
}

function readLocal() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return { ...DEFAULTS } }
}

export function PrefsProvider({ children }) {
  const { user, setUser } = useAuth()
  const [prefs, setPrefs] = useState(readLocal)
  const listeners = useRef(new Set())
  const saveTimer = useRef(null)
  const syncedFor = useRef(null)
  const pending = useRef({})
  const [sysDark, setSysDark] = useState(systemDark)

  useEffect(() => {
    let mq
    try { mq = window.matchMedia('(prefers-color-scheme: dark)') } catch { return undefined }
    const on = () => setSysDark(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])

  // When a user signs in, their saved preferences follow them to this device.
  useEffect(() => {
    if (user && syncedFor.current !== user.id) {
      syncedFor.current = user.id
      if (user.prefs && Object.keys(user.prefs).length) setPrefs((p) => ({ ...p, ...user.prefs }))
    }
    if (!user) syncedFor.current = null
  }, [user])

  // Apply to <html>
  useEffect(() => {
    const h = document.documentElement
    h.dataset.text = String(prefs.text)
    h.dataset.contrast = prefs.contrast
    h.dataset.font = prefs.font
    h.dataset.motion = prefs.motion
    const theme = resolveTheme(prefs, sysDark)
    h.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0a1222' : '#13233F')
    h.lang = prefs.lang === 'ur' ? 'ur' : 'en'
    h.dir = prefs.lang === 'ur' ? 'rtl' : 'ltr'
    try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* ignore */ }
  }, [prefs, sysDark])

  const update = useCallback((changes) => {
    setPrefs((p) => {
      const next = { ...p, ...changes }
      listeners.current.forEach((fn) => fn(next, changes))
      return next
    })
    if (user) {
      clearTimeout(saveTimer.current)
      pending.current = { ...pending.current, ...changes }
      saveTimer.current = setTimeout(() => {
        const toSave = pending.current
        pending.current = {}
        patch('/me/prefs', { prefs: toSave }).then((d) => d && d.user && setUser(d.user)).catch(() => {})
      }, 600)
    }
  }, [user, setUser])

  const reset = useCallback(() => update({ ...DEFAULTS, lang: prefs.lang }), [update, prefs.lang])
  const subscribe = useCallback((fn) => { listeners.current.add(fn); return () => listeners.current.delete(fn) }, [])
  const t = useCallback((key) => translate(prefs.lang, key), [prefs.lang])

  const theme = resolveTheme(prefs, sysDark)
  const value = useMemo(() => ({ prefs, update, reset, subscribe, t, lang: prefs.lang, theme }), [prefs, update, reset, subscribe, t, theme])
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>
}

export function usePrefs() {
  return useContext(PrefsContext)
}

export function useT() {
  return useContext(PrefsContext).t
}
