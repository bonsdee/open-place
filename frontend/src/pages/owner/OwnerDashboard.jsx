import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../api/client.js'
import { CourtForm, SessionForm } from '../../components/Forms.jsx'
import { PinIcon, PlusIcon } from '../../components/Icons.jsx'
import WeeklyChart from '../../components/WeeklyChart.jsx'
import { Empty, ErrorBox, Loading, Modal, StatusBadge } from '../../components/ui.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useNow } from '../../hooks.js'
import { countdown, dayNum, fmtDate, fmtTimeRange, greeting, monthShort, peso } from '../../utils/format.js'
import '../dashboard.css'

function Fill({ s }) {
  const pct = Math.min(100, Math.round((s.confirmedCount / s.maxPlayers) * 100))
  return (
    <div className="fill">
      <div className="fill-bar"><div style={{ width: pct + '%' }} className={pct >= 100 ? 'full' : ''} /></div>
      <span className="small">{s.confirmedCount}/{s.maxPlayers}</span>
    </div>
  )
}

export default function OwnerDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const now = useNow()
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [modal, setModal] = useState(null) // 'court' | 'session'
  const [courtId, setCourtId] = useState('')
  const [tours, setTours] = useState([])

  const load = useCallback(() => api.get('/owner/dashboard').then(setD).catch((e) => setError(e.message)), [])
  useEffect(() => { load() }, [load])
  useEffect(() => { api.get('/owner/tournaments').then(setTours).catch(() => {}) }, [])

  if (error && !d) return <ErrorBox error={error} />
  if (!d) return <Loading />

  const k = d.kpis
  const approved = d.courts.filter((c) => c.court.status === 'APPROVED')
  const first = user.name.split(' ')[0]

  const openSession = () => { setCourtId(String(approved[0]?.court.id || '')); setModal('session') }
  const createCourt = async (form) => { const c = await api.post('/owner/courts', form); navigate(`/owner/courts/${c.id}`) }
  const createSession = async (form) => {
    if (!courtId) throw new Error('Pick a court.')
    const s = await api.post(`/owner/courts/${courtId}/sessions`, form)
    navigate(`/owner/sessions/${s.id}`)
  }

  // Things worth acting on, most urgent first
  const alerts = []
  if (k.outstanding > 0) alerts.push({ tone: 'bad', text: <><strong>{peso(k.outstanding)}</strong> unpaid from {k.unpaidPlayers} {k.unpaidPlayers === 1 ? 'player' : 'players'} in past sessions.</>, href: '#unpaid', cta: 'Review' })
  for (const r of d.waitlisted) alerts.push({ tone: 'wait', text: <><strong>{r.session.title}</strong> ({fmtDate(r.session.date)}) is full with {r.session.waitlistCount} waiting. Add spots?</>, href: `/owner/sessions/${r.session.id}`, cta: 'Open' })
  if (k.pendingCourts > 0) alerts.push({ tone: '', text: <>{k.pendingCourts} {k.pendingCourts === 1 ? 'court is' : 'courts are'} waiting for admin approval.</> })

  return (
    <div className="dash">
      <div className="page-head">
        <div>
          <p className="muted small">{now.toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1>{greeting(now)}, {first}.</h1>
        </div>
        <div className="row wrap">
          <button className="btn btn-ghost" onClick={() => setModal('court')}><PlusIcon /> Add court</button>
          {approved.length > 0 && <Link to="/owner/tournaments/new" className="btn btn-ghost"><PlusIcon /> Tournament</Link>}
          <button className="btn" disabled={approved.length === 0} onClick={openSession}><PlusIcon /> New session</button>
        </div>
      </div>
      <ErrorBox error={error} />

      {d.courts.length === 0 ? (
        <Empty title="Welcome! Let's add your first court" action={<button className="btn" onClick={() => setModal('court')}>Add a court</button>}>
          Once an admin approves it, you can post open play sessions and track players and payments here.
        </Empty>
      ) : (
        <>
          {alerts.length > 0 && (
            <div className="alerts">
              {alerts.map((a, i) => (
                <div key={i} className={'alert-row ' + a.tone}>
                  <span className="alert-dot" />
                  <span className="grow">{a.text}</span>
                  {a.href && (a.href.startsWith('#')
                    ? <a href={a.href} className="see-all small">{a.cta} →</a>
                    : <Link to={a.href} className="see-all small">{a.cta} →</Link>)}
                </div>
              ))}
            </div>
          )}

          <div className="kpis kpis-4">
            <div className="kpi">
              <div className="kpi-value">{k.fillRate}%</div>
              <div className="kpi-label">Upcoming fill rate · {k.playersBooked}/{k.capacity} spots</div>
              <div className="kpi-meter"><div style={{ width: k.fillRate + '%' }} /></div>
            </div>
            <div className="kpi"><div className="kpi-value">{k.upcomingSessions}</div><div className="kpi-label">Upcoming sessions · {k.sessionsToday} today</div></div>
            <div className="kpi"><div className="kpi-value">{peso(k.collectedThisMonth)}</div><div className="kpi-label">Collected this month</div></div>
            <div className="kpi"><div className={'kpi-value' + (k.outstanding > 0 ? ' warn' : '')}>{peso(k.outstanding)}</div><div className="kpi-label">Unpaid · {k.unpaidPlayers} {k.unpaidPlayers === 1 ? 'player' : 'players'}</div></div>
          </div>

          <div className="dash-cols">
            <div>
              <div className="row-between section-row"><h2>Next sessions</h2></div>
              {d.agenda.length === 0 ? (
                <Empty title="No upcoming sessions" action={approved.length > 0 && <button className="btn" onClick={openSession}>Post a session</button>}>
                  {approved.length ? 'Post one and players can start joining right away.' : 'You can post sessions once a court is approved.'}
                </Empty>
              ) : (
                <div className="card agenda">
                  {d.agenda.map(({ session: s }) => (
                    <Link key={s.id} to={`/owner/sessions/${s.id}`} className="agenda-row">
                      <div className="datebox"><span className="m">{monthShort(s.date)}</span><span className="d">{dayNum(s.date)}</span></div>
                      <div className="grow">
                        <div className="fav-name">{s.title}</div>
                        <div className="muted small">{fmtTimeRange(s.startTime, s.endTime)} · {s.courtName}</div>
                        <div className="agenda-when small">{countdown(s, now)}</div>
                      </div>
                      <div className="agenda-side">
                        <Fill s={s} />
                        {s.waitlistCount > 0 && <span className="badge badge-wait">{s.waitlistCount} waiting</span>}
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              {d.unpaid.length > 0 && (
                <>
                  <div className="row-between section-row" id="unpaid"><h2>Payments to follow up</h2></div>
                  <div className="card agenda">
                    {d.unpaid.map(({ session: s, unpaidCount, outstanding }) => (
                      <Link key={s.id} to={`/owner/sessions/${s.id}`} className="agenda-row">
                        <div className="grow">
                          <div className="fav-name">{s.title}</div>
                          <div className="muted small">{fmtDate(s.date)} · {s.courtName}</div>
                        </div>
                        <div className="agenda-side">
                          <span className="fav-name">{peso(outstanding)}</span>
                          <span className="faint small">{unpaidCount} unpaid</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </>
              )}
            </div>

            <aside>
              <div className="row-between section-row"><h2>Collected per week</h2></div>
              <div className="card">
                <WeeklyChart weeks={d.weeks} />
                <p className="faint small" style={{ marginTop: 14 }}>All time: {peso(k.collectedAllTime)}. Counts players you've marked as paid.</p>
              </div>

              {tours.length > 0 && (
                <>
                  <div className="row-between section-row"><h2>Tournaments</h2><Link to="/owner/tournaments/new" className="see-all small">New →</Link></div>
                  <div className="card fav-list">
                    {tours.map(({ tournament: t, collected, refundDue }) => (
                      <Link key={t.id} to={`/owner/tournaments/${t.id}`} className="fav">
                        <div className="datebox" style={{ width: 40, height: 44 }}><span className="m">{monthShort(t.date)}</span><span className="d" style={{ fontSize: 18 }}>{dayNum(t.date)}</span></div>
                        <div className="grow">
                          <div className="fav-name">{t.name}</div>
                          <div className="faint small">{t.teamsConfirmed} paid teams · {peso(collected)}{refundDue ? ` · ${refundDue} refund due` : ''}</div>
                        </div>
                        <span className={'badge ' + (t.status === 'OPEN' && t.registrationOpen ? 'badge-ok' : t.status === 'CANCELLED' ? 'badge-bad' : '')}>
                          {t.status === 'OPEN' ? (t.registrationOpen ? 'Open' : 'Deadline passed') : t.status === 'CLOSED' ? 'In play' : t.status === 'COMPLETED' ? 'Finished' : 'Cancelled'}
                        </span>
                      </Link>
                    ))}
                  </div>
                </>
              )}

              <div className="row-between section-row"><h2>Your courts</h2></div>
              <div className="card fav-list">
                {d.courts.map(({ court: c, upcomingSessions, fillRate, waitlisted, collected }) => (
                  <Link key={c.id} to={`/owner/courts/${c.id}`} className="fav court-row">
                    <div className="court-lines" aria-hidden="true"><span /><span /></div>
                    <div className="grow">
                      <div className="fav-name">{c.name}</div>
                      <div className="muted small row" style={{ gap: 4 }}><PinIcon width={12} height={12} />{c.city}</div>
                      {c.status === 'APPROVED' ? (
                        <div className="faint small" style={{ marginTop: 2 }}>
                          {upcomingSessions} upcoming · {fillRate}% full{waitlisted ? ` · ${waitlisted} waiting` : ''} · {peso(collected)} collected
                        </div>
                      ) : c.status === 'REJECTED' && c.reviewNote ? (
                        <div className="small" style={{ color: 'var(--bad)', marginTop: 2 }}>{c.reviewNote}</div>
                      ) : null}
                    </div>
                    {c.status !== 'APPROVED' && <StatusBadge status={c.status} />}
                  </Link>
                ))}
              </div>
            </aside>
          </div>
        </>
      )}

      {modal === 'court' && (
        <Modal title="Add a court" onClose={() => setModal(null)}>
          <p className="muted small" style={{ marginBottom: 16 }}>Players will see your court once an admin approves it.</p>
          <CourtForm onSubmit={createCourt} submitLabel="Submit for review" />
        </Modal>
      )}
      {modal === 'session' && (
        <Modal title="New open play session" onClose={() => setModal(null)}>
          <div className="field" style={{ marginBottom: 14 }}>
            <label htmlFor="court">Court</label>
            <select id="court" className="select" value={courtId} onChange={(e) => setCourtId(e.target.value)}>
              {approved.map(({ court: c }) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <SessionForm onSubmit={createSession} submitLabel="Post session" />
        </Modal>
      )}
    </div>
  )
}
