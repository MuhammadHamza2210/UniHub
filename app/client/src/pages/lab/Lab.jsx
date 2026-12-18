import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FlaskConical, Download, AlertCircle, CheckCircle2 } from 'lucide-react'
import { EmptyState, PageHead, PageLoading } from '../../components/ui.jsx'
import { get, getToken } from '../../lib/api.js'
import { useAuth } from '../../lib/auth.jsx'
import { LAB_TASKS, SUS_ITEMS, useLab } from '../../lib/lab.jsx'
import { useToast } from '../../lib/toast.jsx'

const susGrade = (s) => (s >= 85 ? 'Excellent' : s >= 72 ? 'Good' : s >= 68 ? 'Above average' : s >= 51 ? 'OK, below average' : 'Poor')

/** Facilitator starts a session for a participant. */
export function LabStart() {
  const { user, signup, logout } = useAuth()
  const { lab, start, end } = useLab()
  const toast = useToast()
  const nav = useNavigate()
  const [code, setCode] = useState('')
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const begin = async (e) => {
    e.preventDefault()
    if (!/^[A-Za-z0-9-]{1,12}$/.test(code.trim())) { setError('Enter a short participant code such as P1. Do not use real names.'); return }
    if (!consent) { setError('The participant must agree before the session starts.'); return }
    setBusy(true); setError('')
    try {
      if (user) await logout()
      const p = code.trim().toUpperCase()
      await signup({ name: `Participant ${p}`, email: `${p.toLowerCase()}-${Date.now()}@lab.bukc.demo`, password: `lab-${crypto.randomUUID()}`, department: 'Computer Science' })
      await start(p)
      nav('/')
    } catch (err) { setError(err.message); toast.show(err.message, { tone: 'error' }) } finally { setBusy(false) }
  }

  if (lab && lab.state !== 'done') {
    return (
      <div className="lab-page">
        <PageHead title="Session in progress" intro={`Participant ${lab.participant} is on task ${lab.index + 1} of ${LAB_TASKS.length}.`} />
        <div style={{ display: 'flex', gap: 8 }}>
          <Link to="/" className="btn btn--primary">Return to the session</Link>
          <button type="button" className="btn btn--danger" onClick={async () => { end(); await logout() }}>Abandon session</button>
        </div>
      </div>
    )
  }

  return (
    <div className="lab-page">
      <PageHead title="Usability lab" intro="Run a short task-based test with a real student. UniHub records time on task, clicks, errors and a SUS questionnaire, so your report uses real evidence." />
      <div className="two-col">
        <form className="panel" onSubmit={begin} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h2 className="panel__title" style={{ margin: 0 }}>Start a session</h2>
          {error && <div className="notice notice--alert" role="alert"><AlertCircle size={18} aria-hidden="true" /><p>{error}</p></div>}
          <div className="field">
            <label htmlFor="lab-code">Participant code</label>
            <input id="lab-code" className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="P1" style={{ maxWidth: '10rem' }} />
            <p className="field__hint">Use codes, not names, to keep participants anonymous.</p>
          </div>
          <label className="consent">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>The participant agrees to take part. They know the website is being tested, not them, and they can stop at any time.</span>
          </label>
          <button className="btn btn--signal btn--lg" disabled={busy}>{busy && <span className="spinner" aria-hidden="true" />} Start session</button>
          <p className="field__hint">A temporary test account is created so the session does not change real data. You will be signed out of your own account.</p>
        </form>

        <section className="panel" aria-labelledby="tasks-h">
          <h2 id="tasks-h" className="panel__title">The {LAB_TASKS.length} tasks</h2>
          <ol className="lab-tasks">
            {LAB_TASKS.map((t) => <li key={t.id}><strong>{t.title}</strong><span>{t.text}</span></li>)}
          </ol>
          <p className="field__hint" style={{ marginTop: 12 }}>Each task completes automatically when the participant achieves it. Then they fill in the 10-question SUS form.</p>
        </section>
      </div>
    </div>
  )
}

