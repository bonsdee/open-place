import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api/client.js'
import { fmtFee, METHOD_LABEL } from '../utils/format.js'
import './tournaments.css'

/** Where PayMongo sends the captain back. We never trust the URL alone: we ask the server to check with PayMongo. */
export default function PaymentReturn() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const regId = params.get('reg')
  const cancelled = params.get('result') === 'cancelled'
  const [reg, setReg] = useState(null)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(!cancelled)
  const tries = useRef(0)

  useEffect(() => {
    if (!regId) { setError('Missing registration.'); return }
    let timer
    const check = async () => {
      try {
        const r = await api.post(`/registrations/${regId}/refresh`)
        setReg(r)
        // Payment can take a few seconds to confirm (e.g. GCash). Keep checking for ~40s on the success path.
        if (!cancelled && r.status === 'PENDING_PAYMENT' && tries.current++ < 20) timer = setTimeout(check, 2000)
        else setChecking(false)
      } catch (e) { setError(e.message); setChecking(false) }
    }
    check()
    return () => clearTimeout(timer)
  }, [regId, cancelled])

  const back = <Link to={`/tournaments/${id}`} className="btn btn-block">Back to tournament</Link>

  if (error) return <div className="center-card card"><div className="big-icon bad">!</div><h2>Something went wrong</h2><p className="muted" style={{ margin: '8px 0 20px' }}>{error}</p>{back}</div>
  if (!reg || (checking && reg.status === 'PENDING_PAYMENT')) {
    return (
      <div className="center-card card">
        <div className="big-icon" style={{ background: 'none' }}><div className="spinner" /></div>
        <h2>Confirming your payment…</h2>
        <p className="muted" style={{ marginTop: 8 }}>This usually takes a few seconds. Please don't close this page.</p>
      </div>
    )
  }
  if (reg.status === 'CONFIRMED') {
    return (
      <div className="center-card card">
        <div className="big-icon ok">✓</div>
        <h2>You're registered!</h2>
        <p className="muted" style={{ margin: '8px 0 4px' }}><strong style={{ color: 'var(--text)' }}>{reg.teamName}</strong> · {reg.divisionName}</p>
        <p className="muted small" style={{ marginBottom: 20 }}>
          {reg.tournamentName}. Paid {fmtFee(reg.amount)}{reg.paymentMethod ? ` via ${METHOD_LABEL[reg.paymentMethod] || reg.paymentMethod}` : ''}. A receipt was sent to your email.
        </p>
        {back}
      </div>
    )
  }
  if (reg.status === 'REFUND_DUE') {
    return <div className="center-card card"><div className="big-icon bad">!</div><h2>Payment received, but no spot</h2><p className="muted" style={{ margin: '8px 0 20px' }}>{reg.statusNote}</p>{back}</div>
  }
  // Still pending (cancelled or not yet paid) or expired
  return (
    <div className="center-card card">
      <div className="big-icon wait">…</div>
      <h2>{reg.status === 'EXPIRED' ? 'Your spot was released' : cancelled ? 'Payment not completed' : 'Payment not confirmed yet'}</h2>
      <p className="muted" style={{ margin: '8px 0 20px' }}>
        {reg.status === 'EXPIRED' ? 'The payment window ended before we received payment. You can register again if spots are left.'
          : 'Your team isn\'t registered yet. Your spot is still held for a short time, so you can try again.'}
      </p>
      <div className="stack-sm">
        {reg.canPay && <a href={reg.checkoutUrl} className="btn btn-ball btn-block">Try payment again</a>}
        {back}
      </div>
    </div>
  )
}
