import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import { PinIcon } from '../components/Icons.jsx'
import { SpotsBadge } from '../components/SessionCard.jsx'
import { isOwner, useAuth } from '../context/AuthContext.jsx'
import { dayNum, fmtDate, fmtFee, fmtTimeRange, monthShort, toISODate } from '../utils/format.js'
import './landing.css'
import ballImg from '../assets/pickleball.webp'

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/* ---------- small animation helpers ---------- */

/** Fades children in when they scroll into view. */
function Reveal({ children, delay = 0, className = '', as: Tag = 'div' }) {
  const ref = useRef(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || !('IntersectionObserver' in window) || reducedMotion()) { setShown(true); return }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect() } }, { threshold: 0.15 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <Tag ref={ref} className={`reveal ${shown ? 'in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </Tag>
  )
}

/** Counts up from 0 to `value` once visible. */
function CountUp({ value }) {
  const ref = useRef(null)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (value == null) return
    if (reducedMotion()) { setN(value); return }
    let raf
    const start = () => {
      const t0 = performance.now()
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / 1100)
        setN(Math.round(value * (1 - Math.pow(1 - p, 3))))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { start(); io.disconnect() } }, { threshold: 0.4 })
    if (ref.current) io.observe(ref.current)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [value])
  return <span ref={ref}>{value == null ? '–' : n.toLocaleString('en-PH')}</span>
}

/** Cycles through words with a slide-up animation. */
function RotatingWord({ words }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    setI(0)
    if (words.length < 2 || reducedMotion()) return
    const t = setInterval(() => setI((x) => (x + 1) % words.length), 2200)
    return () => clearInterval(t)
  }, [words])
  return (
    <span className="rotator" aria-live="polite">
      <span key={i} className="rotator-word">{words[i]}</span>
    </span>
  )
}

/** Runs `fn(scrollY)` on every animation frame while mounted (skipped for reduced motion). */
function useFrame(fn) {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    if (reducedMotion()) return
    let raf
    const loop = () => { ref.current(window.scrollY); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
}

/** Hero ball: drops in and bounces onto the first card, floats, spins with scroll, leans toward the cursor. Tap to bounce. */
function HeroBall() {
  const imgRef = useRef(null)
  const pointer = useRef({ x: 0, sx: 0 })
  const [bounce, setBounce] = useState(0)

  useEffect(() => {
    const onMove = (e) => { pointer.current.x = e.clientX / window.innerWidth - 0.5 }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  useFrame((y) => {
    const p = pointer.current
    p.sx += (p.x - p.sx) * 0.06 // smooth follow
    imgRef.current?.style.setProperty('transform', `translateX(${p.sx * 18}px) rotate(${y * 0.4 + p.sx * 30}deg)`)
  })

  return (
    <button type="button" className="hero-ball" onClick={() => setBounce((b) => b + 1)} aria-label="Bounce the ball">
      <span key={'s' + bounce} className="hb-shadow" />
      <span key={'b' + bounce} className="hb-drop">
        <span className="hb-float">
          <img ref={imgRef} src={ballImg} alt="" draggable="false" className="hb-img" />
        </span>
      </span>
    </button>
  )
}

/** A ball that rolls along a line as you scroll past, turning the exact amount for the distance it travels. */
function RollingBall() {
  const trackRef = useRef(null)
  const ballRef = useRef(null)
  useFrame(() => {
    const track = trackRef.current, ball = ballRef.current
    if (!track || !ball) return
    const r = track.getBoundingClientRect()
    const vh = window.innerHeight
    if (r.bottom < -200 || r.top > vh + 200) return
    const progress = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.75)))
    const size = ball.offsetWidth
    const x = progress * (r.width - size)
    const deg = (x / (Math.PI * size)) * 360
    ball.style.transform = `translateX(${x}px) rotate(${deg}deg)`
  })
  return (
    <div ref={trackRef} className="roll-track" aria-hidden="true">
      <img ref={ballRef} src={ballImg} alt="" draggable="false" className="roll-ball" />
    </div>
  )
}

/** Big ball in the owner band, spinning with scroll. */
function BandBall() {
  const ref = useRef(null)
  useFrame((y) => { ref.current?.style.setProperty('--spin', `${y * 0.25}deg`) })
  return <img ref={ref} src={ballImg} alt="" draggable="false" className="band-ball" aria-hidden="true" />
}

/* ---------- page ---------- */

export default function Landing() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [sessions, setSessions] = useState(null)
  const [courts, setCourts] = useState(null)
  const [audience, setAudience] = useState('players')

  useEffect(() => {
    api.get('/stats').then(setStats).catch(() => setStats({ courts: 0, players: 0, upcomingSessions: 0, sessionsToday: 0, openSpots: 0, cities: [] }))
    api.get('/sessions').then(setSessions).catch(() => setSessions([]))
    api.get('/courts').then(setCourts).catch(() => setCourts([]))
  }, [user])

  const words = useMemo(() => {
    const cities = (stats?.cities || []).slice(0, 6).map((c) => `in ${c}.`)
    return ['tonight.', ...cities, 'this weekend.', 'near you.']
  }, [stats])

  // Next sessions that still take players: open spots first, then waitlists
  const nextUp = useMemo(() => (sessions || []).filter((s) => !s.started).slice(0, 3), [sessions])
  const thisWeek = useMemo(() => {
    const end = new Date(); end.setDate(end.getDate() + 7)
    return (sessions || []).filter((s) => s.date <= toISODate(end)).slice(0, 10)
  }, [sessions])
  const sessionsPerCourt = useMemo(() => {
    const m = {}
    for (const s of sessions || []) m[s.courtId] = (m[s.courtId] || 0) + 1
    return m
  }, [sessions])
  const featuredCourts = useMemo(
    () => [...(courts || [])].sort((a, b) => (sessionsPerCourt[b.id] || 0) - (sessionsPerCourt[a.id] || 0)).slice(0, 4),
    [courts, sessionsPerCourt],
  )

  const liveLabel = !stats ? 'Loading live games…'
    : stats.sessionsToday > 0 ? `${stats.sessionsToday} ${stats.sessionsToday === 1 ? 'game' : 'games'} today`
    : stats.upcomingSessions > 0 ? `${stats.upcomingSessions} upcoming ${stats.upcomingSessions === 1 ? 'game' : 'games'}`
    : 'New courts joining soon'

  const ownerHref = isOwner(user) ? '/owner' : '/register?role=OWNER'
  const firstName = user?.name?.split(' ')[0]

  return (
    <div className="landing">
      {/* ---------- Hero ---------- */}
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <Reveal>
              <span className="live-pill"><span className="live-dot" />{liveLabel}</span>
            </Reveal>
            <Reveal delay={80}>
              <h1 className="hero-title">
                {firstName ? <>Ready to play, {firstName}?<br /></> : <>Open play pickleball,<br /></>}
                <RotatingWord words={words} />
              </h1>
            </Reveal>
            <Reveal delay={160}>
              <p className="hero-sub">
                Find open play sessions, grab a spot in seconds, and just show up. If it's full, join the
                waitlist. You'll get in when someone drops.
              </p>
            </Reveal>
            <Reveal delay={240} className="hero-ctas">
              <Link to="/play" className="btn btn-lg">Find a game</Link>
              {!user && <Link to="/register" className="btn btn-ghost btn-lg">Create free account</Link>}
              {isOwner(user) && <Link to="/owner" className="btn btn-ghost btn-lg">Owner dashboard</Link>}
              {user && !isOwner(user) && <Link to="/dashboard" className="btn btn-ghost btn-lg">My dashboard</Link>}
            </Reveal>
          </div>

          <div className="hero-visual">
            <HeroBall />
            <div className="ticket-stack">
              {sessions === null ? (
                [0, 1, 2].map((i) => <div key={i} className="ticket skeleton" style={{ height: 88 }} />)
              ) : nextUp.length === 0 ? (
                <div className="ticket ticket-empty">
                  <strong>No sessions posted yet</strong>
                  <span className="muted small">Court owners post new open play every week.</span>
                </div>
              ) : nextUp.map((s, i) => (
                <Link key={s.id} to={`/sessions/${s.id}`} className="ticket" style={{ '--i': i }}>
                  <div className="datebox"><span className="m">{monthShort(s.date)}</span><span className="d">{dayNum(s.date)}</span></div>
                  <div className="grow">
                    <div className="ticket-title">{s.title}</div>
                    <div className="muted small">{fmtTimeRange(s.startTime, s.endTime)} · {s.courtName}</div>
                    <div className="ticket-bar"><div style={{ width: `${Math.min(100, (s.confirmedCount / s.maxPlayers) * 100)}%` }} /></div>
                  </div>
                  <div className="ticket-side"><span className="fee">{fmtFee(s.fee)}</span><SpotsBadge s={s} /></div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Live numbers ---------- */}
      <section className="container">
        <div className="numbers">
          {[
            ['courts', 'Courts on Open Place'],
            ['upcomingSessions', 'Upcoming sessions'],
            ['openSpots', 'Open spots right now'],
            ['players', 'Players signed up'],
          ].map(([k, label], i) => (
            <Reveal key={k} delay={i * 70} className="number">
              <div className="number-value"><CountUp value={stats?.[k]} /></div>
              <div className="number-label">{label}</div>
            </Reveal>
          ))}
        </div>
        <RollingBall />
      </section>

      {/* ---------- This week ---------- */}
      {thisWeek.length > 0 && (
        <section className="block">
          <div className="container">
            <Reveal className="block-head">
              <div>
                <span className="eyebrow">This week</span>
                <h2 className="block-title">Games you can still join</h2>
              </div>
              <Link to="/play" className="see-all">See all →</Link>
            </Reveal>
          </div>
          {/* Reveal the rail as one block: cards that start off-screen sideways never
              cross the viewport vertically, so per-card reveals would stay hidden. */}
          <Reveal className="rail">
            {thisWeek.map((s) => (
              <div key={s.id} className="rail-item">
                <Link to={`/sessions/${s.id}`} className="card card-link rail-card">
                  <div className="row-between">
                    <span className="small muted">{fmtDate(s.date)}</span>
                    <SpotsBadge s={s} />
                  </div>
                  <h3 className="rail-title">{s.title}</h3>
                  <p className="small muted">{fmtTimeRange(s.startTime, s.endTime)}</p>
                  <p className="small muted row" style={{ gap: 5, marginTop: 'auto' }}><PinIcon width={13} height={13} />{s.courtName}, {s.courtCity}</p>
                  <div className="row-between rail-foot">
                    <span className="fee">{fmtFee(s.fee)}</span>
                    <span className="small">{s.confirmedCount}/{s.maxPlayers} in</span>
                  </div>
                </Link>
              </div>
            ))}
          </Reveal>
        </section>
      )}

      {/* ---------- How it works ---------- */}
      <section className="block container">
        <Reveal className="block-head">
          <div>
            <span className="eyebrow">How it works</span>
            <h2 className="block-title">{audience === 'players' ? 'From couch to court in three taps' : 'Fill your courts without the group-chat chaos'}</h2>
          </div>
          <div className="switch" role="tablist">
            <button role="tab" aria-selected={audience === 'players'} className={audience === 'players' ? 'on' : ''} onClick={() => setAudience('players')}>Players</button>
            <button role="tab" aria-selected={audience === 'owners'} className={audience === 'owners' ? 'on' : ''} onClick={() => setAudience('owners')}>Court owners</button>
          </div>
        </Reveal>
        <div className="steps" key={audience}>
          {(audience === 'players' ? [
            ['Find', 'Browse open play by date or city. See the fee and how many spots are left.'],
            ['Join', 'Tap once to claim a spot. If it\'s full, take a waitlist number. You\'ll be moved in automatically.'],
            ['Play', 'Show up, pay at the venue, and play. Plans changed? Leave so the next player gets your spot.'],
          ] : [
            ['List', 'Add your court. Once it\'s approved, players can find it.'],
            ['Post', 'Create open play sessions with a time, player cap and fee. The waitlist runs itself.'],
            ['Track', 'See who\'s coming, with their contact details, and tick off payments as players pay at the venue.'],
          ]).map(([t, d], i) => (
            <div key={t} className="step" style={{ animationDelay: `${i * 90}ms` }}>
              <span className="step-num">0{i + 1}</span>
              <h3>{t}</h3>
              <p className="muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Courts ---------- */}
      {featuredCourts.length > 0 && (
        <section className="block container">
          <Reveal className="block-head">
            <div>
              <span className="eyebrow">Courts</span>
              <h2 className="block-title">Where the games are</h2>
            </div>
            <Link to="/courts" className="see-all">All courts →</Link>
          </Reveal>
          <div className="grid-2">
            {featuredCourts.map((c, i) => (
              <Reveal key={c.id} delay={i * 70}>
                <Link to={`/courts/${c.id}`} className="card card-link court-tile">
                  <div className="court-lines" aria-hidden="true"><span /><span /></div>
                  <div className="grow">
                    <h3>{c.name}</h3>
                    <p className="muted small row" style={{ gap: 5, marginTop: 4 }}><PinIcon width={13} height={13} />{c.city}</p>
                  </div>
                  <span className={'badge ' + (sessionsPerCourt[c.id] ? 'badge-spots' : '')}>
                    {sessionsPerCourt[c.id] ? `${sessionsPerCourt[c.id]} upcoming` : 'No sessions yet'}
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ---------- Owner CTA ---------- */}
      <section className="container block">
        <Reveal className="owner-band">
          <BandBall />
          <div className="owner-copy">
            <span className="eyebrow eyebrow-light">For court owners</span>
            <h2>Post a session tonight. Have a full court by the weekend.</h2>
            <ul className="perks">
              <li>Free to list your court</li>
              <li>Automatic waitlist when a session fills up</li>
              <li>Track who has paid, all in one list</li>
            </ul>
            <Link to={ownerHref} className="btn btn-ball btn-lg">{isOwner(user) ? 'Go to my courts' : 'List your court'}</Link>
          </div>
        </Reveal>
      </section>
    </div>
  )
}
