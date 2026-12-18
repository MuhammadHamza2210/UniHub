import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CheckCircle2, Flag, Play } from 'lucide-react'
import { LAB_TASKS, useLab } from '../lib/lab.jsx'

/** Floating instruction card shown to a participant during a usability test session. */
export default function LabPanel() {
  const { lab, task, beginTask, giveUp } = useLab()
  const nav = useNavigate()
  const loc = useLocation()

  useEffect(() => {
    if (lab?.state === 'sus' && loc.pathname !== '/lab/questionnaire') nav('/lab/questionnaire')
  }, [lab?.state, loc.pathname, nav])

  if (!lab || !task || !['brief', 'running', 'success', 'skipped'].includes(lab.state)) return null
  const n = lab.index + 1

  return (
    <div className={`lab-panel lab-panel--${lab.state}`} data-lab-panel role="region" aria-label="Usability test task" aria-live="polite">
      <div className="lab-panel__progress" aria-hidden="true">
        {LAB_TASKS.map((tk, i) => <span key={tk.id} className={i < lab.index ? 'done' : i === lab.index ? 'current' : ''} />)}
      </div>
      <div className="lab-panel__body">
        <p className="lab-panel__step">Task {n} of {LAB_TASKS.length}</p>
        {lab.state === 'success' ? (
          <p className="lab-panel__text lab-panel__text--ok"><CheckCircle2 aria-hidden="true" /> Task complete. Well done.</p>
        ) : lab.state === 'skipped' ? (
          <p className="lab-panel__text">Moving to the next task.</p>
        ) : (
          <p className="lab-panel__text">{task.text}</p>
        )}
      </div>
      <div className="lab-panel__actions">
        {lab.state === 'brief' && (
          <button type="button" className="btn btn--signal" onClick={beginTask}><Play size={18} aria-hidden="true" /> Start task</button>
        )}
        {lab.state === 'running' && (
          <button type="button" className="btn btn--ghost lab-panel__giveup" onClick={giveUp}><Flag size={16} aria-hidden="true" /> I can't do this</button>
        )}
      </div>
    </div>
  )
}
