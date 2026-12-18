import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { get, post, setToken, getToken } from './api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!getToken()) { setReady(true); return }
    get('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setToken(null))
      .finally(() => setReady(true))
  }, [])

  const login = useCallback(async (email, password) => {
    const d = await post('/auth/login', { email, password })
    setToken(d.token)
    setUser(d.user)
    return d.user
  }, [])

  const signup = useCallback(async (fields) => {
    const d = await post('/auth/signup', fields)
    setToken(d.token)
    setUser(d.user)
    return d.user
  }, [])

  const logout = useCallback(async () => {
    try { await post('/auth/logout') } catch { /* token may already be invalid */ }
    setToken(null)
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, ready, login, signup, logout, setUser }), [user, ready, login, signup, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}

export const isOrganiser = (u) => u && (u.role === 'organiser' || u.role === 'admin')
export const isAdmin = (u) => u && u.role === 'admin'
