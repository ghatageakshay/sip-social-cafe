import { createContext, useCallback, useContext, useState } from 'react'
import { Bell, CheckCircle2, AlertCircle, X } from 'lucide-react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((curr) => curr.filter((t) => t.id !== id))
  }, [])

  const push = useCallback(
    (message, type = 'info', title = '') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setToasts((curr) => [...curr.slice(-3), { id, message, type, title }])
      setTimeout(() => dismiss(id), 4500)
    },
    [dismiss]
  )

  return (
    <ToastContext.Provider value={{ push, success: (m, t) => push(m, 'success', t), error: (m, t) => push(m, 'error', t), notify: (m, t) => push(m, 'notify', t) }}>
      {children}
      <div className="toast-stack no-print" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            <span className="toast-icon">
              {t.type === 'success' ? <CheckCircle2 size={18} /> : t.type === 'error' ? <AlertCircle size={18} /> : <Bell size={18} />}
            </span>
            <div className="toast-body">
              {t.title && <strong>{t.title}</strong>}
              <p>{t.message}</p>
            </div>
            <button type="button" className="icon-button" onClick={() => dismiss(t.id)} aria-label="Dismiss notification">
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
