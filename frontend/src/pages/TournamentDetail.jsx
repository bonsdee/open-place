import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client.js'
import Bracket from '../components/Bracket.jsx'
import { ArrowLeft, CalendarIcon, ClockIcon, PinIcon } from '../components/Icons.jsx'
import { ErrorBox, Loading, Modal } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useNow } from '../hooks.js'
import { fmtDate, fmtDateTime, fmtFee, fmtTime, REG_STATUS, timeLeft } from '../utils/format.js'
import './tournaments.css'

const METHODS = ['GCash', 'Maya', 'Card']

function RegisterModal({ division, tournament, provider, onClose, onDone }) {
  const { user } = useAuth()
  const [form, setForm] = useState({ teamName: '', partnerName: '', partnerEmail: '', partnerPhone: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const paid = Number(division.entryFee) > 0

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const res = await api.post(`/tournaments/divisions/${division.id}/register`, form)
      if (res.checkoutUrl) window.location.href = res.checkoutUrl // off to PayMongo (or the local test page)
      else onDone(res.registration)
    } catch (err) {
      setError(err.message); setBusy(false)
    }
  }

  return (
    <Modal title={`Register a duo · ${division.name}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <ErrorBox error={error} />
        <div className="field">
          <label>You (captain)</label>
          <input className="input" value={`${user.name} · ${user.email}`} disabled />
        </div>
        <div className="form-row stack-mobile">
          <div className="field"><label htmlFor="pn">Partner's full name</label><input id="pn" className="input" required maxLength={100} value={form.partnerName} onChange={set('partnerName')} /></div>
          <div className="field"><label htmlFor="pe">Partner's email</label><input id="pe" className="input" type="email" required value={form.partnerEmail} onChange={set('partnerEmail')} /></div>
        </div>
        <div className="form-row stack-mobile">
          <div className="field"><label htmlFor="pp">Partner's mobile <span className="faint">(optional)</span></label><input id="pp" className="input" type="tel" maxLength={30} value={form.partnerPhone} onChange={set('partnerPhone')} /></div>
          <div className="field"><label htmlFor="tn">Team name <span className="faint">(optional)</span></label><input id="tn" className="input" maxLength={60} value={form.teamName} onChange={set('teamName')} placeholder="e.g. Dink Dynasty" /></div>
        </div>
        {paid ? (
          <div className="pay-summary">
            <div className="row-between"><span>Entry fee (whole team)</span><strong>{fmtFee(division.entryFee)}</strong></div>
            <span className="muted small">
              Your team is registered only after payment goes through. We'll hold your spot for 30 minutes while you pay.
            </span>
            <div className="pay-methods">{(provider === 'mock' ? ['Test payment'] : METHODS).map((m) => <span key={m}>{m}</span>)}</div>
          </div>
        ) : <div className="alert alert-ok">Free entry. Your team is registered right away.</div>}
        <button className="btn btn-block" disabled={busy}>
          {busy ? 'Please wait…' : paid ? `Continue to payment · ${fmtFee(division.entryFee)}` : 'Register team'}
        </button>
        <p className="faint small center">{tournament.name} · {fmtDate(tournament.date)}</p>
      </form>
    </Modal>
  )
}

function MyRegistration({ r, onCancel }) {
  const now = useNow(1000)
  const [cls, label] = REG_STATUS[r.status] || ['', r.status]
  const left = r.status === 'PENDING_PAYMENT' ? timeLeft(r.holdExpiresAt, now) : null
  return (
    <div className="card my-reg">
      <div className="grow">
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <strong>{r.teamName}</strong><span className={'badge ' + cls}>{label}</span>
        </div>
        <div className="muted small" style={{ marginTop: 4 }}>
          {r.divisionName} · with {r.partnerName}
          {r.status === 'CONFIRMED' && Number(r.amount) > 0 && ` · paid ${fmtFee(r.amount)}`}
        </div>
        {left && <div className="small" style={{ marginTop: 4 }}>Spot held for <span className="hold-timer">{left}</span>. Pay to lock it in.</div>}
        {r.statusNote && <div className="small" style={{ marginTop: 4, color: r.status === 'REFUND_DUE' ? 'var(--bad)' : 'var(--muted)' }}>{r.statusNote}</div>}
      </div>
      {r.canPay && left && (
        <div className="row">
          <button className="btn btn-ghost btn-sm" onClick={() => onCancel(r)}>Cancel</button>
          <a href={r.checkoutUrl} className="btn btn-sm btn-ball">Complete payment</a>
        </div>
      )}
    </div>
  )
}

export default function TournamentDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [registering, setRegistering] = useState(null)
  const [flash, setFlash] = useState(null)
  const [tab, setTab] = useState(null)
  const [bracket, setBracket] = useState(null)

  const load = useCallback(() => api.get(`/tournaments/${id}`).then((res) => {
    setD(res)
    setTab((cur) => cur ?? res.tournament.divisions[0]?.id)
  }).catch((e) => setError(e.message)), [id])
  useEffect(() => { load() }, [load, user])

  const division = d?.tournament.divisions.find((x) => x.id === tab)
  useEffect(() => {
    setBracket(null)
    if (division?.bracketGenerated) api.get(`/tournaments/divisions/${division.id}/bracket`).then(setBracket).catch(() => {})
  }, [division?.id, division?.bracketGenerated])

  if (error && !d) return <><Link to="/tournaments" className="back"><ArrowLeft /> Tournaments</Link><ErrorBox error={error} /></>
  if (!d) return <Loading />
  const t = d.tournament
  const mine = d.myRegistrations
  const myDivisionIds = new Set(mine.filter((r) => r.status === 'CONFIRMED' || r.status === 'PENDING_PAYMENT').map((r) => r.divisionId))

  const startRegister = (div) => {
    if (!user) return navigate('/login', { state: { from: location.pathname } })
    setRegistering(div)
  }
  const cancelHold = async (r) => {
    if (!confirm('Cancel this registration and release the spot?')) return
    try { await api.post(`/registrations/${r.id}/cancel`); load() } catch (e) { setFlash({ type: 'error', text: e.message }); load() }
  }

  return (
    <div>
      <Link to="/tournaments" className="back"><ArrowLeft /> Tournaments</Link>
      <section className="t-hero">
        <div className="row wrap" style={{ gap: 6, position: 'relative', zIndex: 1 }}>
          {t.status === 'CANCELLED' ? <span className="badge badge-bad">Cancelled</span>
            : t.status === 'COMPLETED' ? <span className="badge">Finished</span>
            : t.registrationOpen ? <span className="badge badge-ok">Registration open</span>
            : <span className="badge">Registration closed</span>}
          {t.registrationOpen && <span className="badge">Closes {fmtDateTime(t.registrationDeadline)}</span>}
        </div>
        <h1 style={{ position: 'relative', zIndex: 1 }}>{t.name}</h1>
        <div className="t-meta" style={{ position: 'relative', zIndex: 1 }}>
          <span><CalendarIcon width={15} height={15} />{fmtDate(t.date)}</span>
          <span><ClockIcon width={15} height={15} />Starts {fmtTime(t.startTime)}</span>
          <span><PinIcon width={15} height={15} /><Link to={`/courts/${t.courtId}`} style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>{t.courtName}</Link>, {t.courtCity}</span>
        </div>
      </section>

      <div className="stack" style={{ marginTop: 16 }}>
        {flash && <div className={'alert alert-' + flash.type}>{flash.text}</div>}
        {t.status === 'CANCELLED' && <div className="alert alert-error">The organizer cancelled this tournament. Paid teams will be refunded.</div>}
        {mine.length > 0 && (
          <div>
            <div className="section-title" style={{ marginTop: 8 }}>Your teams</div>
            <div className="list">{mine.map((r) => <MyRegistration key={r.id} r={r} onCancel={cancelHold} />)}</div>
          </div>
        )}
        {t.description && <p className="card" style={{ whiteSpace: 'pre-line' }}>{t.description}</p>}
      </div>

      <div className="section-title">Divisions · doubles</div>
      <div className="divisions">
        {t.divisions.map((div) => {
          const pctC = (div.confirmedTeams / div.maxTeams) * 100, pctH = (div.heldSpots / div.maxTeams) * 100
          const already = myDivisionIds.has(div.id)
          return (
            <div key={div.id} className="card division">
              <div className="division-top">
                <div><h3>{div.name}</h3><p className="muted small">{div.confirmedTeams} of {div.maxTeams} teams registered</p></div>
                <div className="division-fee">{Number(div.entryFee) > 0 ? fmtFee(div.entryFee) : 'Free'}<small>{Number(div.entryFee) > 0 ? ' / team' : ''}</small></div>
              </div>
              <div className="cap-bar" title={`${div.confirmedTeams} paid · ${div.heldSpots} paying now`}>
                <div className="c" style={{ width: pctC + '%' }} /><div className="h" style={{ width: pctH + '%' }} />
              </div>
              <div className="row-between">
                <span className="small muted">
                  {div.champion ? <>🏆 {div.champion.name}</> : div.spotsLeft > 0 ? `${div.spotsLeft} spots left` : 'Full'}
                  {div.heldSpots > 0 && ` · ${div.heldSpots} paying now`}
                </span>
                {t.registrationOpen && (
                  already ? <span className="badge badge-ok">You're in</span>
                    : <button className="btn btn-sm" disabled={div.spotsLeft === 0} onClick={() => startRegister(div)}>
                      {div.spotsLeft === 0 ? 'Full' : 'Register duo'}
                    </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="section-title">Teams & brackets</div>
      <div className="tabs">
        {t.divisions.map((div) => (
          <button key={div.id} className={'tab' + (tab === div.id ? ' active' : '')} onClick={() => setTab(div.id)}>{div.name}</button>
        ))}
      </div>
      {division && (
        division.bracketGenerated ? (bracket ? <Bracket bracket={bracket} /> : <Loading rows={1} />) : (
          <div className="card">
            {(d.teams[division.id] || []).length === 0 ? <p className="muted small">No teams yet. Be the first to register!</p> : (
              <div className="team-list">
                {d.teams[division.id].map((tm) => <span key={tm.id} className="player-pill" style={{ paddingLeft: 10 }} title={tm.players}>{tm.name}</span>)}
              </div>
            )}
            <p className="faint small" style={{ marginTop: 12 }}>The bracket is drawn after registration closes.</p>
          </div>
        )
      )}

      {registering && (
        <RegisterModal division={registering} tournament={t} provider={d.paymentProvider}
          onClose={() => setRegistering(null)}
          onDone={() => { setRegistering(null); setFlash({ type: 'ok', text: 'Your team is registered!' }); load() }} />
      )}
    </div>
  )
}
