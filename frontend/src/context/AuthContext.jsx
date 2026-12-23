import { createContext, useContext, useEffect, useState } from 'react'
import { authApi } from '../api/services'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => localStorage.getItem('fable_auth_token') || '')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    if (!token) {
      setLoading(false)
      return
    }
    authApi
      .me()
      .then((me) => {
        if (active) setUser(me)
      })
      .catch(() => {
        localStorage.removeItem('fable_auth_token')
        if (active) {
          setToken('')
          setUser(null)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token])

  const login = async (email, password) => {
    const data = await authApi.login(email, password)
    localStorage.setItem('fable_auth_token', data.access_token)
    setToken(data.access_token)
    setUser(data.user)
    return data.user
  }

  const logout = () => {
    localStorage.removeItem('fable_auth_token')
    setToken('')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, isAuthenticated: Boolean(user) }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
