import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, tokenStore } from '../api/client.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!tokenStore.get()) { setReady(true); return }
    api.get('/auth/me')
      .then(setUser)
      .catch(() => tokenStore.clear())
      .finally(() => setReady(true))
  }, [])

  useEffect(() => {
    const onLogout = () => setUser(null)
    window.addEventListener('openplace:logout', onLogout)
    return () => window.removeEventListener('openplace:logout', onLogout)
  }, [])

  const handleAuth = (res) => {
    tokenStore.set(res.token)
    setUser(res.user)
    return res.user
  }

  const login = useCallback((email, password) => api.post('/auth/login', { email, password }).then(handleAuth), [])
  const register = useCallback((form) => api.post('/auth/register', form).then(handleAuth), [])
  /** credential = Google ID token; role is only used if this creates a new account. */
  const loginWithGoogle = useCallback((credential, role) => api.post('/auth/google', { credential, role }).then(handleAuth), [])
  const logout = useCallback(() => { tokenStore.clear(); setUser(null) }, [])

  return (
    <AuthContext.Provider value={{ user, ready, login, register, loginWithGoogle, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)

export const isOwner = (u) => u && (u.role === 'OWNER' || u.role === 'ADMIN')
export const isAdmin = (u) => u?.role === 'ADMIN'
