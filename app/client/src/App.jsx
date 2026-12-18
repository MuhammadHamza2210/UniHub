import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ShieldAlert, Compass } from 'lucide-react'
import AppShell from './components/AppShell.jsx'
import { EmptyState, PageLoading } from './components/ui.jsx'
import { AuthProvider, useAuth } from './lib/auth.jsx'
import { PrefsProvider } from './lib/prefs.jsx'
import { ToastProvider } from './lib/toast.jsx'
import { LabProvider } from './lib/lab.jsx'
import Home from './pages/Home.jsx'
import Landing from './pages/Landing.jsx'
import Events from './pages/Events.jsx'
import EventDetail from './pages/EventDetail.jsx'
import Tickets, { TicketPage } from './pages/Tickets.jsx'
import MapPage from './pages/MapPage.jsx'
import Me from './pages/Me.jsx'
import { Login, Signup } from './pages/Auth.jsx'
import OrganiserDashboard from './pages/organiser/Dashboard.jsx'
import EventForm from './pages/organiser/EventForm.jsx'
import Attendees from './pages/organiser/Attendees.jsx'
import CheckIn from './pages/organiser/CheckIn.jsx'
import Review from './pages/admin/Review.jsx'
import { LabStart, LabQuestionnaire, LabResults } from './pages/lab/Lab.jsx'

function RequireRole({ roles, children }) {
  const { user, ready } = useAuth()
  const loc = useLocation()
  if (!ready) return <PageLoading />
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  if (!roles.includes(user.role)) {
    return (
      <EmptyState icon={ShieldAlert} title="This page is for organisers and staff" action={<Link to="/" className="btn btn--primary">Go to home</Link>}>
        You are signed in as a student. Ask Student Affairs if you need organiser access for your society.
      </EmptyState>
    )
  }
  return children
}

function NotFound() {
  return (
    <EmptyState icon={Compass} title="This page doesn't exist" action={<Link to="/" className="btn btn--primary">Go to home</Link>}>
      The link may be old or mistyped. Use the menu to find events, tickets or the campus map.
    </EmptyState>
  )
}

/** Signed-out visitors see the landing page at "/"; everyone else gets the app. */
function Root() {
  const { user, ready } = useAuth()
  const loc = useLocation()
  if (loc.pathname === '/') {
    if (!ready) return <div className="boot" aria-busy="true" />
    if (!user) return <Landing />
  }
  return <AppShell />
}

const ORG = ['organiser', 'admin']

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PrefsProvider>
          <ToastProvider>
            <LabProvider>
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/welcome" element={<Landing />} />
                <Route element={<Root />}>
                  <Route index element={<Home />} />
                  <Route path="events" element={<Events />} />
                  <Route path="events/:id" element={<EventDetail />} />
                  <Route path="tickets" element={<Tickets />} />
                  <Route path="tickets/:eventId" element={<TicketPage />} />
                  <Route path="map" element={<MapPage />} />
                  <Route path="me" element={<Me />} />
                  <Route path="organiser" element={<RequireRole roles={ORG}><OrganiserDashboard /></RequireRole>} />
                  <Route path="organiser/new" element={<RequireRole roles={ORG}><EventForm /></RequireRole>} />
                  <Route path="organiser/events/:id/edit" element={<RequireRole roles={ORG}><EventForm /></RequireRole>} />
                  <Route path="organiser/events/:id/attendees" element={<RequireRole roles={ORG}><Attendees /></RequireRole>} />
                  <Route path="organiser/check-in" element={<RequireRole roles={ORG}><CheckIn /></RequireRole>} />
                  <Route path="admin/review" element={<RequireRole roles={['admin']}><Review /></RequireRole>} />
                  <Route path="lab" element={<LabStart />} />
                  <Route path="lab/questionnaire" element={<LabQuestionnaire />} />
                  <Route path="lab/results" element={<RequireRole roles={['admin']}><LabResults /></RequireRole>} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </LabProvider>
          </ToastProvider>
        </PrefsProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
