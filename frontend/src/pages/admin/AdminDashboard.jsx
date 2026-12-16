import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client.js'
import { PinIcon } from '../../components/Icons.jsx'
import { Empty, ErrorBox, Loading, StatusBadge } from '../../components/ui.jsx'

const ROLE_LABEL = { PLAYER: 'Player', OWNER: 'Court owner', ADMIN: 'Admin' }

export default function AdminDashboard() {
  const [tab, setTab] = useState('PENDING')
  const [stats, setStats] = useState(null)
  const [courts, setCourts] = useState(null)
  const [users, setUsers] = useState(null)
  const [error, setError] = useState('')

  const loadStats = useCallback(() => api.get('/admin/stats').then(setStats).catch((e) => setError(e.message)), [])
  const loadCourts = useCallback(() => {
    setCourts(null)
    return api.get('/admin/courts' + (tab === 'PENDING' ? '?status=PENDING' : '')).then(setCourts).catch((e) => setError(e.message))
  }, [tab])

  useEffect(() => { loadStats() }, [loadStats])
  useEffect(() => {
    if (tab === 'USERS') { if (!users) api.get('/admin/users').then(setUsers).catch((e) => setError(e.message)) }
    else loadCourts()
  }, [tab, loadCourts, users])

  const review = async (c, approve) => {
    let body
    if (!approve) {
      const note = prompt(`Reason for rejecting "${c.name}" (shown to the owner):`, '')
      if (note === null) return
      body = { note }
    }
    try {
      await api.post(`/admin/courts/${c.id}/${approve ? 'approve' : 'reject'}`, body)
      loadCourts(); loadStats()
    } catch (e) { setError(e.message) }
  }

  return (
    <div>
      <div className="page-head"><div><h1>Admin</h1><p className="muted">Review courts and keep an eye on things.</p></div></div>
      <ErrorBox error={error} />
      {stats && (
        <div className="stats" style={{ marginBottom: 28 }}>
          <div className="card stat"><div className="big-num">{stats.pendingCourts}</div><div className="label">Courts to review</div></div>
          <div className="card stat"><div className="big-num">{stats.approvedCourts}</div><div className="label">Live courts</div></div>
          <div className="card stat"><div className="big-num">{stats.upcomingSessions}</div><div className="label">Upcoming sessions</div></div>
          <div className="card stat"><div className="big-num">{stats.players}</div><div className="label">Players</div></div>
          <div className="card stat"><div className="big-num">{stats.owners}</div><div className="label">Court owners</div></div>
          <div className="card stat"><div className="big-num">{stats.confirmedBookings}</div><div className="label">Confirmed spots</div></div>
        </div>
      )}

      <div className="tabs">
        <button className={'tab' + (tab === 'PENDING' ? ' active' : '')} onClick={() => setTab('PENDING')}>To review</button>
        <button className={'tab' + (tab === 'ALL' ? ' active' : '')} onClick={() => setTab('ALL')}>All courts</button>
        <button className={'tab' + (tab === 'USERS' ? ' active' : '')} onClick={() => setTab('USERS')}>Users</button>
      </div>

      {tab === 'USERS' ? (
        users === null ? <Loading /> : (
          <div className="card roster" style={{ paddingTop: 4, paddingBottom: 4 }}>
            {users.map((u) => (
              <div key={u.id} className="roster-row">
                <div className="who">
                  <div className="name">{u.name}{u.nickname && <span className="muted" style={{ fontWeight: 400 }}> · "{u.nickname}"</span>}</div>
                  <div className="contact">{[u.email, u.phone].filter(Boolean).join(' · ')}</div>
                </div>
                <span className={'badge' + (u.role === 'ADMIN' ? ' badge-dark' : u.role === 'OWNER' ? ' badge-spots' : '')}>{ROLE_LABEL[u.role]}</span>
              </div>
            ))}
          </div>
        )
      ) : courts === null ? <Loading /> : courts.length === 0 ? (
        <Empty title={tab === 'PENDING' ? 'All caught up' : 'No courts yet'}>{tab === 'PENDING' && 'No courts waiting for review.'}</Empty>
      ) : (
        <div className="list">
          {courts.map((c) => (
            <div key={c.id} className="card">
              <div className="row-between" style={{ alignItems: 'flex-start' }}>
                <div className="grow">
                  <h3>{c.name}</h3>
                  <p className="muted small row" style={{ gap: 6, marginTop: 4 }}><PinIcon width={14} height={14} />{c.address}, {c.city}</p>
                  <p className="faint small" style={{ marginTop: 4 }}>Owner: {c.ownerName}{c.contactNumber ? ` · ${c.contactNumber}` : ''}</p>
                </div>
                <StatusBadge status={c.status} />
              </div>
              {c.description && <p className="small muted" style={{ marginTop: 10, whiteSpace: 'pre-line' }}>{c.description}</p>}
              {c.reviewNote && <p className="small" style={{ marginTop: 8, color: 'var(--bad)' }}>Note: {c.reviewNote}</p>}
              <div className="row wrap" style={{ marginTop: 14 }}>
                {c.status !== 'APPROVED' && <button className="btn btn-sm" onClick={() => review(c, true)}>Approve</button>}
                {c.status !== 'REJECTED' && <button className="btn btn-danger btn-sm" onClick={() => review(c, false)}>{c.status === 'APPROVED' ? 'Unpublish' : 'Reject'}</button>}
                {c.status === 'APPROVED' && <Link to={`/courts/${c.id}`} className="btn btn-ghost btn-sm">View</Link>}
                <Link to={`/owner/courts/${c.id}`} className="btn btn-ghost btn-sm">Manage</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
