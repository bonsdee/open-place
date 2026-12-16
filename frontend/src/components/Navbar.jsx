import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { isAdmin, isOwner, useAuth } from '../context/AuthContext.jsx'

export default function Navbar() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => setOpen(false), [location.pathname])

  const link = ({ isActive }) => 'nav-link' + (isActive ? ' active' : '')

  return (
    <header className="nav">
      <div className="container nav-inner">
        <Link to="/" className="brand"><span className="brand-dot" />Open Place</Link>
        <button className={'nav-toggle' + (open ? ' open' : '')} onClick={() => setOpen(!open)} aria-label="Menu">
          <span /><span /><span />
        </button>
        <nav className={'nav-links' + (open ? ' open' : '')}>
          <NavLink to="/play" className={link}>Play</NavLink>
          <NavLink to="/courts" className={link}>Courts</NavLink>
          <NavLink to="/tournaments" className={link}>Tournaments</NavLink>
          {user && (isOwner(user)
            ? <NavLink to="/owner" className={link}>Dashboard</NavLink>
            : <NavLink to="/dashboard" className={link}>Dashboard</NavLink>)}
          {user && <NavLink to="/my-games" className={link}>My games</NavLink>}
          {user && <NavLink to="/account" className={link}>Account</NavLink>}
          {isAdmin(user) && <NavLink to="/admin" className={link}>Admin</NavLink>}
          {user ? (
            <button className="nav-link btn-link" style={{ textDecoration: 'none', textAlign: 'left' }}
              onClick={() => { logout(); navigate('/') }}>
              Log out
            </button>
          ) : (
            <>
              <NavLink to="/login" className={link}>Log in</NavLink>
              <Link to="/register" className="btn btn-sm">Sign up</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
