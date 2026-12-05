import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { XIcon } from './Icons.jsx'
import { useEffect } from 'react'

export function RequireAuth({ children, roles }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <Loading />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return children
}

export function Loading({ rows = 3 }) {
  return <div className="list">{Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton" />)}</div>
}

export function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

export function ErrorBox({ error }) {
  if (!error) return null
  return <div className="alert alert-error">{error}</div>
}

const STATUS = {
  CONFIRMED: ['badge-ok', "You're in"],
  WAITLISTED: ['badge-wait', 'Waitlisted'],
  CANCELLED: ['badge-bad', 'Cancelled'],
  PENDING: ['badge-wait', 'Pending review'],
  APPROVED: ['badge-ok', 'Approved'],
  REJECTED: ['badge-bad', 'Rejected'],
  OPEN: ['badge-ok', 'Open'],
}

export function StatusBadge({ status, label }) {
  const [cls, text] = STATUS[status] || ['', status]
  return <span className={'badge ' + cls}>{label || text}</span>
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [onClose])
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true">
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><XIcon /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]).join('').toUpperCase()
