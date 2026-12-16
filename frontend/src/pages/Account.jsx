import { useState } from 'react'
import { ErrorBox } from '../components/ui.jsx'
import { api } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'

const ROLE = { PLAYER: 'Player', OWNER: 'Court owner', ADMIN: 'Admin' }
const shortName = (full = '') => { const p = full.trim().split(/\s+/); return p.length < 2 ? p[0] : `${p[0]} ${p[p.length - 1][0]}.` }

export default function Account() {
  const { user, setUser } = useAuth()
  const [form, setForm] = useState({ name: user.name, nickname: user.nickname || '', phone: user.phone || '' })
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => { setSaved(false); setForm({ ...form, [k]: e.target.value }) }

  const shownAs = form.nickname.trim() || shortName(form.name)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError(''); setSaved(false)
    try {
      setUser(await api.put('/auth/me', form))
      setSaved(true)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="auth-wrap" style={{ marginTop: 0 }}>
      <h1>Account</h1>
      <p className="muted" style={{ margin: '6px 0 24px' }}>{user.email} · {ROLE[user.role]}{user.google ? ' · signs in with Google' : ''}</p>
      <form className="form" onSubmit={submit}>
        <ErrorBox error={error} />
        {saved && <div className="alert alert-ok">Saved.</div>}
        <div className="field">
          <label htmlFor="nickname">In-game name</label>
          <input id="nickname" className="input" maxLength={20} autoComplete="nickname" placeholder="e.g. DinkMaster" value={form.nickname} onChange={set('nickname')} />
          <span className="hint">2–20 characters. Other players see this in open play. Leave empty to show "{shortName(form.name)}".</span>
        </div>
        <div className="ign-preview">
          <span className="muted small">Players see you as</span>
          <span className="player-pill"><span className="avatar">{shownAs.split(/\s+/).slice(0, 2).map((s) => s[0]).join('').toUpperCase()}</span>{shownAs}</span>
        </div>
        <div className="field">
          <label htmlFor="name">Full name</label>
          <input id="name" className="input" required maxLength={100} autoComplete="name" value={form.name} onChange={set('name')} />
          <span className="hint">Only organizers of sessions you join see your full name.</span>
        </div>
        <div className="field">
          <label htmlFor="phone">Mobile number <span className="faint">(optional)</span></label>
          <input id="phone" className="input" type="tel" autoComplete="tel" maxLength={30} placeholder="09XX XXX XXXX" value={form.phone} onChange={set('phone')} />
        </div>
        <button className="btn btn-block" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </form>
    </div>
  )
}
