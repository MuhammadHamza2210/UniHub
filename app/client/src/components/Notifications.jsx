import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { get, post } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import { usePrefs } from '../lib/prefs.jsx'
import { timeAgo } from '../lib/format.js'

export function useNotifications() {
  const { user } = useAuth()
  const [data, setData] = useState({ notifications: [], unread: 0 })
  const refresh = useCallback(() => {
    if (!user) { setData({ notifications: [], unread: 0 }); return }
    get('/me/notifications').then(setData).catch(() => {})
  }, [user])
  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 60000)
    window.addEventListener('uh:refresh-notifications', refresh)
    return () => { clearInterval(id); window.removeEventListener('uh:refresh-notifications', refresh) }
  }, [refresh])
  return { ...data, refresh, setData }
}

export default function NotificationsButton() {
  const { t } = usePrefs()
  const { notifications, unread, setData } = useNotifications()
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)
  const loc = useLocation()

  useEffect(() => setOpen(false), [loc.pathname])
  useEffect(() => {
    if (!open) return
    const onDoc = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey) }
  }, [open])

  const markRead = async () => {
    setData((d) => ({ notifications: d.notifications.map((n) => ({ ...n, read: 1 })), unread: 0 }))
    try { await post('/me/notifications/read-all') } catch { /* will resync */ }
  }

  return (
    <div style={{ position: 'relative' }} ref={wrap}>
      <button type="button" className={`icon-btn ${unread > 0 ? 'has-unread' : ''}`} data-tour="bell" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}
        aria-label={unread ? `${t('notifications')}, ${unread} unread` : t('notifications')}>
        <Bell size={22} aria-hidden="true" />
        {unread > 0 && <span className="badge" aria-hidden="true">{unread}</span>}
      </button>
      {open && (
        <div className="popover" role="region" aria-label={t('notifications')}>
          <div className="popover__head">
            <strong>{t('notifications')}</strong>
            {unread > 0 && <button type="button" className="link-btn" onClick={markRead}>Mark all as read</button>}
          </div>
          <div className="popover__list">
            {notifications.length === 0 && <p style={{ padding: '1.5rem 1rem', color: 'var(--ink-2)' }}>No notifications yet. Updates about your registrations appear here.</p>}
            {notifications.map((n) => (
              <Link key={n.id} to={n.link || '/tickets'} className={`notif ${n.read ? 'notif--read' : ''}`}>
                <span className="notif__dot" aria-hidden="true" />
                <span>
                  <strong>{n.title}</strong>
                  <p>{n.body}</p>
                  <time dateTime={n.createdAt}>{timeAgo(n.createdAt)}</time>
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
