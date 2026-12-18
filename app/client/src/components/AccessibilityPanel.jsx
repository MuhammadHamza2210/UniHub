import { useEffect, useRef, useState } from 'react'
import { X, RotateCcw } from 'lucide-react'
import { usePrefs } from '../lib/prefs.jsx'

function Switch({ id, label, hint, checked, onChange }) {
  return (
    <div className="switch-row">
      <span className="switch-row__text" id={`${id}-l`}>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <button type="button" role="switch" className="switch" aria-checked={checked} aria-labelledby={`${id}-l`} onClick={() => onChange(!checked)} />
    </div>
  )
}

/** Light / Dark / Auto theme choice with small swatches. */
export function ThemePicker({ idPrefix = 'th' }) {
  const { prefs, update, t } = usePrefs()
  const options = [['light', t('themeLight')], ['dark', t('themeDark')], ['system', t('themeSystem')]]
  const current = prefs.theme || 'system'
  return (
    <div>
      <div className="theme-pick" role="group" aria-labelledby={`${idPrefix}-theme`}>
        {options.map(([v, label]) => (
          <button key={v} type="button" aria-pressed={current === v} onClick={() => update({ theme: v })} disabled={prefs.contrast === 'high'}>
            <span className={`theme-pick__swatch theme-pick__swatch--${v}`} aria-hidden="true"><i /><i /></span>
            {label}
          </button>
        ))}
      </div>
      {prefs.contrast === 'high' && <p className="field__hint" style={{ marginTop: 6 }}>High contrast uses its own black-on-white theme. Turn it off to choose a theme.</p>}
    </div>
  )
}

export default function AccessibilityPanel({ open, onClose }) {
  const { prefs, update, reset, t } = usePrefs()
  const [blue,setBlue]=useState(()=>{try{return localStorage.getItem('uh-blue')==='yes'}catch{return false}})
  function palette(v){
    setBlue(v);document.documentElement.classList.toggle('blue-map',v)
    try{localStorage.setItem('uh-blue',v?'yes':'no')}catch{}
  }
  const panelRef = useRef(null)
  const lastFocus = useRef(null)

  useEffect(() => {
    if (!open) return
    lastFocus.current = document.activeElement
    const panel = panelRef.current
    panel?.querySelector('button')?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && panel) {
        const items = panel.querySelectorAll('button, [href], input, select')
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); lastFocus.current?.focus?.() }
  }, [open, onClose])

  if (!open) return null
  const sizes = [
    { v: 0, label: 'A', px: '1rem', name: 'Default' },
    { v: 1, label: 'A', px: '1.15rem', name: 'Large' },
    { v: 2, label: 'A', px: '1.3rem', name: 'Larger' },
    { v: 3, label: 'A', px: '1.5rem', name: 'Largest' },
  ]

  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <div className="drawer" role="dialog" aria-modal="true" aria-labelledby="a11y-title" ref={panelRef}>
        <div className="drawer__head">
          <h2 id="a11y-title" style={{ fontSize: 'var(--t-lg)' }}>{t('accessibility')}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('close')}><X aria-hidden="true" /></button>
        </div>
        <div className="drawer__body">
          <section className="drawer__section" aria-labelledby="a11y-size">
            <h3 id="a11y-size">{t('textSize')}</h3>
            <div className="text-steps" role="group" aria-labelledby="a11y-size">
              {sizes.map((s) => (
                <button key={s.v} type="button" aria-pressed={prefs.text === s.v} onClick={() => update({ text: s.v })} aria-label={s.name} style={{ fontSize: s.px }}>
                  {s.label}
                </button>
              ))}
            </div>
          </section>

          <section className="drawer__section" aria-labelledby="a11y-theme">
            <h3 id="a11y-theme">{t('theme')}</h3>
            <ThemePicker idPrefix="a11y" />
          </section>

          <section className="drawer__section" aria-label="Display">
            <Switch id="sw-blue" label="Blue and amber" hint="Distinguish routes and alerts without relying on red and green." checked={blue} onChange={palette}/>
            <Switch id="sw-contrast" label={t('highContrast')} hint="Black on white with stronger borders" checked={prefs.contrast === 'high'} onChange={(v) => update({ contrast: v ? 'high' : 'normal' })} />
            <Switch id="sw-font" label={t('dyslexiaFont')} hint="OpenDyslexic with wider spacing" checked={prefs.font === 'dyslexic'} onChange={(v) => update({ font: v ? 'dyslexic' : 'default' })} />
            <Switch id="sw-motion" label={t('reduceMotion')} hint="Turns off animations" checked={prefs.motion === 'reduce'} onChange={(v) => update({ motion: v ? 'reduce' : 'auto' })} />
          </section>

          <section className="drawer__section" aria-labelledby="a11y-lang">
            <h3 id="a11y-lang">{t('language')}</h3>
            <div className="segmented" role="group" aria-labelledby="a11y-lang">
              <button type="button" aria-pressed={prefs.lang === 'en'} onClick={() => update({ lang: 'en' })} lang="en">English</button>
              <button type="button" aria-pressed={prefs.lang === 'ur'} onClick={() => update({ lang: 'ur' })} lang="ur" style={{ fontFamily: "'Noto Nastaliq Urdu', serif" }}>اردو</button>
            </div>
          </section>

          <div className="drawer__preview" aria-hidden="true">
            <strong style={{ fontFamily: 'var(--font-display)' }}>Preview</strong>
            <p style={{ color: 'var(--ink-2)', marginTop: 4 }}>Intro to React Workshop, Computer Lab 3, 2nd floor.</p>
          </div>

          <button type="button" className="btn btn--ghost" onClick={()=>{palette(false);reset()}}><RotateCcw size={18} aria-hidden="true" /> Reset display settings</button>
          <p style={{ color: 'var(--ink-3)', fontSize: 'var(--t-xs)' }}>Settings are saved on this device, and to your profile when you are signed in.</p>
        </div>
      </div>
    </>
  )
}
