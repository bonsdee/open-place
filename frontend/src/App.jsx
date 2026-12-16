import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Navbar from './components/Navbar.jsx'
import ServerWaking from './components/ServerWaking.jsx'
import { RequireAuth } from './components/ui.jsx'
import Landing from './pages/Landing.jsx'
import { Privacy, Terms } from './pages/Legal.jsx'
import Play from './pages/Play.jsx'
import Courts from './pages/Courts.jsx'
import CourtDetail from './pages/CourtDetail.jsx'
import SessionDetail from './pages/SessionDetail.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import MyGames from './pages/MyGames.jsx'
import NotFound from './pages/NotFound.jsx'
import OwnerDashboard from './pages/owner/OwnerDashboard.jsx'
import PlayerDashboard from './pages/PlayerDashboard.jsx'
import Account from './pages/Account.jsx'
import OwnerCourt from './pages/owner/OwnerCourt.jsx'
import OwnerSession from './pages/owner/OwnerSession.jsx'
import AdminDashboard from './pages/admin/AdminDashboard.jsx'
import Tournaments from './pages/Tournaments.jsx'
import TournamentDetail from './pages/TournamentDetail.jsx'
import PaymentReturn from './pages/PaymentReturn.jsx'
import MockCheckout from './pages/MockCheckout.jsx'
import TournamentForm from './pages/owner/TournamentForm.jsx'
import OwnerTournament from './pages/owner/OwnerTournament.jsx'

const OWNER = ['OWNER', 'ADMIN']

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <>
      <Navbar />
      <ServerWaking />
      <main className={pathname === '/' ? 'landing-main' : 'container'}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/play" element={<Play />} />
          <Route path="/courts" element={<Courts />} />
          <Route path="/courts/:id" element={<CourtDetail />} />
          <Route path="/sessions/:id" element={<SessionDetail />} />
          <Route path="/tournaments" element={<Tournaments />} />
          <Route path="/tournaments/:id" element={<TournamentDetail />} />
          <Route path="/tournaments/:id/payment" element={<RequireAuth><PaymentReturn /></RequireAuth>} />
          <Route path="/pay/mock/:id" element={<RequireAuth><MockCheckout /></RequireAuth>} />
          <Route path="/owner/tournaments/new" element={<RequireAuth roles={OWNER}><TournamentForm /></RequireAuth>} />
          <Route path="/owner/tournaments/:id" element={<RequireAuth roles={OWNER}><OwnerTournament /></RequireAuth>} />
          <Route path="/owner/tournaments/:id/edit" element={<RequireAuth roles={OWNER}><TournamentForm /></RequireAuth>} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard" element={<RequireAuth><PlayerDashboard /></RequireAuth>} />
          <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="/my-games" element={<RequireAuth><MyGames /></RequireAuth>} />
          <Route path="/owner" element={<RequireAuth roles={OWNER}><OwnerDashboard /></RequireAuth>} />
          <Route path="/owner/courts/:id" element={<RequireAuth roles={OWNER}><OwnerCourt /></RequireAuth>} />
          <Route path="/owner/sessions/:id" element={<RequireAuth roles={OWNER}><OwnerSession /></RequireAuth>} />
          <Route path="/admin" element={<RequireAuth roles={['ADMIN']}><AdminDashboard /></RequireAuth>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="footer">
        <div className="container row-between wrap">
          <span>Open Place · Open play pickleball</span>
          <span className="row" style={{ gap: 16 }}>
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
          </span>
        </div>
      </footer>
    </>
  )
}
