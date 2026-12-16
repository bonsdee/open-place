import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import GoogleButton, { OrDivider, googleEnabled } from '../components/GoogleButton.jsx'
import { ErrorBox } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'

export default function Login() {
  const { login, loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)

  const goNext = (u) => {
    const fallback = u.role === 'ADMIN' ? '/admin' : u.role === 'OWNER' ? '/owner' : '/dashboard'
    navigate(location.state?.from || fallback, { replace: true })
  }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      goNext(await login(form.email, form.password))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const google = async (credential) => {
    setBusy(true); setGoogleBusy(true); setError('')
    try { goNext(await loginWithGoogle(credential)) } catch (err) { setError(err.message) } finally { setBusy(false); setGoogleBusy(false) }
  }

  return (
    <div className="auth-wrap">
      <h1>Welcome back</h1>
      <p className="muted" style={{ margin: '6px 0 24px' }}>Log in to join sessions.</p>
      <form className="form" onSubmit={submit}>
        <ErrorBox error={error} />
        {googleEnabled && <><GoogleButton onCredential={google} text="continue_with" />
          {googleBusy && <div className="google-busy"><span className="waking-spin" />Signing you in with Google…</div>}<OrDivider>or use email</OrDivider></>}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" className="input" type="email" autoComplete="email" required
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" className="input" type="password" autoComplete="current-password" required
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
        <button className="btn btn-block" disabled={busy}>{busy && !googleBusy ? 'Logging in…' : 'Log in'}</button>
        <p className="muted small center">No account? <Link to="/register" style={{ color: 'var(--text)', fontWeight: 600 }}>Sign up</Link></p>
      </form>
    </div>
  )
}
