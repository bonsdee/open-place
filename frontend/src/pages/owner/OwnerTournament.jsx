import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api/client.js'
import Bracket from '../../components/Bracket.jsx'
import { ArrowLeft } from '../../components/Icons.jsx'
import { ErrorBox, Loading, Modal } from '../../components/ui.jsx'
import { useNow } from '../../hooks.js'
import { fmtDate, fmtDateTime, fmtFee, fmtTime, METHOD_LABEL, peso, REG_STATUS, timeLeft } from '../../utils/format.js'
import '../tournaments.css'
import '../dashboard.css'

function ResultModal({ match, onClose, onSaved }) {
  const [winner, setWinner] = useState(match.winnerId)
  const [score, setScore] = useState(match.score || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    if (!winner) return setError('Pick the winning team.')
    setBusy(true); setError('')
    try { onSaved(await api.post(`/owner/matches/${match.id}/result`, { winnerTeamId: winner, score })) } catch (e) { setError(e.message); setBusy(false) }
  }
  const clear = async () => {
    setBusy(true); setError('')
    try { onSaved(await api.del(`/owner/matches/${match.id}/result`)) } catch (e) { setError(e.message); setBusy(false) }
  }
  return (
    <Modal title="Match result" onClose={onClose}>
      <div className="form">
        <ErrorBox error={error} />
        <div className="field"><label>Winner</label>
          <div className="winner-pick">
            {[match.team1, match.team2].map((t) => (
              <button key={t.id} type="button" className={winner === t.id ? 'active' : ''} onClick={() => setWinner(t.id)}>
                <strong>{t.name}</strong>{t.name !== t.players && <div className="muted small">{t.players}</div>}
              </button>
            ))}
          </div>
        </div>
        <div className="field"><label htmlFor="score">Score <span className="faint">(optional)</span></label>
          <input id="score" className="input" maxLength={60} value={score} onChange={(e) => setScore(e.target.value)} placeholder="e.g. 11-7, 9-11, 11-8" /></div>
        <button className="btn btn-block" disabled={busy} onClick={save}>Save result</button>
        {match.status === 'DONE' && <button className="btn btn-ghost btn-block" disabled={busy} onClick={clear}>Clear result</button>}
      </div>
    </Modal>
  )
}

function TeamRow({ t, onRefunded, now }) {
  const [cls, label] = REG_STATUS[t.status] || ['', t.status]
  const left = t.status === 'PENDING_PAYMENT' ? timeLeft(t.holdExpiresAt, now) : null
  return (
    <div className="team-row">
      <div>
        <div className="fav-name">{t.name}</div>
        <div className="people">
          {t.captainName} (captain){t.captainPhone ? ` · ${t.captainPhone}` : ''} · {t.captainEmail}<br />
          {t.partnerName}{t.partnerPhone ? ` · ${t.partnerPhone}` : ''} · {t.partnerEmail}
        </div>
        {t.statusNote && <div className="small" style={{ color: 'var(--bad)', marginTop: 2 }}>{t.statusNote}</div>}
      </div>
      <div className="side">
        <span className={'badge ' + cls}>{left ? `Paying · ${left}` : label}</span>
        {t.paidAt && Number(t.amount) > 0 && <span className="faint small">{fmtFee(t.amount)} · {METHOD_LABEL[t.paymentMethod] || t.paymentMethod}</span>}
        {t.status === 'REFUND_DUE' && <button className="btn btn-ghost btn-sm" onClick={() => onRefunded(t)}>Mark refunded</button>}
      </div>
    </div>
  )
}

