import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  clearAuthTokens,
  fetchMe,
  getStoredAccessToken,
  getStoredUser,
  login as apiLogin,
  logout as apiLogout,
  register as apiRegister,
} from '../api/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser())
  const [loading, setLoading] = useState(() => Boolean(getStoredAccessToken()))

  const applySession = useCallback((payload) => {
    if (payload?.user) setUser(payload.user)
  }, [])

  const login = useCallback(
    async (credentials) => {
      const data = await apiLogin(credentials)
      applySession(data)
      return data
    },
    [applySession],
  )

  const register = useCallback(
    async (payload) => {
      const data = await apiRegister(payload)
      applySession(data)
      return data
    },
    [applySession],
  )

  const logout = useCallback(() => {
    apiLogout()
    setUser(null)
  }, [])

  // Validate token on mount
  useEffect(() => {
    const token = getStoredAccessToken()
    if (!token) {
      setLoading(false)
      setUser(null)
      return
    }
    let cancelled = false
    fetchMe()
      .then((me) => {
        if (!cancelled) setUser(me)
      })
      .catch(() => {
        if (!cancelled) {
          clearAuthTokens()
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Global logout event (token refresh failure, 401 on stream, etc.)
  useEffect(() => {
    const onLogout = () => setUser(null)
    window.addEventListener('pdf-rag-logout', onLogout)
    return () => window.removeEventListener('pdf-rag-logout', onLogout)
  }, [])

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
    }),
    [user, loading, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}
