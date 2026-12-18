import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, Eye, EyeOff, Accessibility } from 'lucide-react'
import { BrandMark } from '../components/ui.jsx'
import { useAuth } from '../lib/auth.jsx'
import { usePrefs } from '../lib/prefs.jsx'
import { emitUxError } from '../lib/lab.jsx'

const DEPARTMENTS = ['Computer Science', 'Software Engineering', 'Management Sciences', 'Electrical Engineering', 'Humanities']
const DEMO = [
  ['Student', 'student@bukc.demo'],
  ['Organiser', 'organiser@bukc.demo'],
  ['Admin', 'admin@bukc.demo'],
]

function AuthLayout({ title, intro, children }) {
  const { t } = usePrefs()
  return (
    <div className="auth">
      <div className="auth__art" aria-hidden="true">
        <Link to="/" className="brand" tabIndex={-1}>
          <BrandMark size={44} />
          <span><span className="brand__name">{t('appName')}</span><span className="brand__sub">{t('campus')}</span></span>
        </Link>
        <div className="auth__signs">
          <div className="sign"><span className="sign__code">A</span><span>Computer Lab 3</span><span className="sign__arrow">↑</span></div>
          <div className="sign"><span className="sign__code">L</span><span>Central Library</span><span className="sign__arrow">→</span></div>
          <div className="sign sign--route"><span className="sign__code"><Accessibility size={22} /></span><span>Step-free route</span><span className="sign__arrow">←</span></div>
          <div className="sign"><span className="sign__code">AU</span><span>Main Auditorium</span><span className="sign__arrow">→</span></div>
        </div>
        <p className="auth__tag">Every event on campus, and the way to get there.</p>
      </div>
      <div className="auth__form">
        <div className="auth__inner">
          <h1>{title}</h1>
          {intro && <p className="auth__intro">{intro}</p>}
          {children}
        </div>
      </div>
    </div>
  )
}

