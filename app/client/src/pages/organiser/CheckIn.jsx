import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import jsQR from 'jsqr'
import { Camera, CameraOff, CheckCircle2, XCircle, Keyboard } from 'lucide-react'
import { BackLink, PageHead } from '../../components/ui.jsx'
import { get, post } from '../../lib/api.js'
import { usePrefs } from '../../lib/prefs.jsx'
import { fmtTime } from '../../lib/format.js'

function Scanner({ onCode }) {
  const video = useRef(null)
  const canvas = useRef(null)
  const [state, setState] = useState('idle') // idle | on | denied | unsupported
  const stream = useRef(null)
  const raf = useRef(0)
  const last = useRef({ code: '', at: 0 })

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current)
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    setState('idle')
  }, [])

  const tick = useCallback(() => {
    const v = video.current
    const c = canvas.current
    if (v && c && v.readyState === v.HAVE_ENOUGH_DATA) {
      c.width = v.videoWidth
      c.height = v.videoHeight
      const ctx = c.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(v, 0, 0, c.width, c.height)
      const img = ctx.getImageData(0, 0, c.width, c.height)
      const found = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
      const now = Date.now()
      if (found?.data && (found.data !== last.current.code || now - last.current.at > 4000)) {
        last.current = { code: found.data, at: now }
        onCode(found.data)
      }
    }
    raf.current = requestAnimationFrame(tick)
  }, [onCode])

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setState('unsupported'); return }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      video.current.srcObject = stream.current
      await video.current.play()
      setState('on')
      raf.current = requestAnimationFrame(tick)
    } catch { setState('denied') }
  }

  useEffect(() => stop, [stop])

  return (
    <div className="scanner">
      <div className={`scanner__view ${state === 'on' ? 'is-on' : ''}`}>
        <video ref={video} playsInline muted aria-hidden="true" />
        <canvas ref={canvas} hidden />
        {state === 'on' && <span className="scanner__frame" aria-hidden="true" />}
        {state !== 'on' && (
          <div className="scanner__placeholder">
            <Camera size={36} aria-hidden="true" />
            <p>{state === 'denied' ? 'Camera access was blocked. Allow it in the browser settings, or type the ticket code below.' : state === 'unsupported' ? 'This browser cannot use the camera. Type the ticket code below.' : 'Point the camera at the QR code on the attendee\'s ticket.'}</p>
          </div>
        )}
      </div>
      {state === 'on'
        ? <button type="button" className="btn btn--ghost btn--block" onClick={stop}><CameraOff size={18} aria-hidden="true" /> Stop camera</button>
        : <button type="button" className="btn btn--primary btn--block" onClick={start}><Camera size={18} aria-hidden="true" /> Start camera</button>}
    </div>
  )
}

export default function CheckIn() {
  const { lang } = usePrefs()
  const [params, setParams] = useSearchParams()
  const eventId = params.get('event') || ''
  const [events, setEvents] = useState([])
  const [code, setCode] = useState('')
  const [result, setResult] = useState(null)
  const [recent, setRecent] = useState([])
  const [busy, setBusy] = useState(false)
  const resultRef = useRef(null)

  useEffect(() => {
    get('/organiser/events').then((d) => setEvents(d.events.filter((e) => e.status === 'published' && new Date(e.endAt) > new Date(Date.now() - 6 * 3600000)))).catch(() => {})
  }, [])

  const check = useCallback(async (raw) => {
    const value = raw.trim()
    if (!value) return
    setBusy(true)
    try {
      const d = await post('/organiser/checkin', { code: value, eventId: eventId ? Number(eventId) : undefined })
      setResult({ ok: true, name: d.attendee.name, detail: d.event.title, code: d.attendee.ticketCode })
      setRecent((r) => [{ name: d.attendee.name, event: d.event.title, at: new Date().toISOString() }, ...r].slice(0, 8))
      setCode('')
      if (navigator.vibrate) navigator.vibrate(60)
    } catch (err) {
      setResult({ ok: false, name: 'Not checked in', detail: err.message, code: value })
      if (navigator.vibrate) navigator.vibrate([80, 60, 80])
    } finally {
      setBusy(false)
      setTimeout(() => resultRef.current?.focus(), 0)
    }
  }, [eventId])

  return (
    <div>
      <BackLink to="/organiser">Organiser dashboard</BackLink>
      <PageHead title="Check-in" intro="Scan the QR code on each ticket, or type the code. A green card means the person can go in." />

      <div className="field" style={{ maxWidth: '30rem', marginBottom: 20 }}>
        <label htmlFor="ci-event">Event at this door</label>
        <select id="ci-event" className="select" value={eventId} onChange={(e) => setParams(e.target.value ? { event: e.target.value } : {}, { replace: true })}>
          <option value="">Any of my events</option>
          {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
        </select>
      </div>

      <div className="checkin">
        <div className="checkin__scan">
          <Scanner onCode={check} />
          <form className="checkin__manual" onSubmit={(e) => { e.preventDefault(); check(code) }}>
            <label htmlFor="ci-code"><Keyboard size={18} aria-hidden="true" style={{ display: 'inline', verticalAlign: '-3px' }} /> Ticket code</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input id="ci-code" className="input ci-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="UH-7KQ4XM" autoComplete="off" spellCheck="false" />
              <button className="btn btn--primary" disabled={busy || !code.trim()}>Check in</button>
            </div>
          </form>
        </div>

        <div className="checkin__result">
          {result ? (
            <div ref={resultRef} tabIndex={-1} className={`ci-card ${result.ok ? 'ci-card--ok' : 'ci-card--bad'}`} role="status" aria-live="assertive">
              {result.ok ? <CheckCircle2 size={56} aria-hidden="true" /> : <XCircle size={56} aria-hidden="true" />}
              <strong className="ci-card__name">{result.ok ? result.name : 'Do not admit yet'}</strong>
              <p>{result.ok ? `Checked in to ${result.detail}` : result.detail}</p>
              <span className="ci-card__code num">{result.code}</span>
            </div>
          ) : (
            <div className="ci-card ci-card--idle"><p>Results appear here.</p></div>
          )}
          {recent.length > 0 && (
            <section style={{ marginTop: 20 }} aria-labelledby="recent-h">
              <h2 id="recent-h" style={{ fontSize: 'var(--t-md)', marginBottom: 8 }}>Checked in just now</h2>
              <ul className="list-reset recent">
                {recent.map((r, i) => <li key={i}><span>{r.name}</span><span className="num">{fmtTime(r.at, lang)}</span></li>)}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
