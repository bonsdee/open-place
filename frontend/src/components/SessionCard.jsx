import { Link } from 'react-router-dom'
import { dayNum, fmtFee, fmtTimeRange, monthShort } from '../utils/format.js'
import { StatusBadge } from './ui.jsx'

export function SpotsBadge({ s }) {
  if (s.status === 'CANCELLED') return <StatusBadge status="CANCELLED" />
  if (s.spotsLeft > 0) return <span className="badge badge-spots">{s.spotsLeft} {s.spotsLeft === 1 ? 'spot' : 'spots'} left</span>
  return <span className="badge">Full{s.waitlistCount ? ` · ${s.waitlistCount} waiting` : ''}</span>
}

export default function SessionCard({ s, to, showCourt = true, extra }) {
  return (
    <Link to={to || `/sessions/${s.id}`} className="card card-link session-card">
      <div className="datebox">
        <span className="m">{monthShort(s.date)}</span>
        <span className="d">{dayNum(s.date)}</span>
      </div>
      <div className="grow">
        <div className="title">{s.title}</div>
        <div className="meta">
          {fmtTimeRange(s.startTime, s.endTime)}
          {showCourt && <> · {s.courtName}, {s.courtCity}</>}
        </div>
        {(s.myStatus || extra) && (
          <div className="row" style={{ marginTop: 8, gap: 6 }}>
            {s.myStatus && (
              <StatusBadge status={s.myStatus}
                label={s.myStatus === 'WAITLISTED' ? `Waitlist #${s.myWaitlistPosition}` : undefined} />
            )}
            {extra}
          </div>
        )}
      </div>
      <div className="side">
        <span className="fee">{fmtFee(s.fee)}</span>
        <SpotsBadge s={s} />
      </div>
    </Link>
  )
}
