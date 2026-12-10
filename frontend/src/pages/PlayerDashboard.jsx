import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import { CalendarIcon, ClockIcon, PinIcon } from '../components/Icons.jsx'
import SessionCard, { SpotsBadge } from '../components/SessionCard.jsx'
import { Empty, ErrorBox, Loading, StatusBadge } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useNow } from '../hooks.js'
import {
  countdown, downloadIcs, fmtDate, fmtFee, REG_STATUS, fmtTimeRange, greeting, hasEnded, mapsUrl, peso, sessionDate,
} from '../utils/format.js'
import './dashboard.css'

export default function PlayerDashboard() {
  const { user } = useAuth()
  const now = useNow()
  const [bookings, setBookings] = useState(null)
  const [open, setOpen] = useState(null)
  const [error, setError] = useState('')
  const [regs, setRegs] = useState([])

  useEffect(() => {
    api.get('/me/bookings').then(setBookings).catch((e) => { setError(e.message); setBookings([]) })
    api.get('/sessions').then(setOpen).catch(() => setOpen([]))
    api.get('/me/registrations').then(setRegs).catch(() => {})
  }, [])

  const d = useMemo(() => {
    if (!bookings) return null
    const live = bookings.filter((b) => b.session.status === 'OPEN')
    const upcoming = live.filter((b) => !hasEnded(b.session, now))
      .sort((a, b) => sessionDate(a.session.date, a.session.startTime) - sessionDate(b.session.date, b.session.startTime))
    const cancelled = bookings.filter((b) => b.session.status === 'CANCELLED' && !hasEnded(b.session, now))
    const played = live.filter((b) => b.status === 'CONFIRMED' && hasEnded(b.session, now))
    const next = upcoming.find((b) => b.status === 'CONFIRMED') || upcoming[0]
    const hours = played.reduce((t, b) => t + (sessionDate(b.session.date, b.session.endTime) - sessionDate(b.session.date, b.session.startTime)) / 3600000, 0)
    const paidTotal = played.filter((b) => b.paid).reduce((t, b) => t + Number(b.session.fee), 0)

    const byCourt = {}
    for (const b of played) {
      const k = b.session.courtId
      byCourt[k] = byCourt[k] || { id: k, name: b.session.courtName, city: b.session.courtCity, count: 0 }
      byCourt[k].count++
    }
    const favorites = Object.values(byCourt).sort((a, b) => b.count - a.count).slice(0, 3)
    return { upcoming, cancelled, played, next, hours, paidTotal, favorites, waitlisted: upcoming.filter((b) => b.status === 'WAITLISTED') }
  }, [bookings, now])

  // Suggestions: open spots, not joined yet; courts & cities you've played at come first
  const picks = useMemo(() => {
    if (!open || !d) return []
    const courtsPlayed = new Set(d.played.map((b) => b.session.courtId))
    const cities = new Set(d.played.map((b) => b.session.courtCity))
    return open
      .filter((s) => !s.myStatus && !s.started && s.spotsLeft > 0)
      .map((s) => ({ s, score: (courtsPlayed.has(s.courtId) ? 2 : 0) + (cities.has(s.courtCity) ? 1 : 0) }))
      .sort((a, b) => b.score - a.score || (a.s.date + a.s.startTime).localeCompare(b.s.date + b.s.startTime))
      .slice(0, 4)
      .map(({ s, score }) => ({ s, reason: score >= 2 ? 'At a court you play at' : score === 1 ? `In ${s.courtCity}` : 'Spots open' }))
  }, [open, d])

  if (!d) return <Loading />
  const first = user.name.split(' ')[0]
  const next = d.next

  return (
    <div className="dash">
      <div className="page-head">
        <div>
          <p className="muted small">{now.toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1>{greeting(now)}, {first}.</h1>
        </div>
        <Link to="/play" className="btn">Find a game</Link>
      </div>
      <ErrorBox error={error} />

      {d.cancelled.map((b) => (
        <div key={b.id} className="alert alert-error" style={{ marginBottom: 12 }}>
          <strong>{b.session.title}</strong> on {fmtDate(b.session.date)} was cancelled by the organizer.
        </div>
      ))}

      {/* Next game */}
      {next ? (
        <section className={'next-game' + (next.status === 'WAITLISTED' ? ' is-wait' : '')}>
          <div className="next-top">
            <span className="eyebrow">{next.status === 'WAITLISTED' ? 'You\'re on the waitlist' : 'Your next game'}</span>
            <span className="next-countdown"><span className="live-dot" />{countdown(next.session, now)}</span>
          </div>
          <h2 className="next-title">{next.session.title}</h2>
          <p className="next-court">{next.session.courtName}</p>
          <div className="next-meta">
            <span><CalendarIcon width={16} height={16} />{fmtDate(next.session.date)}</span>
            <span><ClockIcon width={16} height={16} />{fmtTimeRange(next.session.startTime, next.session.endTime)}</span>
            <span><PinIcon width={16} height={16} />{next.session.courtCity}</span>
          </div>
          <div className="next-status">
            {next.status === 'WAITLISTED' ? (
              <span className="badge badge-wait">#{next.waitlistPosition} in line. You'll be moved in automatically if a spot opens</span>
            ) : (
              <span className={'badge ' + (next.paid ? 'badge-ok' : '')}>
                {Number(next.session.fee) === 0 ? 'Free session' : next.paid ? `Paid ${fmtFee(next.session.fee)}` : `${fmtFee(next.session.fee)} · pay at the venue`}
              </span>
            )}
            <span className="muted small">{next.session.confirmedCount}/{next.session.maxPlayers} players</span>
          </div>
          <div className="next-actions">
            <Link to={`/sessions/${next.session.id}`} className="btn btn-sm">View session</Link>
            <a href={mapsUrl(`${next.session.courtName}, ${next.session.courtAddress}, ${next.session.courtCity}`)} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">Directions</a>
            <button className="btn btn-ghost btn-sm" onClick={() => downloadIcs(next.session)}>Add to calendar</button>
          </div>
        </section>
      ) : (
        <section className="next-game empty-next">
          <span className="eyebrow">Your next game</span>
          <h2 className="next-title">Nothing booked yet</h2>
          <p className="muted">Pick a session below or browse everything that's open.</p>
          <div className="next-actions"><Link to="/play" className="btn btn-sm">Browse sessions</Link></div>
        </section>
      )}

      {/* Stats */}
      <div className="kpis kpis-4">
        <div className="kpi"><div className="kpi-value">{d.played.length}</div><div className="kpi-label">Games played</div></div>
        <div className="kpi"><div className="kpi-value">{d.hours % 1 ? d.hours.toFixed(1) : d.hours}</div><div className="kpi-label">Hours on court</div></div>
        <div className="kpi"><div className="kpi-value">{d.upcoming.length}</div><div className="kpi-label">Upcoming{d.waitlisted.length ? ` · ${d.waitlisted.length} waitlisted` : ''}</div></div>
        <div className="kpi"><div className="kpi-value">{peso(d.paidTotal)}</div><div className="kpi-label">Paid for games</div></div>
      </div>

      <div className="dash-cols">
        <div>
          <div className="row-between section-row">
            <h2>Coming up</h2>
            <Link to="/my-games" className="see-all small">All my games →</Link>
          </div>
          {d.upcoming.length <= 1 ? (
            <p className="muted small card">{d.upcoming.length === 1 ? 'That\'s your only booking right now.' : 'No upcoming games.'}</p>
          ) : (
            <div className="list">{d.upcoming.filter((b) => b !== next).slice(0, 4).map((b) => <SessionCard key={b.id} s={b.session} />)}</div>
          )}

          <div className="row-between section-row">
            <h2>Suggested for you</h2>
            <Link to="/play" className="see-all small">See all →</Link>
          </div>
          {open === null ? <Loading rows={2} /> : picks.length === 0 ? (
            <Empty title="No open spots right now">Check back soon.</Empty>
          ) : (
            <div className="list">
              {picks.map(({ s, reason }) => (
                <Link key={s.id} to={`/sessions/${s.id}`} className="card card-link pick">
                  <div className="grow">
                    <span className="pick-reason">{reason}</span>
                    <div className="pick-title">{s.title}</div>
                    <div className="muted small">{fmtDate(s.date)} · {fmtTimeRange(s.startTime, s.endTime)} · {s.courtName}</div>
                  </div>
                  <div className="ticket-side"><span className="fee">{fmtFee(s.fee)}</span><SpotsBadge s={s} /></div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <aside>
          {regs.some((r) => r.date >= new Date().toISOString().slice(0, 10)) && (
            <>
              <div className="row-between section-row"><h2>Tournaments</h2><Link to="/tournaments" className="see-all small">Browse →</Link></div>
              <div className="card history">
                {regs.filter((r) => r.date >= new Date().toISOString().slice(0, 10)).map((r) => {
                  const [cls, label] = REG_STATUS[r.status] || ['', r.status]
                  return (
                    <div key={r.id} className="history-row">
                      <div className="grow">
                        <Link to={`/tournaments/${r.tournamentId}`} className="fav-name">{r.tournamentName}</Link>
                        <div className="muted small">{fmtDate(r.date)} · {r.divisionName} · with {r.partnerName}</div>
                      </div>
                      {r.canPay ? <a href={r.checkoutUrl} className="btn btn-sm btn-ball">Pay now</a> : <span className={'badge ' + cls}>{label}</span>}
                    </div>
                  )
                })}
              </div>
            </>
          )}

          <h2 className="section-row">Your courts</h2>
          {d.favorites.length === 0 ? <p className="muted small card">Courts you play at will show up here.</p> : (
            <div className="card fav-list">
              {d.favorites.map((c) => (
                <Link key={c.id} to={`/courts/${c.id}`} className="fav">
                  <div className="court-lines" aria-hidden="true"><span /><span /></div>
                  <div className="grow"><div className="fav-name">{c.name}</div><div className="muted small">{c.city}</div></div>
                  <span className="badge">{c.count} {c.count === 1 ? 'game' : 'games'}</span>
                </Link>
              ))}
            </div>
          )}

          <h2 className="section-row">Recent games</h2>
          {d.played.length === 0 ? <p className="muted small card">Your game history will show up here.</p> : (
            <div className="card history">
              {d.played.slice(0, 5).map((b) => (
                <Link key={b.id} to={`/sessions/${b.session.id}`} className="history-row">
                  <div className="grow">
                    <div className="fav-name">{b.session.title}</div>
                    <div className="muted small">{fmtDate(b.session.date)} · {b.session.courtName}</div>
                  </div>
                  {Number(b.session.fee) > 0 && <StatusBadge status={b.paid ? 'APPROVED' : 'PENDING'} label={b.paid ? 'Paid' : 'Unpaid'} />}
                </Link>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
