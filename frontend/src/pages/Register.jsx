import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import GoogleButton, { OrDivider, googleEnabled } from '../components/GoogleButton.jsx'
import { ErrorBox } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'

export default function Register() {
  const { register, loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [form, setForm] = useState({
    name: '', email: '', phone: '', password: '', nickname: '',
    role: params.get('role') === 'OWNER' ? 'OWNER' : 'PLAYER',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const google = async (credential) => {
    setBusy(true); setGoogleBusy(true); setError('')
    try {
      const u = await loginWithGoogle(credential, form.role)
      navigate(u.role === 'OWNER' || u.role === 'ADMIN' ? '/owner' : '/dashboard', { replace: true })
    } catch (err) { setError(err.message) } finally { setBusy(false); setGoogleBusy(false) }
  }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const u = await register(form)
      navigate(u.role === 'OWNER' ? '/owner' : '/dashboard', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-wrap">
      <h1>Create an account</h1>
      <p className="muted" style={{ margin: '6px 0 24px' }}>Takes less than a minute.</p>
      <form className="form" onSubmit={submit}>
        <ErrorBox error={error} />
        <div className="segmented" role="radiogroup">
          <button type="button" className={form.role === 'PLAYER' ? 'active' : ''} onClick={() => setForm({ ...form, role: 'PLAYER' })}>
            <strong>I want to play</strong><span>Join open play sessions</span>
          </button>
          <button type="button" className={form.role === 'OWNER' ? 'active' : ''} onClick={() => setForm({ ...form, role: 'OWNER' })}>
            <strong>I own a court</strong><span>Post and manage sessions</span>
          </button>
        </div>
        {googleEnabled && <><GoogleButton onCredential={google} text="signup_with" />
          {googleBusy && <div className="google-busy"><span className="waking-spin" />Creating your account with Google…</div>}<OrDivider>or sign up with email</OrDivider></>}
        <div className="field">
          <label htmlFor="name">Full name</label>
          <input id="name" className="input" autoComplete="name" required value={form.name} onChange={set('name')} />
        </div>
        <div className="field">
          <label htmlFor="nickname">In-game name <span className="faint">(optional)</span></label>
          <input id="nickname" className="input" maxLength={20} autoComplete="nickname" placeholder="e.g. DinkMaster" value={form.nickname} onChange={set('nickname')} />
          <span className="hint">What other players see in open play, instead of your real name.</span>
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" className="input" type="email" autoComplete="email" required value={form.email} onChange={set('email')} />
        </div>
        <div className="field">
          <label htmlFor="phone">Mobile number <span className="faint">(optional)</span></label>
          <input id="phone" className="input" type="tel" autoComplete="tel" placeholder="09XX XXX XXXX" value={form.phone} onChange={set('phone')} />
          <span className="hint">Shared only with the organizers of sessions you join.</span>
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" className="input" type="password" autoComplete="new-password" minLength={8} required value={form.password} onChange={set('password')} />
          <span className="hint">At least 8 characters.</span>
        </div>
        <button className="btn btn-block" disabled={busy}>{busy && !googleBusy ? 'Creating account…' : 'Create account'}</button>
        <p className="muted small center">Already have an account? <Link to="/login" style={{ color: 'var(--text)', fontWeight: 600 }}>Log in</Link></p>
      </form>
    </div>
  )
}
