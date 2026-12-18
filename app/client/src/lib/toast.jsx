import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react'
import { emitUxError } from './lab.jsx'

const ToastContext = createContext(null)
const ICONS = { success: CheckCircle2, error: AlertTriangle, info: Info }

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const id = useRef(0)

  const dismiss = useCallback((tid) => setToasts((ts) => ts.filter((t) => t.id !== tid)), [])

  const show = useCallback((message, { tone = 'success', action, duration = 5000 } = {}) => {
    const tid = ++id.current
    if (tone === 'error') emitUxError(message)
    setToasts((ts) => [...ts.slice(-2), { id: tid, message, tone, action }])
    if (duration) setTimeout(() => dismiss(tid), duration)
    return tid
  }, [dismiss])

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" role="region" aria-label="Messages">
        <div aria-live="polite" aria-atomic="false">
          {toasts.map((t) => {
            const Icon = ICONS[t.tone] || Info
            return (
              <div key={t.id} className={`toast toast--${t.tone}`} role={t.tone === 'error' ? 'alert' : 'status'}>
                <Icon size={20} aria-hidden="true" />
                <p>{t.message}</p>
                {t.action && (
                  <button type="button" className="toast__action" onClick={() => { t.action.onClick(); dismiss(t.id) }}>
                    {t.action.label}
                  </button>
                )}
                <button type="button" className="toast__close" onClick={() => dismiss(t.id)} aria-label="Dismiss message">
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
