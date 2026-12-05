import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client.js'
import SessionCard from '../components/SessionCard.jsx'
import { ArrowLeft, NoteIcon, PhoneIcon, PinIcon } from '../components/Icons.jsx'
import { Empty, ErrorBox, Loading } from '../components/ui.jsx'

export default function CourtDetail() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => { api.get(`/courts/${id}`).then(setData).catch((e) => setError(e.message)) }, [id])

  if (error) return <ErrorBox error={error} />
  if (!data) return <Loading />
  const { court, sessions } = data

  return (
    <div>
      <Link to="/courts" className="back"><ArrowLeft /> Courts</Link>
      <h1>{court.name}</h1>
      <div className="card kv" style={{ marginTop: 20 }}>
        <div className="kv-item"><PinIcon /><span>{court.address}, {court.city}</span></div>
        {court.contactNumber && <div className="kv-item"><PhoneIcon /><a href={`tel:${court.contactNumber}`}>{court.contactNumber}</a></div>}
        {court.description && <div className="kv-item"><NoteIcon /><span style={{ whiteSpace: 'pre-line' }}>{court.description}</span></div>}
      </div>
      <div className="section-title">Upcoming open play</div>
      {sessions.length === 0 ? <Empty title="No upcoming sessions">Check back soon.</Empty> : (
        <div className="list">{sessions.map((s) => <SessionCard key={s.id} s={s} showCourt={false} />)}</div>
      )}
    </div>
  )
}
