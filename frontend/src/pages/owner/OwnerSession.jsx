import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api/client.js'
import { SessionForm } from '../../components/Forms.jsx'
import { ArrowLeft, XIcon } from '../../components/Icons.jsx'
import { Empty, ErrorBox, Loading, Modal, StatusBadge } from '../../components/ui.jsx'
import { fmtDateLong, fmtFee, fmtTimeRange, peso } from '../../utils/format.js'

function Row({ e, onPaid, onRemove, showPaid }) {
  return (
    <div className="roster-row">
      {e.waitlistPosition && <span className="badge" style={{ minWidth: 34, justifyContent: 'center' }}>#{e.waitlistPosition}</span>}
      <div className="who">
        <div className="name">{e.nickname ? <>{e.nickname} <span className="muted" style={{ fontWeight: 400 }}>· {e.name}</span></> : e.name}</div>
        <div className="contact">{[e.phone, e.email].filter(Boolean).join(' · ')}</div>
      </div>
      {showPaid && (
        <button className={'toggle' + (e.paid ? ' on' : '')} onClick={() => onPaid(e)}
          aria-label={e.paid ? 'Mark unpaid' : 'Mark paid'} title={e.paid ? 'Paid' : 'Not paid'} />
      )}
      <button className="icon-btn" onClick={() => onRemove(e)} aria-label="Remove player" title="Remove"><XIcon width={16} height={16} /></button>
    </div>
  )
}

export default function OwnerSession() {
  const { id } = useParams()
  const [r, setR] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)

  const load = useCallback(() => api.get(`/owner/sessions/${id}/roster`).then(setR).catch((e) => setError(e.message)), [id])
  useEffect(() => { load() }, [load])

  if (error && !r) return <ErrorBox error={error} />
  if (!r) return <Loading />
  const s = r.session
  const cancelled = s.status === 'CANCELLED'

  const togglePaid = async (e) => {
    // optimistic update
    setR((prev) => ({
      ...prev,
      confirmed: prev.confirmed.map((x) => x.bookingId === e.bookingId ? { ...x, paid: !e.paid } : x),
      paidCount: prev.paidCount + (e.paid ? -1 : 1),
    }))
    try { await api.patch(`/owner/bookings/${e.bookingId}/paid`, { paid: !e.paid }) }
    catch (err) { setError(err.message); load() }
  }
  const remove = async (e) => {
    if (!confirm(`Remove ${e.name} from this session?`)) return
    try { await api.del(`/owner/bookings/${e.bookingId}`); load() } catch (err) { setError(err.message) }
  }
  const cancelSession = async () => {
    if (!confirm('Cancel this session? Players will see it as cancelled. This cannot be undone.')) return
    try { await api.post(`/owner/sessions/${id}/cancel`); load() } catch (err) { setError(err.message) }
  }
  const save = async (form) => { await api.put(`/owner/sessions/${id}`, form); setEditing(false); load() }

  const unpaid = r.confirmed.length - r.paidCount
  const collected = r.paidCount * Number(s.fee)

  return (
    <div>
      <Link to={`/owner/courts/${s.courtId}`} className="back"><ArrowLeft /> {s.courtName}</Link>
      <div className="page-head">
        <div>
          {cancelled && <div style={{ marginBottom: 8 }}><StatusBadge status="CANCELLED" /></div>}
          <h1>{s.title}</h1>
          <p className="muted">{fmtDateLong(s.date)} · {fmtTimeRange(s.startTime, s.endTime)} · {fmtFee(s.fee)}</p>
        </div>
        <div className="row wrap">
          <Link to={`/sessions/${s.id}`} className="btn btn-ghost btn-sm">Public page</Link>
          {!cancelled && <button className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>Edit</button>}
          {!cancelled && <button className="btn btn-danger btn-sm" onClick={cancelSession}>Cancel session</button>}
        </div>
      </div>

      <ErrorBox error={error} />

      <div className="stats">
        <div className="card stat"><div className="big-num">{s.confirmedCount}<span className="faint" style={{ fontSize: '1rem' }}>/{s.maxPlayers}</span></div><div className="label">Players in</div></div>
        <div className="card stat"><div className="big-num">{s.waitlistCount}</div><div className="label">On waitlist</div></div>
        {Number(s.fee) > 0 && <div className="card stat"><div className="big-num">{r.paidCount}<span className="faint" style={{ fontSize: '1rem' }}>/{r.confirmed.length}</span></div><div className="label">Paid · {peso(collected)} collected{unpaid > 0 ? ` · ${unpaid} unpaid` : ''}</div></div>}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="row-between" style={{ marginBottom: 4 }}>
          <h3>Players</h3>
          {Number(s.fee) > 0 && r.confirmed.length > 0 && <span className="muted small">Paid</span>}
        </div>
        {r.confirmed.length === 0 ? <p className="muted small" style={{ padding: '12px 0' }}>No players yet.</p> : (
          <div className="roster">
            {r.confirmed.map((e) => <Row key={e.bookingId} e={e} onPaid={togglePaid} onRemove={remove} showPaid={Number(s.fee) > 0} />)}
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <h3 style={{ marginBottom: 4 }}>Waitlist</h3>
        <p className="muted small">First in line gets moved in automatically when a spot opens.</p>
        {r.waitlist.length === 0 ? <p className="muted small" style={{ padding: '12px 0 0' }}>Nobody waiting.</p> : (
          <div className="roster">{r.waitlist.map((e) => <Row key={e.bookingId} e={e} onRemove={remove} />)}</div>
        )}
      </div>

      {editing && (
        <Modal title="Edit session" onClose={() => setEditing(false)}>
          <SessionForm initial={s} onSubmit={save} submitLabel="Save changes" minPlayers={s.confirmedCount} />
        </Modal>
      )}
    </div>
  )
}