function PasswordInput({ id, value, onChange, invalid, describedBy, autoComplete }) {
  const [show, setShow] = useState(false)
  return (
    <div className="pw">
      <input id={id} className="input" type={show ? 'text' : 'password'} value={value} onChange={onChange} aria-invalid={invalid || undefined} aria-describedby={describedBy} autoComplete={autoComplete} required />
      <button type="button" className="pw__toggle" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
        {show ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
      </button>
    </div>
  )
}

export function Login() {
  const { login } = useAuth()
  const { t } = usePrefs()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const demo = DEMO.find(([label]) => label.toLowerCase() === (params.get('demo') || '').toLowerCase())
  const [email, setEmail] = useState(demo ? demo[1] : '')
  const [password, setPassword] = useState(demo ? 'demo1234' : '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!email.trim() || !password) { setError('Enter your email and password.'); emitUxError('login-empty'); return }
    setBusy(true); setError('')
    try {
      const u = await login(email.trim(), password)
      const next = params.get('next')
      nav(next || (u.role === 'admin' ? '/admin/review' : u.role === 'organiser' ? '/organiser' : '/'), { replace: true })
    } catch (err) {
      setError(err.message); emitUxError('login-failed')
    } finally { setBusy(false) }
  }

  return (
    <AuthLayout title={t('signIn')} intro="Use your university email to register for events and keep your tickets.">
      <form onSubmit={submit} noValidate className="auth__fields">
        {error && <div className="notice notice--alert" role="alert"><AlertCircle size={18} aria-hidden="true" /><p>{error}</p></div>}
        <div className="field">
          <label htmlFor="li-email">{t('email')}</label>
          <input id="li-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" required />
        </div>
        <div className="field">
          <label htmlFor="li-pw">{t('password')}</label>
          <PasswordInput id="li-pw" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </div>
        <button className="btn btn--primary btn--lg btn--block" disabled={busy}>{busy && <span className="spinner" aria-hidden="true" />} {t('signIn')}</button>
      </form>
      <p className="auth__switch">New to UniHub? <Link to="/signup">{t('signUp')}</Link> or <Link to="/events">browse events without signing in</Link>.</p>
      <p className="auth__switch"><Link to="/welcome">See how UniHub works</Link></p>
      <div className="demo-box">
        <p><strong>Demo accounts</strong> (password demo1234){demo && <span className="demo-box__ready"> · {demo[0]} filled in, press {t('signIn')}</span>}</p>
        <div className="chips">
          {DEMO.map(([label, em]) => (
            <button key={em} type="button" className="chip" onClick={() => { setEmail(em); setPassword('demo1234'); setError('') }}>{label}</button>
          ))}
        </div>
      </div>
    </AuthLayout>
  )
}

export function Signup() {
  const { signup } = useAuth()
  const { t } = usePrefs()
  const nav = useNavigate()
  const [stage,step]=useState(1)
  const [f, setF] = useState({ name: '', email: '', password: '', department: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const setField = (k) => (e) => { setF({ ...f, [k]: e.target.value }); if (errors[k]) setErrors({ ...errors, [k]: '' }) }

  const validate = () => {
    const e = {}
    if (f.name.trim().length < 3) e.name = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Enter an email like name@student.bahria.edu.pk.'
    if (f.password.length < 8) e.password = 'Use at least 8 characters.'
    if (!f.department) e.department = 'Choose your department.'
    return e
  }

  const submit = async (ev) => {
    ev.preventDefault()
    const e = validate()
    if(stage===1){delete e.password; delete e.department}
    if(stage===1&&!Object.keys(e).length){step(2);requestAnimationFrame(()=>document.getElementById('su-department')?.focus());return}
    setErrors(e)
    if (Object.keys(e).length) {
      emitUxError('signup-invalid')
      document.getElementById(`su-${Object.keys(e)[0]}`)?.focus()
      return
    }
    setBusy(true); setServerError('')
    try {
      await signup({ ...f, name: f.name.trim(), email: f.email.trim() })
      nav('/', { replace: true })
    } catch (err) { setServerError(err.message); emitUxError('signup-failed') } finally { setBusy(false) }
  }

  const err = (k) => errors[k] && <p className="field__error" id={`su-${k}-err`}><AlertCircle size={16} aria-hidden="true" /> {errors[k]}</p>

  return (
    <AuthLayout title={t('signUp')} intro="Use your university email to keep your tickets and preferences together.">
      <form onSubmit={submit} noValidate className="auth__fields">
        <div className="stepsign"><strong>{stage===1?'1 of 2 · Your details':'2 of 2 · Department and password'}</strong><progress value={stage} max={2}/></div>
        {serverError && <div className="notice notice--alert" role="alert"><AlertCircle size={18} aria-hidden="true" /><p>{serverError}</p></div>}
        {stage===1?<><div className="field">
          <label htmlFor="su-name">{t('name')}</label>
          <input id="su-name" className="input" value={f.name} onChange={setField('name')} autoComplete="name" aria-invalid={!!errors.name || undefined} aria-describedby={errors.name ? 'su-name-err' : undefined} />
          {err('name')}
        </div>
        <div className="field">
          <label htmlFor="su-email">{t('email')}</label>
          <input id="su-email" className="input" type="email" value={f.email} onChange={setField('email')} autoComplete="email" inputMode="email" aria-invalid={!!errors.email || undefined} aria-describedby={errors.email ? 'su-email-err' : 'su-email-hint'} />
          {errors.email ? err('email') : <p className="field__hint" id="su-email-hint">For example name@student.bahria.edu.pk</p>}
        </div>
        </>:<><div className="field">
          <label htmlFor="su-department">{t('department')}</label>
          <select id="su-department" className="select" value={f.department} onChange={setField('department')} aria-invalid={!!errors.department || undefined} aria-describedby={errors.department ? 'su-department-err' : undefined}>
            <option value="">Choose…</option>
            {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
          </select>
          {err('department')}
        </div>
        <div className="field">
          <label htmlFor="su-password">{t('password')}</label>
          <PasswordInput id="su-password" value={f.password} onChange={setField('password')} invalid={!!errors.password} describedBy={errors.password ? 'su-password-err' : 'su-pw-hint'} autoComplete="new-password" />
          {errors.password ? err('password') : <p className="field__hint" id="su-pw-hint">At least 8 characters</p>}
        </div>
        <button type="button" className="link-btn" disabled={busy} onClick={()=>step(1)}>Back to details</button></>}
        <button className="btn btn--primary btn--lg btn--block" disabled={busy}>{stage===1?'Continue':busy?'Creating account…':t('signUp')}</button>
      </form>
      <p className="auth__switch">Already have an account? <Link to="/login">{t('signIn')}</Link></p>
    </AuthLayout>
  )
}
