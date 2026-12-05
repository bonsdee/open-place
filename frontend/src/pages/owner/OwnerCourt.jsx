import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api/client.js'
import { CourtForm, SessionForm } from '../../components/Forms.jsx'
import { ArrowLeft, PinIcon, PlusIcon } from '../../components/Icons.jsx'
import SessionCard from '../../components/SessionCard.jsx'
import { Empty, ErrorBox, Loading, Modal, StatusBadge } from '../../components/ui.jsx'
import { toISODate } from '../../utils/format.js'

export default function OwnerCourt() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [modal, setModal] = useState(null) // 'edit' | 'session'
  const [tab, setTab] = useState('upcoming')

  const load = useCallback(() => api.get(`/owner/courts/${id}`).then(setData).catch((e) => setError(e.message)), [id])
  useEffect(() => { load() }, [load])

  if (error && !data) return <ErrorBox error={error} />
  if (!data) return <Loading />
  const { court, sessions } = data
  const approved = court.status === 'APPROVED'

  const today = toISODate(new Date())
  const upcoming = sessions.filter((s) => s.date >= today && s.status === 'OPEN').reverse()
  const past = sessions.filter((s) => s.date < today || s.status === 'CANCELLED')
  const list = tab === 'upcoming' ? upcoming : past

  const saveCourt = async (form) => { await api.put(`/owner/courts/${id}`, form); setModal(null); load() }
  const createSession = async (form) => {
    const s = await api.post(`/owner/courts/${id}/sessions`, form)
    navigate(`/owner/sessions/${s.id}`)
  }
  const deleteCourt = async () => {
    if (!confirm(`Delete ${court.name}? This can't be undone.`)) return
    try { await api.del(`/owner/courts/${id}`); navigate('/owner') } catch (e) { alert(e.message) }
  }

  return (
    <div>
      <Link to="/owner" className="back"><ArrowLeft /> Dashboard</Link>
      <div className="page-head">
        <div>
          <div style={{ marginBottom: 8 }}><StatusBadge status={court.status} /></div>
          <h1>{court.name}</h1>
          <p className="muted row" style={{ gap: 6 }}><PinIcon width={14} height={14} />{court.address}, {court.city}</p>
        </div>
        <div className="row">
          <button className="btn btn-ghost btn-sm" onClick={() => setModal('edit')}>Edit court</button>
          {sessions.length === 0 && <button className="btn btn-danger btn-sm" onClick={deleteCourt}>Delete</button>}
        </div>
      </div>

      {court.status === 'PENDING' && <div className="alert alert-wait">Waiting for admin approval. You can post sessions once it's approved.</div>}
      {court.status === 'REJECTED' && (
        <div className="alert alert-error">
          This court was not approved{court.reviewNote ? `: ${court.reviewNote}` : '.'} Edit the details to resubmit it for review.
        </div>
      )}

      <div className="row-between" style={{ margin: '28px 0 12px' }}>
        <h2>Sessions</h2>
        <button className="btn btn-sm" disabled={!approved} onClick={() => setModal('session')}><PlusIcon /> New session</button>
      </div>
      <div className="tabs">
        <button className={'tab' + (tab === 'upcoming' ? ' active' : '')} onClick={() => setTab('upcoming')}>Upcoming ({upcoming.length})</button>
        <button className={'tab' + (tab === 'past' ? ' active' : '')} onClick={() => setTab('past')}>Past & cancelled ({past.length})</button>
      </div>
      {list.length === 0 ? (
        <Empty title={tab === 'upcoming' ? 'No upcoming sessions' : 'Nothing here yet'}
          action={tab === 'upcoming' && approved && <button className="btn" onClick={() => setModal('session')}>Post a session</button>} />
      ) : (
        <div className="list">{list.map((s) => <SessionCard key={s.id} s={s} showCourt={false} to={`/owner/sessions/${s.id}`} />)}</div>
      )}

      {modal === 'edit' && (
        <Modal title="Edit court" onClose={() => setModal(null)}>
          <CourtForm initial={court} onSubmit={saveCourt} submitLabel={court.status === 'REJECTED' ? 'Save & resubmit' : 'Save changes'} />
        </Modal>
      )}
      {modal === 'session' && (
        <Modal title="New open play session" onClose={() => setModal(null)}>
          <SessionForm onSubmit={createSession} submitLabel="Post session" />
        </Modal>
      )}
    </div>
  )
}
