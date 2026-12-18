import { Link, useNavigate } from 'react-router-dom'
import { LogOut, Ticket, Bell, FlaskConical, LayoutDashboard, LogIn, Compass, BookOpen } from 'lucide-react'
import { EmptyState, PageHead, initials } from '../components/ui.jsx'
import { useNotifications } from '../components/Notifications.jsx'
import { ThemePicker } from '../components/AccessibilityPanel.jsx'
import { startTour } from '../components/Tour.jsx'
import { useAuth, isOrganiser } from '../lib/auth.jsx'
import { usePrefs } from '../lib/prefs.jsx'
import { post } from '../lib/api.js'
import { timeAgo } from '../lib/format.js'

function DisplaySettings() {
  const { prefs, update, t } = usePrefs()
  const row = (label, checked, onChange) => (
    <div className="switch-row">
      <span id={`me-${label}`}>{label}</span>
      <button type="button" role="switch" className="switch" aria-checked={checked} aria-labelledby={`me-${label}`} onClick={() => onChange(!checked)} />
    </div>
  )
  return (
    <section className="panel" aria-labelledby="disp-h">
      <h2 id="disp-h" className="panel__title">{t('accessibility')}</h2>
      <div className="field" style={{ marginBottom: 8 }}>
        <span className="field__label" id="me-size">{t('textSize')}</span>
        <div className="text-steps" role="group" aria-labelledby="me-size">
          {['Default', 'Large', 'Larger', 'Largest'].map((n, i) => (
            <button key={n} type="button" aria-pressed={prefs.text === i} onClick={() => update({ text: i })} aria-label={n} style={{ fontSize: `${1 + i * 0.16}rem` }}>A</button>
          ))}
        </div>
      </div>
      <div className="field" style={{ marginBlock: 8 }}>
        <span className="field__label" id="me-theme">{t('theme')}</span>
        <ThemePicker idPrefix="me" />
      </div>
      {row(t('highContrast'), prefs.contrast === 'high', (v) => update({ contrast: v ? 'high' : 'normal' }))}
      {row(t('dyslexiaFont'), prefs.font === 'dyslexic', (v) => update({ font: v ? 'dyslexic' : 'default' }))}
      {row(t('reduceMotion'), prefs.motion === 'reduce', (v) => update({ motion: v ? 'reduce' : 'auto' }))}
      <div className="switch-row">
        <span id="me-lang">{t('language')}</span>
        <div className="segmented" role="group" aria-labelledby="me-lang">
          <button type="button" aria-pressed={prefs.lang === 'en'} onClick={() => update({ lang: 'en' })}>English</button>
          <button type="button" aria-pressed={prefs.lang === 'ur'} onClick={() => update({ lang: 'ur' })} lang="ur">اردو</button>
        </div>
      </div>
    </section>
  )
}

export default function Me() {
  const { user, logout } = useAuth()
  const { t } = usePrefs()
  const nav = useNavigate()
  const { notifications, unread, setData } = useNotifications()

  if (!user) {
    return (
      <div>
        <EmptyState icon={LogIn} title="Sign in to UniHub" action={<div style={{ display: 'flex', gap: 8 }}><Link to="/login" className="btn btn--primary">{t('signIn')}</Link><Link to="/signup" className="btn btn--ghost">{t('signUp')}</Link></div>}>
          Your profile keeps your tickets, notifications and display settings.
        </EmptyState>
        <div style={{ maxWidth: '36rem', margin: '0 auto' }}><DisplaySettings /></div>
      </div>
    )
  }

  return (
    <div>
      <PageHead title={t('navMe')} />
      <div className="me-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="panel profile-card">
            <span className="avatar avatar--lg" aria-hidden="true">{initials(user.name)}</span>
            <div>
              <h2 style={{ fontSize: 'var(--t-lg)' }}>{user.name}</h2>
              <p style={{ color: 'var(--ink-2)' }}>{user.email}</p>
              <p style={{ color: 'var(--ink-2)' }}>{user.role === 'student' ? user.department : user.role === 'admin' ? 'Administrator' : `Organiser, ${user.department}`}</p>
            </div>
          </section>

          <nav className="panel panel--flush me-links" aria-label="Shortcuts">
            <Link to="/tickets"><Ticket size={20} aria-hidden="true" /> {t('myTickets')}</Link>
            {isOrganiser(user) && <Link to="/organiser"><LayoutDashboard size={20} aria-hidden="true" /> Organiser dashboard</Link>}
            <button type="button" onClick={startTour}><Compass size={20} aria-hidden="true" /> {t('takeTour')}</button>
            <Link to="/welcome"><BookOpen size={20} aria-hidden="true" /> {t('howItWorks')}</Link>
            <Link to="/lab"><FlaskConical size={20} aria-hidden="true" /> {t('navLab')} <small>for the project team</small></Link>
            <button type="button" onClick={async () => { await logout(); nav('/') }}><LogOut size={20} aria-hidden="true" /> {t('signOut')}</button>
          </nav>

          <DisplaySettings />
        </div>

        <section className="panel" aria-labelledby="notif-h">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <h2 id="notif-h" className="panel__title" style={{ margin: 0, display: 'flex', gap: 8, alignItems: 'center' }}><Bell size={20} aria-hidden="true" /> {t('notifications')}</h2>
            {unread > 0 && <button type="button" className="link-btn" onClick={async () => { setData((d) => ({ notifications: d.notifications.map((n) => ({ ...n, read: 1 })), unread: 0 })); await post('/me/notifications/read-all').catch(() => {}) }}>Mark all as read</button>}
          </div>
          {notifications.length === 0 ? <p style={{ color: 'var(--ink-2)' }}>No notifications yet.</p> : (
            <div>
              {notifications.map((n) => (
                <Link key={n.id} to={n.link || '/tickets'} className={`notif ${n.read ? 'notif--read' : ''}`} style={{ paddingInline: 0 }}>
                  <span className="notif__dot" aria-hidden="true" />
                  <span><strong>{n.title}</strong><p>{n.body}</p><time>{timeAgo(n.createdAt || n.created_at)}</time></span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
