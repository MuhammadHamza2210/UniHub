import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Plate, StatusPill } from './ui.jsx'
import { fmtLongDay, fmtTime, floorLabel } from '../lib/format.js'
import { usePrefs } from '../lib/prefs.jsx'
import { useAuth } from '../lib/auth.jsx'

export default function Ticket({ event, registration }) {
  const { lang } = usePrefs()
  const { user } = useAuth()
  const [qr, setQr] = useState(null)
  const [large,enlarge]=useState(false)
  const status = registration.status
  const code = registration.ticketCode

  useEffect(() => {
    if (status !== 'confirmed' && status !== 'attended') return
    QRCode.toDataURL(code, { margin: 4, width: 480, errorCorrectionLevel: 'M', color: { dark: '#13233F', light: '#FFFFFF' } })
      .then(setQr)
      .catch(() => setQr(null))
  }, [code, status])

  return (
    <article onPointerMove={e=>{
       if(e.pointerType!=='mouse'||large||document.documentElement.dataset.motion==='reduce'||matchMedia('(prefers-reduced-motion:reduce)').matches)return
       const a=e.currentTarget,b=a.getBoundingClientRect()
       a.style.transform='perspective(1100px) rotateY('+((e.clientX-b.left)/b.width-.5)*6+'deg) rotateX('+(.5-(e.clientY-b.top)/b.height)*6+'deg)'
     }} onPointerLeave={e=>e.currentTarget.style.transform=''} className={`ticket ${status === 'waitlisted' ? 'ticket--waitlisted' : ''} ${status === 'attended' ? 'ticket--muted' : ''}`} aria-label={`Ticket for ${event.title}`}>
      <div className="ticket__main">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <StatusPill status={status} />
          <span className="ticket__k">UniHub BUKC</span>
        </div>
        <h2 className="ticket__title">{event.title}</h2>
        <div className="ticket__grid">
          <div><div className="ticket__k">Date</div><div className="ticket__v">{fmtLongDay(event.startAt, lang)}</div></div>
          <div><div className="ticket__k">Time</div><div className="ticket__v num">{fmtTime(event.startAt, lang)} to {fmtTime(event.endAt, lang)}</div></div>
          <div style={{ gridColumn: '1 / -1' }}>
            <div className="ticket__k">Where</div>
            <div className="ticket__v" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
              <Plate venueId={event.venueId} /> <span>{event.buildingName}, {floorLabel(event.floor).toLowerCase()}</span>
            </div>
          </div>
          {user && <div><div className="ticket__k">Name</div><div className="ticket__v">{user.name}</div></div>}
          {registration.checkedInAt && <div><div className="ticket__k">Checked in</div><div className="ticket__v num">{fmtTime(registration.checkedInAt, lang)}</div></div>}
        </div>
      </div>
      <div className="ticket__stub">
        {status === 'waitlisted' ? (
          <div className="ticket__stub-text" style={{ textAlign: 'center' }}>
            <span className="ticket__code num">#{registration.waitlistPosition || '–'}</span>
            <small>Your place on the waitlist. Your ticket appears here automatically if a seat opens.</small>
          </div>
        ) : (
          <>
            <button type="button" disabled={!qr} className="ticket__qr" aria-label="Enlarge QR ticket" onClick={()=>enlarge(true)}>{qr ? <img src={qr} alt={`QR code for ticket ${code}`} /> : <div className="skeleton" style={{ width: '100%', height: '100%' }} />}</button>
            {qr&&<a className="qr-download" href={qr} download={'UniHub-'+code+'.png'}>Download QR</a>}
            {large&&<dialog className="studio-dialog pass-view" aria-label="Full-size QR ticket" ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={()=>enlarge(false)}>
            <div><h2>{event.title}</h2><img src={qr} alt={'Ticket '+code}/><strong>{code}</strong><button className="btn btn--primary" onClick={()=>enlarge(false)}>Done</button></div></dialog>}
            <div className="ticket__stub-text">
              <span className="ticket__code">{code}</span>
              <small>Show this code at the entrance</small>
            </div>
          </>
        )}
      </div>
    </article>
  )
}
