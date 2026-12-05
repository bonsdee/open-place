import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import SessionCard from '../components/SessionCard.jsx'
import { SearchIcon } from '../components/Icons.jsx'
import { Empty, ErrorBox, Loading } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { fmtDate, toISODate } from '../utils/format.js'

function nextDays(n) {
  const out = []
  const d = new Date()
  for (let i = 0; i < n; i++) {
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i)
    const iso = toISODate(day)
    const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow'
      : day.toLocaleDateString('en-PH', { weekday: 'short', day: 'numeric' })
    out.push({ iso, label })
  }
  return out
}

export default function Play() {
  const { user } = useAuth()
  const [date, setDate] = useState('')
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [sessions, setSessions] = useState(null)
  const [error, setError] = useState('')
  const days = useMemo(() => nextDays(7), [])

  // debounce search
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300)
    return () => clearTimeout(t)
  }, [q])

  useEffect(() => {
    const params = new URLSearchParams()
    if (date) params.set('date', date)
    if (query) params.set('q', query)
    setSessions(null)
    setError('')
    api.get('/sessions?' + params).then(setSessions).catch((e) => { setError(e.message); setSessions([]) })
  }, [date, query, user])

  // group by date
  const groups = useMemo(() => {
    const map = new Map()
    for (const s of sessions || []) {
      if (!map.has(s.date)) map.set(s.date, [])
      map.get(s.date).push(s)
    }
    return [...map.entries()]
  }, [sessions])

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Find a game.</h1>
          <p className="muted">Open play pickleball sessions near you. Join, show up, play.</p>
        </div>
      </div>

      <div className="stack">
        <div className="search">
          <SearchIcon />
          <input className="input" placeholder="Search court, city or session" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="chips">
          <button className={'chip' + (date === '' ? ' active' : '')} onClick={() => setDate('')}>All upcoming</button>
          {days.map((d) => (
            <button key={d.iso} className={'chip' + (date === d.iso ? ' active' : '')} onClick={() => setDate(d.iso)}>{d.label}</button>
          ))}
          <input type="date" className="chip" style={{ paddingRight: 8 }} value={days.some((d) => d.iso === date) ? '' : date}
            min={days[0].iso} onChange={(e) => setDate(e.target.value)} aria-label="Pick a date" />
        </div>
      </div>

      <div style={{ marginTop: 24 }}>
        <ErrorBox error={error} />
        {sessions === null ? <Loading /> : sessions.length === 0 ? (
          <Empty title="No sessions yet"
            action={<Link to="/courts" className="btn btn-ghost">Browse courts</Link>}>
            {date || query ? 'Try another date or search.' : 'Check back soon. Court owners post new open play sessions regularly.'}
          </Empty>
        ) : (
          groups.map(([d, list]) => (
            <section key={d}>
              <div className="section-title">{fmtDate(d)}</div>
              <div className="list">{list.map((s) => <SessionCard key={s.id} s={s} />)}</div>
            </section>
          ))
        )}
      </div>

      {!user && (
        <div className="card row-between wrap" style={{ marginTop: 40 }}>
          <div>
            <h3>Own a court?</h3>
            <p className="muted small">List it on Open Place and fill your open play sessions.</p>
          </div>
          <Link to="/register?role=OWNER" className="btn btn-ghost">List your court</Link>
        </div>
      )}
    </div>
  )
}
