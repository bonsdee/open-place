import { Route, Routes, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Navbar from './components/Navbar.jsx'
import { RequireAuth } from './components/ui.jsx'
import Landing from './pages/Landing.jsx'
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
import OwnerCourt from './pages/owner/OwnerCourt.jsx'
import OwnerSession from './pages/owner/OwnerSession.jsx'
import AdminDashboard from './pages/admin/AdminDashboard.jsx'

const OWNER = ['OWNER', 'ADMIN']

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <>
      <Navbar />
      <main className={pathname === '/' ? 'landing-main' : 'container'}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/play" element={<Play />} />
          <Route path="/courts" element={<Courts />} />
          <Route path="/courts/:id" element={<CourtDetail />} />
          <Route path="/sessions/:id" element={<SessionDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard" element={<RequireAuth><PlayerDashboard /></RequireAuth>} />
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
          <span>Pay at the venue</span>
        </div>
      </footer>
    </>
  )
}
