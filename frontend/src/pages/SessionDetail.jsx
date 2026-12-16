import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client.js'
import { ArrowLeft, CalendarIcon, ClockIcon, NoteIcon, PinIcon, WalletIcon } from '../components/Icons.jsx'
import { ErrorBox, Loading, StatusBadge, initials } from '../components/ui.jsx'
import { SpotsBadge } from '../components/SessionCard.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { fmtDateLong, fmtFee, fmtTimeRange } from '../utils/format.js'

const shortName = (full = '') => { const p = full.trim().split(/\s+/); return p.length < 2 ? p[0] : `${p[0]} ${p[p.length - 1][0]}.` }

export default function SessionDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [s, setS] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState(null)

  useEffect(() => {
    setError('')
    api.get(`/sessions/${id}`).then(setS).catch((e) => setError(e.message))
  }, [id, user])

  const act = async (kind) => {
    if (!user) return navigate('/login', { state: { from: `/sessions/${id}` } })
    if (kind === 'leave' && !confirm(s.myStatus === 'WAITLISTED' ? 'Leave the waitlist?' : 'Give up your spot?')) return
    setBusy(true); setFlash(null)
    try {
      const updated = await api.post(`/sessions/${id}/${kind}`)
      setS(updated)
      if (kind === 'join') {
        setFlash(updated.myStatus === 'CONFIRMED'
          ? { type: 'ok', text: "You're in! Pay at the venue when you arrive." }
          : { type: 'wait', text: `Session is full. You're #${updated.myWaitlistPosition} on the waitlist. You'll be moved in automatically if a spot opens.` })
      } else {
        setFlash({ type: 'ok', text: 'Done. Your spot was released.' })
      }
    } catch (e) {
      setFlash({ type: 'error', text: e.message })
    } finally {
      setBusy(false)
    }
  }

  if (error) return <><Link to="/play" className="back"><ArrowLeft /> Back</Link><ErrorBox error={error} /></>
  if (!s) return <Loading />

  const cancelled = s.status === 'CANCELLED'
  const pct = Math.min(100, Math.round((s.confirmedCount / s.maxPlayers) * 100))
  const full = s.spotsLeft === 0

  let action
  if (cancelled) action = <button className="btn btn-block" disabled>Session cancelled</button>
  else if (s.myStatus === 'CONFIRMED') action = <button className="btn btn-ghost btn-block" disabled={busy || s.started} onClick={() => act('leave')}>{s.started ? 'In progress' : 'Leave session'}</button>
  else if (s.myStatus === 'WAITLISTED') action = <button className="btn btn-ghost btn-block" disabled={busy} onClick={() => act('leave')}>Leave waitlist</button>
  else if (s.started) action = <button className="btn btn-block" disabled>Already started</button>
  else action = (
    <button className={'btn btn-block' + (full ? '' : ' btn-ball')} disabled={busy} onClick={() => act('join')}>
      {!user ? 'Log in to join' : full ? 'Join waitlist' : 'Join session'}
    </button>
  )

  return (
    <div className="has-action-bar">
      <Link to="/play" className="back"><ArrowLeft /> All sessions</Link>
      <div className="row wrap" style={{ gap: 8, marginBottom: 10 }}>
        <SpotsBadge s={s} />
        {s.myStatus && <StatusBadge status={s.myStatus} label={s.myStatus === 'WAITLISTED' ? `Waitlist #${s.myWaitlistPosition}` : undefined} />}
      </div>
      <h1>{s.title}</h1>
      <p className="muted" style={{ marginTop: 6 }}>
        at <Link to={`/courts/${s.courtId}`} style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>{s.courtName}</Link>
      </p>

      <div className="detail-grid" style={{ marginTop: 24 }}>
        <div className="stack">
          {flash && <div className={'alert alert-' + flash.type}>{flash.text}</div>}
          {cancelled && <div className="alert alert-error">The organizer cancelled this session.</div>}
          <div className="card kv">
            <div className="kv-item"><CalendarIcon /><span>{fmtDateLong(s.date)}</span></div>
            <div className="kv-item"><ClockIcon /><span>{fmtTimeRange(s.startTime, s.endTime)}</span></div>
            <div className="kv-item"><PinIcon /><span>{s.courtAddress}, {s.courtCity}</span></div>
            <div className="kv-item"><WalletIcon /><span>{fmtFee(s.fee)}{Number(s.fee) > 0 && <span className="muted"> · pay at the venue</span>}</span></div>
            {s.notes && <div className="kv-item"><NoteIcon /><span style={{ whiteSpace: 'pre-line' }}>{s.notes}</span></div>}
          </div>

          <div className="card">
            <div className="row-between" style={{ marginBottom: 12 }}>
              <h3>Players</h3>
              <span className="muted small">{s.confirmedCount}/{s.maxPlayers}{s.waitlistCount > 0 && ` · ${s.waitlistCount} waiting`}</span>
            </div>
            {s.players?.length ? (
              <div className="players">
                {s.players.map((p, i) => <span key={i} className="player-pill"><span className="avatar">{initials(p)}</span>{p}</span>)}
              </div>
            ) : <p className="muted small">No one yet. Be the first!</p>}
            {user && !user.nickname && (
              <p className="small muted" style={{ marginTop: 12 }}>
                Players see you as "{shortName(user.name)}". <Link to="/account" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>Set an in-game name</Link>
              </p>
            )}
          </div>
        </div>

        <div className="card sticky hide-mobile">
          <div className="big-num">{cancelled ? '—' : s.spotsLeft}</div>
          <p className="muted small" style={{ marginTop: 4 }}>{s.spotsLeft === 1 ? 'spot left' : 'spots left'} of {s.maxPlayers}</p>
          <div className="progress" style={{ margin: '16px 0 20px' }}><div style={{ width: pct + '%' }} /></div>
          {action}
          {full && !s.myStatus && !cancelled && !s.started && (
            <p className="faint small center" style={{ marginTop: 10 }}>You'll be moved in automatically when someone leaves.</p>
          )}
        </div>
      </div>

      <div className="action-bar">
        <div>
          <div style={{ fontWeight: 700 }}>{fmtFee(s.fee)}</div>
          <div className="muted small">{cancelled ? 'Cancelled' : `${s.spotsLeft} left`}</div>
        </div>
        {action}
      </div>
    </div>
  )
}
