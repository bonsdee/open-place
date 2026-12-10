import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api/client.js'
import { ArrowLeft, PlusIcon, XIcon } from '../../components/Icons.jsx'
import { ErrorBox, Loading } from '../../components/ui.jsx'
import { toISODate } from '../../utils/format.js'
import '../tournaments.css'

const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return toISODate(d) }
const blankDivision = () => ({ key: Math.random(), name: '', entryFee: 500, maxTeams: 16 })

/** Create (/owner/tournaments/new) or edit (/owner/tournaments/:id/edit) a tournament and its divisions. */
export default function TournamentForm() {
  const { id } = useParams()
  const editing = Boolean(id)
  const navigate = useNavigate()
  const [courts, setCourts] = useState(null)
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.get('/owner/courts').then((cs) => {
      const approved = cs.filter((c) => c.status === 'APPROVED')
      setCourts(approved)
      if (!editing) {
        setForm({
          courtId: approved[0]?.id || '', name: '', description: '', date: inDays(21), startTime: '08:00',
          deadlineDate: inDays(18), deadlineTime: '23:59',
          divisions: [{ ...blankDivision(), name: "Men's Doubles" }, { ...blankDivision(), name: "Women's Doubles" }, { ...blankDivision(), name: 'Mixed Doubles' }],
        })
      }
    }).catch((e) => setError(e.message))
    if (editing) {
      api.get(`/owner/tournaments/${id}`).then(({ tournament: t }) => setForm({
        courtId: t.courtId, name: t.name, description: t.description || '', date: t.date, startTime: t.startTime.slice(0, 5),
        deadlineDate: t.registrationDeadline.slice(0, 10), deadlineTime: t.registrationDeadline.slice(11, 16),
        divisions: t.divisions.map((d) => ({ key: d.id, id: d.id, name: d.name, entryFee: d.entryFee, maxTeams: d.maxTeams, taken: d.confirmedTeams + d.heldSpots })),
      })).catch((e) => setError(e.message))
    }
  }, [id, editing])

  if (error && !form) return <ErrorBox error={error} />
  if (!form || !courts) return <Loading />
  if (!editing && courts.length === 0) {
    return <div className="empty"><h3>You need an approved court first</h3><p>Tournaments are hosted at one of your courts.</p><Link to="/owner" className="btn">Go to dashboard</Link></div>
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const setDiv = (i, k) => (e) => setForm({ ...form, divisions: form.divisions.map((d, j) => j === i ? { ...d, [k]: e.target.value } : d) })
  const removeDiv = (i) => setForm({ ...form, divisions: form.divisions.filter((_, j) => j !== i) })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    const body = {
      courtId: Number(form.courtId), name: form.name, description: form.description, date: form.date, startTime: form.startTime,
      registrationDeadline: `${form.deadlineDate}T${form.deadlineTime}:00`,
      divisions: form.divisions.map((d) => ({ id: d.id, name: d.name, entryFee: Number(d.entryFee || 0), maxTeams: Number(d.maxTeams) })),
    }
    try {
      const t = editing ? await api.put(`/owner/tournaments/${id}`, body) : await api.post('/owner/tournaments', body)
      navigate(`/owner/tournaments/${t.id}`)
    } catch (err) { setError(err.message); setBusy(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  }

  return (
    <div style={{ maxWidth: 680 }}>
      <Link to={editing ? `/owner/tournaments/${id}` : '/owner'} className="back"><ArrowLeft /> {editing ? 'Back to tournament' : 'Dashboard'}</Link>
      <div className="page-head"><div><h1>{editing ? 'Edit tournament' : 'Host a tournament'}</h1>
        <p className="muted">Doubles only. Each team's captain pays the entry fee online to register.</p></div></div>
      <form className="form" onSubmit={submit}>
        <ErrorBox error={error} />
        <div className="card form">
          <div className="field">
            <label htmlFor="court">Court</label>
            <select id="court" className="select" value={form.courtId} onChange={set('courtId')} disabled={editing}>
              {editing && !courts.some((c) => c.id === form.courtId) && <option value={form.courtId}>Current court</option>}
              {courts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="name">Tournament name</label><input id="name" className="input" required maxLength={120} value={form.name} onChange={set('name')} placeholder="e.g. Makati Holiday Open" /></div>
          <div className="field"><label htmlFor="desc">Details</label><textarea id="desc" className="textarea" maxLength={2000} value={form.description} onChange={set('description')} placeholder="Format, scoring, prizes, what to bring…" /></div>
          <div className="form-row">
            <div className="field"><label htmlFor="date">Tournament date</label><input id="date" className="input" type="date" required min={toISODate(new Date())} value={form.date} onChange={set('date')} /></div>
            <div className="field"><label htmlFor="st">Start time</label><input id="st" className="input" type="time" required value={form.startTime} onChange={set('startTime')} /></div>
          </div>
          <div className="form-row">
            <div className="field"><label htmlFor="dd">Registration closes</label><input id="dd" className="input" type="date" required value={form.deadlineDate} onChange={set('deadlineDate')} /></div>
            <div className="field"><label htmlFor="dt">at</label><input id="dt" className="input" type="time" required value={form.deadlineTime} onChange={set('deadlineTime')} /></div>
          </div>
        </div>

        <div className="row-between" style={{ marginTop: 8 }}>
          <h2>Divisions</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm({ ...form, divisions: [...form.divisions, blankDivision()] })} disabled={form.divisions.length >= 12}>
            <PlusIcon /> Add division
          </button>
        </div>
        <div className="card form">
          {form.divisions.map((d, i) => (
            <div key={d.key} className="div-editor">
              <div className="field div-name"><label>Name</label><input className="input" required maxLength={80} value={d.name} onChange={setDiv(i, 'name')} placeholder="e.g. Mixed Doubles 3.5" /></div>
              <div className="field"><label>Fee / team (₱)</label><input className="input" type="number" min={0} step="1" required value={d.entryFee} onChange={setDiv(i, 'entryFee')} /></div>
              <div className="field"><label>Max teams</label><input className="input" type="number" min={Math.max(2, d.taken || 0)} max={128} required value={d.maxTeams} onChange={setDiv(i, 'maxTeams')} /></div>
              <button type="button" className="icon-btn" style={{ marginBottom: 8 }} onClick={() => removeDiv(i)} disabled={form.divisions.length === 1 || d.taken > 0}
                aria-label="Remove division" title={d.taken > 0 ? 'Has teams' : 'Remove'}><XIcon width={16} height={16} /></button>
            </div>
          ))}
          <p className="faint small">Entry fees are per team (₱20 minimum, or 0 for free). Fees can't change once a team has paid.</p>
        </div>
        <button className="btn btn-block" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Publish tournament'}</button>
      </form>
    </div>
  )
}
