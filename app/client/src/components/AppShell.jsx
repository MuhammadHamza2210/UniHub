import {PaletteSearch} from '../components/Studio.jsx'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Home, CalendarDays, Map, Ticket, UserRound, LayoutDashboard, ScanLine, ClipboardCheck, FlaskConical, Search, LogIn, CircleHelp, Compass, BookOpen, Accessibility } from 'lucide-react'
import { BrandMark, initials } from './ui.jsx'
import AccessibilityPanel from './AccessibilityPanel.jsx'
import NotificationsButton from './Notifications.jsx'
import LabPanel from './LabPanel.jsx'
import Tour, { startTour } from './Tour.jsx'
import { useAuth, isOrganiser, isAdmin } from '../lib/auth.jsx'
import { usePrefs } from '../lib/prefs.jsx'

function RailLink({ to, icon: Icon, children, end, tour }) {
  return (
    <NavLink to={to} end={end} className="rail__link" data-tour={tour}>
      <Icon size={20} aria-hidden="true" /> <span>{children}</span>
    </NavLink>
  )
}

function TopSearch() {
  const { t } = usePrefs()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const ref = useRef(null)

  // Press "/" anywhere to jump to search.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
      const tag = document.activeElement?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) return
      if (document.querySelector('dialog[open], [aria-modal="true"]')) return
      e.preventDefault()
      ref.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <form className="topbar__search" role="search" onSubmit={(e) => { e.preventDefault(); nav(`/events?q=${encodeURIComponent(q.trim())}`) }}>
      <Search size={18} aria-hidden="true" />
      <label htmlFor="top-search" className="visually-hidden">{t('searchEvents')}</label>
      <input ref={ref} id="top-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPlaceholder')} aria-keyshortcuts="/" />
      <kbd aria-hidden="true">/</kbd>
    </form>
  )
}

function HelpButton({ onOpenA11y }) {
  const { t } = usePrefs()
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)
  const loc = useLocation()

  useEffect(() => setOpen(false), [loc.pathname])
  useEffect(() => {
    if (!open) return undefined
    const onDoc = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <div style={{ position: 'relative' }} ref={wrap}>
      <button type="button" className="icon-btn" data-tour="help" aria-expanded={open} aria-haspopup="true" aria-label={t('help')} onClick={() => setOpen((o) => !o)}>
        <CircleHelp size={22} aria-hidden="true" />
      </button>
      {open && (
        <div className="menu" role="group" aria-label={t('help')}>
          <button type="button" onClick={() => { setOpen(false); startTour() }}>
            <Compass size={20} aria-hidden="true" /><span>{t('takeTour')}<small>{t('takeTourHint')}</small></span>
          </button>
          <Link to="/welcome"><BookOpen size={20} aria-hidden="true" /><span>{t('howItWorks')}<small>{t('howItWorksHint')}</small></span></Link>
          <button type="button" onClick={() => { setOpen(false); onOpenA11y() }}>
            <Accessibility size={20} aria-hidden="true" /><span>{t('accessibility')}<small>Text size, theme, contrast, language</small></span>
          </button>
        </div>
      )}
    </div>
  )
}

export default function AppShell() {
  const { user } = useAuth()
  const { t } = usePrefs()
  const [a11yOpen, setA11yOpen] = useState(false)
  const loc = useLocation()
  const mainRef = useRef(null)
  const first = useRef(true)

  // Move focus to the page on navigation so screen-reader users hear the new page.
  useEffect(() => {
    if (first.current) { first.current = false; return }
    window.scrollTo(0, 0)
    mainRef.current?.focus({ preventScroll: true })
  }, [loc.pathname])

  return (
    <div className="shell">
      <a href="#main" className="skip-link">{t('skip')}</a>

      <aside className="rail" aria-label="Main navigation">
        <Link to="/" className="brand">
          <BrandMark />
          <span>
            <span className="brand__name">{t('appName')}</span>
            <span className="brand__sub">{t('campus')}</span>
          </span>
        </Link>
        <nav className="rail__nav" aria-label="Primary">
          <RailLink to="/" icon={Home} end>{t('navHome')}</RailLink>
          <RailLink to="/events" icon={CalendarDays} tour="events">{t('navEvents')}</RailLink>
          <RailLink to="/map" icon={Map} tour="map">{t('navMap')}</RailLink>
          <RailLink to="/tickets" icon={Ticket} tour="tickets">{t('navTickets')}</RailLink>
          <RailLink to="/me" icon={UserRound}>{t('navMe')}</RailLink>
          {isOrganiser(user) && (
            <>
              <span className="rail__group">Organiser tools</span>
              <RailLink to="/organiser" icon={LayoutDashboard} end tour="organiser">{t('navOrganiser')}</RailLink>
              <RailLink to="/organiser/check-in" icon={ScanLine}>{t('navCheckin')}</RailLink>
            </>
          )}
          {isAdmin(user) && (
            <>
              <RailLink to="/admin/review" icon={ClipboardCheck} tour="review">{t('navReview')}</RailLink>
              <RailLink to="/lab/results" icon={FlaskConical}>Usability results</RailLink>
            </>
          )}
        </nav>
        <div className="rail__foot">
          {user ? (
            <Link to="/me" className="rail__user">
              <span className="avatar" aria-hidden="true">{initials(user.name)}</span>
              <span><strong>{user.name}</strong><small>{user.role === 'student' ? user.department : user.role === 'admin' ? 'Administrator' : 'Organiser'}</small></span>
            </Link>
          ) : (
            <Link to="/login" className="btn btn--signal btn--block"><LogIn size={18} aria-hidden="true" /> {t('signIn')}</Link>
          )}
        </div>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <Link to="/" className="brand topbar__brand" aria-label="UniHub home">
            <BrandMark size={32} />
            <span className="brand__name">{t('appName')}</span>
          </Link>
          <TopSearch />
          <div className="topbar__actions"><PaletteSearch/>
            <button type="button" className="a11y-btn" data-tour="a11y" onClick={() => setA11yOpen(true)} aria-haspopup="dialog" aria-label={t('accessibility')}>
              <span className="a11y-btn__glyph" aria-hidden="true">Aa</span>
              <span className="a11y-btn__label" aria-hidden="true">{t('accessibility')}</span>
            </button>
            <HelpButton onOpenA11y={() => setA11yOpen(true)} />
            {user ? <NotificationsButton /> : (
              <Link to="/login" className="btn btn--ghost btn--sm">{t('signIn')}</Link>
            )}
          </div>
        </header>

        <main id="main" ref={mainRef} tabIndex={-1}>
          <div className="page" key={loc.pathname}>
            <Outlet />
          </div>
        </main>
      </div>

      <nav className="tabbar" aria-label="Primary">
        {[
          ['/', Home, t('navHome'), true],
          ['/events', CalendarDays, t('navEvents'), false, 'events'],
          ['/map', Map, t('navMapShort'), false, 'map'],
          ['/tickets', Ticket, t('navTicketsShort'), false, 'tickets'],
          ['/me', UserRound, t('navMeShort')],
        ].map(([to, Icon, label, end, tour]) => (
          <NavLink key={to} to={to} end={end} data-tour={tour}>
            <span className="tabbar__icon"><Icon size={22} aria-hidden="true" /></span>
            {label}
          </NavLink>
        ))}
      </nav>

      <AccessibilityPanel open={a11yOpen} onClose={() => setA11yOpen(false)} />
      <LabPanel />
      <Tour />
    </div>
  )
}
