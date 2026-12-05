import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import SessionCard from '../components/SessionCard.jsx'
import { Empty, ErrorBox, Loading } from '../components/ui.jsx'
import { toISODate } from '../utils/format.js'

export default function MyGames() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('upcoming')

  useEffect(() => { api.get('/me/bookings').then(setItems).catch((e) => { setError(e.message); setItems([]) }) }, [])

  const today = toISODate(new Date())
  const upcoming = (items || []).filter((b) => b.session.date >= today).reverse()
  const past = (items || []).filter((b) => b.session.date < today)
  const list = tab === 'upcoming' ? upcoming : past

  return (
    <div>
      <div className="page-head"><div><h1>My games</h1><p className="muted">Sessions you've joined.</p></div></div>
      <div className="tabs">
        <button className={'tab' + (tab === 'upcoming' ? ' active' : '')} onClick={() => setTab('upcoming')}>Upcoming ({upcoming.length})</button>
        <button className={'tab' + (tab === 'past' ? ' active' : '')} onClick={() => setTab('past')}>Past ({past.length})</button>
      </div>
      <ErrorBox error={error} />
      {items === null ? <Loading /> : list.length === 0 ? (
        <Empty title={tab === 'upcoming' ? 'No upcoming games' : 'No past games yet'}
          action={tab === 'upcoming' && <Link to="/play" className="btn">Find a game</Link>} />
      ) : (
        <div className="list">
          {list.map((b) => (
            <SessionCard key={b.id} s={b.session}
              extra={b.session.status === 'CANCELLED' ? <span className="badge badge-bad">Cancelled by organizer</span>
                : b.status === 'CONFIRMED' && <span className={'badge ' + (b.paid ? 'badge-ok' : '')}>{b.paid ? 'Paid' : 'Pay at venue'}</span>} />
          ))}
        </div>
      )}
    </div>
  )
}
