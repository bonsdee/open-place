import { useState } from 'react'
import { peso, parseDate } from '../utils/format.js'

const BAR = '#4d7c0f' // validated: lightness, chroma and 3:1 contrast on white

const weekLabel = (iso) => parseDate(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })

/** Single-series bar chart of money collected per week, with hover/tap tooltips and a screen-reader table. */
export default function WeeklyChart({ weeks }) {
  const [active, setActive] = useState(weeks.length - 1)
  const max = Math.max(1000, ...weeks.map((w) => Number(w.collected)))
  const nice = niceCeil(max)
  const cur = weeks[active]

  return (
    <div className="wchart">
      <div className="wchart-readout" aria-hidden="true">
        <span className="wchart-value">{peso(cur.collected)}</span>
        <span className="muted small">
          {active === weeks.length - 1 ? 'This week' : `Week of ${weekLabel(cur.weekStart)}`} · {cur.players} players · {cur.sessions} {cur.sessions === 1 ? 'session' : 'sessions'}
        </span>
      </div>
      <div className="wchart-plot" onMouseLeave={() => setActive(weeks.length - 1)} aria-hidden="true">
        <div className="wchart-grid"><span>{peso(nice)}</span><span>{peso(nice / 2)}</span><span /></div>
        <div className="wchart-bars">
          {weeks.map((w, i) => {
            const h = (Number(w.collected) / nice) * 100
            return (
              <button key={w.weekStart} type="button" className={'wchart-col' + (i === active ? ' on' : '')}
                onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={() => setActive(i)} tabIndex={-1}>
                <span className="wchart-bar" style={{ height: `${h}%`, background: BAR, minHeight: Number(w.collected) > 0 ? 3 : 0 }} />
              </button>
            )
          })}
        </div>
      </div>
      <div className="wchart-x" aria-hidden="true">
        {weeks.map((w, i) => <span key={w.weekStart}>{i === weeks.length - 1 ? 'Now' : i % 2 === 1 ? weekLabel(w.weekStart) : ''}</span>)}
      </div>
      <table className="sr-only">
        <caption>Money collected per week</caption>
        <thead><tr><th>Week of</th><th>Collected</th><th>Players</th></tr></thead>
        <tbody>{weeks.map((w) => <tr key={w.weekStart}><td>{weekLabel(w.weekStart)}</td><td>{peso(w.collected)}</td><td>{w.players}</td></tr>)}</tbody>
      </table>
    </div>
  )
}

function niceCeil(v) {
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p
  return 10 * p
}
