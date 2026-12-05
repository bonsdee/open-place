import { useState } from 'react'
import { toISODate } from '../utils/format.js'
import { ErrorBox } from './ui.jsx'

export function CourtForm({ initial, onSubmit, submitLabel = 'Save' }) {
  const [form, setForm] = useState({
    name: initial?.name || '', address: initial?.address || '', city: initial?.city || '',
    contactNumber: initial?.contactNumber || '', description: initial?.description || '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try { await onSubmit(form) } catch (err) { setError(err.message); setBusy(false) }
  }

  return (
    <form className="form" onSubmit={submit}>
      <ErrorBox error={error} />
      <div className="field"><label>Court name</label><input className="input" required maxLength={120} value={form.name} onChange={set('name')} placeholder="e.g. Makati Smash Club" /></div>
      <div className="field"><label>Address</label><input className="input" required maxLength={255} value={form.address} onChange={set('address')} placeholder="Street, barangay" /></div>
      <div className="form-row stack-mobile">
        <div className="field"><label>City</label><input className="input" required maxLength={80} value={form.city} onChange={set('city')} placeholder="e.g. Makati" /></div>
        <div className="field"><label>Contact number</label><input className="input" type="tel" maxLength={30} value={form.contactNumber} onChange={set('contactNumber')} placeholder="Optional" /></div>
      </div>
      <div className="field"><label>Description</label><textarea className="textarea" maxLength={1000} value={form.description} onChange={set('description')} placeholder="Number of courts, indoor/outdoor, parking, rules…" /></div>
      <button className="btn btn-block" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
    </form>
  )
}

const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return toISODate(d) }

export function SessionForm({ initial, onSubmit, submitLabel = 'Save', minPlayers = 2 }) {
  const [form, setForm] = useState({
    title: initial?.title || 'Open Play',
    date: initial?.date || tomorrow(),
    startTime: initial?.startTime?.slice(0, 5) || '18:00',
    endTime: initial?.endTime?.slice(0, 5) || '21:00',
    maxPlayers: initial?.maxPlayers ?? 16,
    fee: initial?.fee ?? 150,
    notes: initial?.notes || '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await onSubmit({ ...form, maxPlayers: Number(form.maxPlayers), fee: Number(form.fee || 0) })
    } catch (err) { setError(err.message); setBusy(false) }
  }

  return (
    <form className="form" onSubmit={submit}>
      <ErrorBox error={error} />
      <div className="field"><label>Title</label><input className="input" required maxLength={120} value={form.title} onChange={set('title')} placeholder="e.g. Saturday Night Open Play" /></div>
      <div className="field"><label>Date</label><input className="input" type="date" required min={toISODate(new Date())} value={form.date} onChange={set('date')} /></div>
      <div className="form-row">
        <div className="field"><label>Start</label><input className="input" type="time" required value={form.startTime} onChange={set('startTime')} /></div>
        <div className="field"><label>End</label><input className="input" type="time" required value={form.endTime} onChange={set('endTime')} /></div>
      </div>
      <div className="form-row">
        <div className="field">
          <label>Max players</label>
          <input className="input" type="number" inputMode="numeric" required min={Math.max(2, minPlayers)} max={200} value={form.maxPlayers} onChange={set('maxPlayers')} />
        </div>
        <div className="field">
          <label>Fee (₱)</label>
          <input className="input" type="number" inputMode="decimal" required min={0} step="0.01" value={form.fee} onChange={set('fee')} />
          <span className="hint">0 for free. Paid at the venue.</span>
        </div>
      </div>
      <div className="field"><label>Notes</label><textarea className="textarea" maxLength={1000} value={form.notes} onChange={set('notes')} placeholder="Skill level, what to bring, game format…" /></div>
      <button className="btn btn-block" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
    </form>
  )
}