/** SUS questionnaire after the tasks. */
export function LabQuestionnaire() {
  const { lab, submitSus, end } = useLab()
  const { logout } = useAuth()
  const toast = useToast()
  const [answers, setAnswers] = useState(Array(10).fill(0))
  const [missing, setMissing] = useState([])
  const [busy, setBusy] = useState(false)

  if (!lab) return <EmptyState icon={FlaskConical} title="No session running" action={<Link to="/lab" className="btn btn--primary">Go to the usability lab</Link>} />

  if (lab.state === 'done') {
    const done = lab.results.filter((r) => r.success).length
    return (
      <div className="lab-page lab-done">
        <CheckCircle2 size={56} aria-hidden="true" style={{ color: 'var(--route)' }} />
        <h1>Thank you!</h1>
        <p>You completed {done} of {LAB_TASKS.length} tasks. Your answers help us improve UniHub.</p>
        <p className="lab-done__score">SUS score <strong className="num">{lab.susScore}</strong> <span>({susGrade(lab.susScore)})</span></p>
        <button type="button" className="btn btn--primary btn--lg" onClick={async () => { end(); await logout() }}>Finish session</button>
      </div>
    )
  }

  const submit = async (e) => {
    e.preventDefault()
    const m = answers.map((a, i) => (a ? null : i)).filter((x) => x !== null)
    setMissing(m)
    if (m.length) { document.getElementById(`sus-${m[0]}`)?.focus(); return }
    setBusy(true)
    try { await submitSus(answers) } catch (err) { toast.show(err.message, { tone: 'error' }) } finally { setBusy(false) }
  }

  return (
    <div className="lab-page">
      <PageHead title="Last step: 10 quick questions" intro="Answer from your own experience just now. There are no right or wrong answers." />
      <form onSubmit={submit} noValidate className="sus">
        {SUS_ITEMS.map((q, i) => (
          <fieldset key={i} className={`sus__item ${missing.includes(i) ? 'is-missing' : ''}`} id={`sus-${i}`} tabIndex={-1}>
            <legend><span className="num">{i + 1}.</span> {q}</legend>
            <div className="sus__scale">
              <span className="sus__end" aria-hidden="true">Strongly disagree</span>
              {[1, 2, 3, 4, 5].map((v) => (
                <label key={v} className="sus__opt">
                  <input type="radio" name={`sus-${i}`} value={v} checked={answers[i] === v} onChange={() => { const a = [...answers]; a[i] = v; setAnswers(a); setMissing((ms) => ms.filter((x) => x !== i)) }} />
                  <span>{v}<span className="visually-hidden">{v === 1 ? ', strongly disagree' : v === 5 ? ', strongly agree' : ''}</span></span>
                </label>
              ))}
              <span className="sus__end" aria-hidden="true">Strongly agree</span>
            </div>
            {missing.includes(i) && <p className="field__error">Choose an answer for this statement.</p>}
          </fieldset>
        ))}
        <button className="btn btn--signal btn--lg" disabled={busy}>Submit answers</button>
      </form>
    </div>
  )
}

/** Results dashboard for the project team (admin). */
export function LabResults() {
  const [data, setData] = useState(null)
  useEffect(() => { get('/lab/summary').then(setData).catch(() => setData({ sessions: [], tasks: [], sus: { mean: null, count: 0, scores: [] } })) }, [])
  if (!data) return <PageLoading />
  const titles = Object.fromEntries(LAB_TASKS.map((t) => [t.id, t.title]))
  const mean = data.sus?.mean

  return (
    <div>
      <PageHead title="Usability results" intro="Live results from real test sessions. Use these numbers in the evaluation chapter of the report."
        actions={<a className="btn btn--ghost" href={`/api/lab/export.csv?token=${encodeURIComponent(getToken() || '')}`}><Download size={18} aria-hidden="true" /> Download CSV</a>} />

      {data.sessions.length === 0 ? (
        <EmptyState icon={FlaskConical} title="No sessions yet" action={<Link to="/lab" className="btn btn--primary">Run the first session</Link>}>
          Test with at least 5 students. Results appear here as soon as a participant finishes a task.
        </EmptyState>
      ) : (
        <>
          <div className="stats" style={{ marginBottom: 28 }}>
            <div className="stat"><div className="stat__v">{data.sessions.length}</div><div className="stat__k">Participants</div></div>
            <div className="stat"><div className="stat__v">{mean != null ? mean.toFixed(1) : '–'}</div><div className="stat__k">Mean SUS score{mean != null ? `, ${susGrade(mean).toLowerCase()}` : ''}</div></div>
            <div className="stat"><div className="stat__v">{data.tasks.length ? Math.round((data.tasks.reduce((s, t) => s + t.successRate, 0) / data.tasks.length) * 100) : 0}%</div><div className="stat__k">Average task success</div></div>
          </div>

          <section className="section" style={{ marginTop: 0 }} aria-labelledby="tr-h">
            <h2 id="tr-h" style={{ marginBottom: 12 }}>Tasks</h2>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th scope="col">Task</th><th scope="col">Attempts</th><th scope="col">Success</th><th scope="col">Avg time</th><th scope="col">Avg clicks</th><th scope="col">Avg errors</th></tr></thead>
                <tbody>
                  {data.tasks.map((t) => (
                    <tr key={t.taskId}>
                      <td><strong>{titles[t.taskId] || t.taskId}</strong></td>
                      <td className="num">{t.attempts}</td>
                      <td>
                        <div className="bar-cell"><span className="bar-cell__bar"><span style={{ width: `${Math.round(t.successRate * 100)}%` }} /></span><span className="num">{Math.round(t.successRate * 100)}%</span></div>
                      </td>
                      <td className="num">{(t.avgTimeMs / 1000).toFixed(1)} s</td>
                      <td className="num">{t.avgClicks?.toFixed(1)}</td>
                      <td className="num">{t.avgErrors?.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="section" aria-labelledby="sess-h">
            <h2 id="sess-h" style={{ marginBottom: 12 }}>Sessions</h2>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th scope="col">Participant</th><th scope="col">Device</th><th scope="col">Tasks done</th><th scope="col">SUS</th><th scope="col">Date</th></tr></thead>
                <tbody>
                  {data.sessions.map((s) => (
                    <tr key={s.id}>
                      <td><strong>{s.participant}</strong></td>
                      <td>{s.device}</td>
                      <td className="num">{s.tasksSucceeded ?? '–'}/{s.tasksAttempted ?? '–'}</td>
                      <td className="num">{s.susScore ?? '–'}</td>
                      <td className="num">{new Date(s.startedAt || s.started_at).toLocaleString('en-GB', { timeZone: 'Asia/Karachi' })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