export default function OwnerTournament() {
  const { id } = useParams()
  const now = useNow(1000)
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState(null)
  const [bracket, setBracket] = useState(null)
  const [match, setMatch] = useState(null)

  const load = useCallback(() => api.get(`/owner/tournaments/${id}`).then((res) => {
    setD(res); setTab((cur) => cur ?? res.tournament.divisions[0]?.id)
  }).catch((e) => setError(e.message)), [id])
  useEffect(() => { load() }, [load])

  const division = d?.tournament.divisions.find((x) => x.id === tab)
  useEffect(() => {
    setBracket(null)
    if (division?.bracketGenerated) api.get(`/tournaments/divisions/${division.id}/bracket`).then(setBracket).catch((e) => setError(e.message))
  }, [division?.id, division?.bracketGenerated])

  if (error && !d) return <ErrorBox error={error} />
  if (!d) return <Loading />
  const t = d.tournament
  const live = t.status !== 'CANCELLED' && t.status !== 'COMPLETED'
  const teams = (division && d.teams[division.id]) || []
  const confirmedTotal = t.divisions.reduce((n, x) => n + x.confirmedTeams, 0)
  const capacity = t.divisions.reduce((n, x) => n + x.maxTeams, 0)

  const act = async (fn, confirmText) => {
    if (confirmText && !confirm(confirmText)) return
    setError('')
    try { await fn(); await load() } catch (e) { setError(e.message) }
  }
  const generate = () => act(async () => setBracket(await api.post(`/owner/divisions/${division.id}/bracket`)),
    `Draw the ${division.name} bracket now? Teams are placed at random. ${division.confirmedTeams} paid teams will be included.`)
  const reset = () => act(async () => { await api.del(`/owner/divisions/${division.id}/bracket`); setBracket(null) }, 'Delete this bracket so you can draw it again?')

  return (
    <div className="dash">
      <Link to="/owner" className="back"><ArrowLeft /> Dashboard</Link>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
            <span className={'badge ' + (t.status === 'OPEN' ? (t.registrationOpen ? 'badge-ok' : '') : t.status === 'CANCELLED' ? 'badge-bad' : '')}>
              {t.status === 'OPEN' ? (t.registrationOpen ? 'Registration open' : 'Deadline passed') : t.status === 'CLOSED' ? 'Registration closed' : t.status === 'COMPLETED' ? 'Finished' : 'Cancelled'}
            </span>
          </div>
          <h1>{t.name}</h1>
          <p className="muted">{fmtDate(t.date)} · {fmtTime(t.startTime)} · {t.courtName}{t.registrationOpen ? ` · registration closes ${fmtDateTime(t.registrationDeadline)}` : ''}</p>
        </div>
        <div className="row wrap">
          <Link to={`/tournaments/${t.id}`} className="btn btn-ghost btn-sm">Public page</Link>
          {live && <Link to={`/owner/tournaments/${t.id}/edit`} className="btn btn-ghost btn-sm">Edit</Link>}
          {t.status === 'OPEN' && <button className="btn btn-ghost btn-sm" onClick={() => act(() => api.post(`/owner/tournaments/${t.id}/close`), 'Close registration now? No new teams can sign up.')}>Close registration</button>}
          {t.status === 'CLOSED' && !t.divisions.some((x) => x.bracketGenerated) && <button className="btn btn-ghost btn-sm" onClick={() => act(() => api.post(`/owner/tournaments/${t.id}/reopen`))}>Reopen registration</button>}
          {live && <button className="btn btn-danger btn-sm" onClick={() => act(() => api.post(`/owner/tournaments/${t.id}/cancel`), 'Cancel the whole tournament? Paid teams will be marked "refund due" and you\'ll need to refund them from your PayMongo dashboard.')}>Cancel</button>}
        </div>
      </div>
      <ErrorBox error={error} />

      <div className="kpis kpis-4">
        <div className="kpi"><div className="kpi-value">{confirmedTotal}<span className="faint" style={{ fontSize: '1rem' }}>/{capacity}</span></div><div className="kpi-label">Paid teams</div>
          <div className="kpi-meter"><div style={{ width: `${capacity ? (confirmedTotal / capacity) * 100 : 0}%` }} /></div></div>
        <div className="kpi"><div className="kpi-value">{peso(d.collected)}</div><div className="kpi-label">Collected online</div></div>
        <div className="kpi"><div className="kpi-value">{d.pendingPayments}</div><div className="kpi-label">Paying right now</div></div>
        <div className="kpi"><div className={'kpi-value' + (d.refundDue ? ' warn' : '')}>{d.refundDue}</div><div className="kpi-label">Refunds due</div></div>
      </div>
      {d.refundDue > 0 && <div className="alert alert-error" style={{ marginTop: 12 }}>Refund these teams from your PayMongo dashboard (Payments → find the payment → Refund), then tap "Mark refunded".</div>}

      <div className="tabs" style={{ marginTop: 28 }}>
        {t.divisions.map((x) => <button key={x.id} className={'tab' + (tab === x.id ? ' active' : '')} onClick={() => setTab(x.id)}>{x.name} ({x.confirmedTeams})</button>)}
      </div>

      {division && (
        <div>
          <div>
            <div className="row-between section-row" style={{ marginTop: 0 }}>
              <h2>Bracket</h2>
              {division.bracketGenerated
                ? <button className="btn btn-ghost btn-sm" onClick={reset}>Reset bracket</button>
                : <button className="btn btn-sm" disabled={t.registrationOpen || division.confirmedTeams < 2 || t.status === 'CANCELLED'} onClick={generate}>Draw bracket</button>}
            </div>
            {division.bracketGenerated ? (bracket ? <Bracket bracket={bracket} onMatchClick={live ? setMatch : undefined} /> : <Loading rows={1} />) : (
              <div className="card muted small">
                {t.registrationOpen ? 'Close registration to draw the bracket.' : division.confirmedTeams < 2 ? 'At least 2 paid teams are needed.' : `Ready to draw: ${division.confirmedTeams} paid teams. Single elimination; top of the draw gets byes if the count isn't a power of 2.`}
              </div>
            )}
          </div>
          <aside>
            <div className="row-between section-row">
              <h2>Teams</h2><span className="muted small">{division.confirmedTeams}/{division.maxTeams} · {fmtFee(division.entryFee)} each</span>
            </div>
            <div className="card fav-list">
              {teams.length === 0 ? <p className="muted small" style={{ padding: '12px 0' }}>No teams yet.</p>
                : <div className="team-table">{teams.map((x) => <TeamRow key={x.id} t={x} now={now} onRefunded={(team) => act(() => api.post(`/owner/registrations/${team.id}/refunded`), `Mark ${team.name} as refunded? Do this only after refunding in PayMongo.`)} />)}</div>}
            </div>
          </aside>
        </div>
      )}

      {match && <ResultModal match={match} onClose={() => setMatch(null)} onSaved={(b) => { setBracket(b); setMatch(null); load() }} />}
    </div>
  )
}
