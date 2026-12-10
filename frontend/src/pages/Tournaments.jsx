import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import { CalendarIcon, PinIcon, SearchIcon } from '../components/Icons.jsx'
import { Empty, ErrorBox, Loading } from '../components/ui.jsx'
import { isOwner, useAuth } from '../context/AuthContext.jsx'
import { fmtDate, fmtFee, fmtTime } from '../utils/format.js'
import './tournaments.css'

export function TournamentCard({ t }) {
  return (
    <Link to={`/tournaments/${t.id}`} className="card card-link t-card">
      <div className="row-between" style={{ alignItems: 'flex-start' }}>
        <h3>{t.name}</h3>
        {t.status === 'COMPLETED' ? <span className="badge">Finished</span>
          : t.registrationOpen ? <span className="badge badge-spots">{t.spotsLeft} team spots left</span>
          : <span className="badge">Registration closed</span>}
      </div>
      <div className="t-meta">
        <span><CalendarIcon width={14} height={14} />{fmtDate(t.date)} · {fmtTime(t.startTime)}</span>
        <span><PinIcon width={14} height={14} />{t.courtName}, {t.courtCity}</span>
      </div>
      <div className="div-chips">{t.divisions.map((d) => <span key={d.id} className="badge">{d.name}</span>)}</div>
      <div className="t-foot">
        <span className="fee">{Number(t.minFee) > 0 ? `From ${fmtFee(t.minFee)} per team` : 'Free entry'}</span>
        <span className="muted small">{t.teamsConfirmed} teams in</span>
      </div>
    </Link>
  )
}

export default function Tournaments() {
  const { user } = useAuth()
  const [q, setQ] = useState('')
  const [list, setList] = useState(null)
  const [past, setPast] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    const t = setTimeout(() => {
      api.get('/tournaments' + (q.trim() ? '?q=' + encodeURIComponent(q.trim()) : '')).then(setList).catch((e) => { setError(e.message); setList([]) })
    }, 250)
    return () => clearTimeout(t)
  }, [q])
  useEffect(() => { api.get('/tournaments?past=true').then(setPast).catch(() => {}) }, [])

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Tournaments</h1>
          <p className="muted">Sign up with your doubles partner. Your team is in once the entry fee is paid.</p>
        </div>
        {isOwner(user) && <Link to="/owner/tournaments/new" className="btn">Host a tournament</Link>}
      </div>
      <div className="search" style={{ marginBottom: 20 }}>
        <SearchIcon />
        <input className="input" placeholder="Search tournament, court or city" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <ErrorBox error={error} />
      {list === null ? <Loading /> : list.length === 0 ? (
        <Empty title="No upcoming tournaments">{q ? 'Try another search.' : 'Check back soon.'}</Empty>
      ) : (
        <div className="grid-2">{list.map((t) => <TournamentCard key={t.id} t={t} />)}</div>
      )}
      {past.length > 0 && !q && (
        <>
          <div className="section-title">Past tournaments</div>
          <div className="grid-2">{past.map((t) => <TournamentCard key={t.id} t={t} />)}</div>
        </>
      )}
    </div>
  )
}
