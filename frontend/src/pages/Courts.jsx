import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import { PinIcon, SearchIcon } from '../components/Icons.jsx'
import { Empty, ErrorBox, Loading } from '../components/ui.jsx'

export default function Courts() {
  const [q, setQ] = useState('')
  const [courts, setCourts] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const t = setTimeout(() => {
      api.get('/courts' + (q.trim() ? '?q=' + encodeURIComponent(q.trim()) : ''))
        .then(setCourts).catch((e) => { setError(e.message); setCourts([]) })
    }, 250)
    return () => clearTimeout(t)
  }, [q])

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Courts</h1>
          <p className="muted">Places that host open play.</p>
        </div>
      </div>
      <div className="search" style={{ marginBottom: 20 }}>
        <SearchIcon />
        <input className="input" placeholder="Search by name or city" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <ErrorBox error={error} />
      {courts === null ? <Loading /> : courts.length === 0 ? (
        <Empty title="No courts found">Try a different search.</Empty>
      ) : (
        <div className="grid-2">
          {courts.map((c) => (
            <Link key={c.id} to={`/courts/${c.id}`} className="card card-link">
              <h3>{c.name}</h3>
              <p className="muted small row" style={{ gap: 6, marginTop: 6 }}><PinIcon width={14} height={14} />{c.address}, {c.city}</p>
              {c.description && <p className="small" style={{ marginTop: 10, color: 'var(--muted)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{c.description}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
