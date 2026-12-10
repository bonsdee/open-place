import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client.js'
import { ErrorBox, Loading } from '../components/ui.jsx'
import { fmtFee } from '../utils/format.js'
import './tournaments.css'

/** Local test mode only: stands in for the PayMongo checkout page when no PayMongo key is configured. */
export default function MockCheckout() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [reg, setReg] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { api.get(`/registrations/${id}`).then(setReg).catch((e) => setError(e.message)) }, [id])

  const back = (result) => navigate(`/tournaments/${reg.tournamentId}/payment?reg=${id}&result=${result}`, { replace: true })
  const pay = async () => {
    setBusy(true)
    try { await api.post(`/payments/mock/${id}/pay`); back('success') } catch (e) { setError(e.message); setBusy(false) }
  }

  if (error && !reg) return <div className="center-card"><ErrorBox error={error} /></div>
  if (!reg) return <Loading rows={1} />
  return (
    <div className="center-card card" style={{ textAlign: 'left' }}>
      <div className="mock-banner">TEST MODE: no real money moves. Set PAYMONGO_SECRET_KEY to use PayMongo.</div>
      <p className="muted small">Pay to</p>
      <h2>Open Place</h2>
      <div className="pay-summary" style={{ margin: '16px 0' }}>
        <div className="row-between"><span>{reg.tournamentName}</span></div>
        <div className="muted small">{reg.divisionName} · {reg.teamName}</div>
        <div className="row-between" style={{ marginTop: 6 }}><span>Total</span><strong>{fmtFee(reg.amount)}</strong></div>
      </div>
      <ErrorBox error={error} />
      <div className="stack-sm">
        <button className="btn btn-block" disabled={busy} onClick={pay}>{busy ? 'Processing…' : `Pay ${fmtFee(reg.amount)} (test)`}</button>
        <button className="btn btn-ghost btn-block" disabled={busy} onClick={() => back('cancelled')}>Cancel</button>
      </div>
    </div>
  )
}
