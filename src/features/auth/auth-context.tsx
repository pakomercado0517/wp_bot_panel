import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { getMe, logoutServer } from '@/api/auth'
import { ApiRequestError, setUnauthorizedHandler } from '@/api/client'
import type { AuthUser } from '@/api/types'
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  getSession,
  getTokenExpiresAt,
  hasValidSession,
  setSession,
} from '@/features/auth/session'
import { loginPath, paths } from '@/routes/paths'

type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

const EXPIRY_WARNING_MS = 90_000
const EXPIRY_SKEW_MS = 5_000

type AuthContextValue = {
  status: AuthStatus
  user: AuthUser | null
  isAuthenticated: boolean
  sessionExpiringSoon: boolean
  establishSession: (
    accessToken: string,
    user: AuthUser,
    refreshToken?: string,
  ) => void
  logout: () => void
  refreshUser: () => Promise<AuthUser | null>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<AuthStatus>(() =>
    hasValidSession() ? 'loading' : 'anonymous',
  )
  const [user, setUser] = useState<AuthUser | null>(() => getSession()?.user ?? null)
  const [sessionExpiringSoon, setSessionExpiringSoon] = useState(false)

  const clearAuthState = useCallback(() => {
    clearSession()
    queryClient.clear()
    setUser(null)
    setSessionExpiringSoon(false)
    setStatus('anonymous')
  }, [queryClient])

  const logout = useCallback(() => {
    const refreshToken = getRefreshToken()
    if (refreshToken) {
      void logoutServer(refreshToken).catch(() => undefined)
    }
    clearAuthState()
    void navigate(paths.login, { replace: true })
  }, [clearAuthState, navigate])

  const establishSession = useCallback(
    (accessToken: string, nextUser: AuthUser, refreshToken?: string) => {
      setSession(accessToken, nextUser, refreshToken)
      setUser(nextUser)
      setSessionExpiringSoon(false)
      setStatus('authenticated')
    },
    [],
  )

  const refreshUser = useCallback(async () => {
    if (!hasValidSession()) {
      clearAuthState()
      return null
    }

    try {
      const me = await getMe()
      const token = getSession()?.accessToken
      if (token) {
        setSession(token, me)
      }
      setUser(me)
      setStatus('authenticated')
      return me
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        (error.status === 401 || error.error.code === 'UNAUTHORIZED')
      ) {
        clearAuthState()
        return null
      }
      // Si falla por red, conserva la sesión local si aún hay token.
      if (hasValidSession()) {
        setStatus('authenticated')
        return getSession()?.user ?? null
      }
      clearAuthState()
      return null
    }
  }, [clearAuthState])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearAuthState()
      const current = window.location.pathname + window.location.search
      void navigate(loginPath(current), { replace: true })
    })

    return () => setUnauthorizedHandler(null)
  }, [clearAuthState, navigate])

  useEffect(() => {
    void refreshUser()
  }, [refreshUser])

  useEffect(() => {
    if (status !== 'authenticated' || getRefreshToken()) {
      return
    }

    const redirectToLogin = () => {
      clearAuthState()
      const current = window.location.pathname + window.location.search
      void navigate(loginPath(current), { replace: true })
    }

    const syncExpiry = () => {
      const token = getAccessToken()
      if (!token) {
        redirectToLogin()
        return null
      }

      const expiresAt = getTokenExpiresAt(token)
      if (expiresAt === null) {
        return null
      }

      const msUntilExpiry = expiresAt - EXPIRY_SKEW_MS - Date.now()
      if (msUntilExpiry <= 0) {
        redirectToLogin()
        return null
      }

      const msUntilWarning = msUntilExpiry - EXPIRY_WARNING_MS
      return { msUntilWarning, msUntilExpiry }
    }

    const timers: number[] = []

    const scheduleTimers = () => {
      for (const id of timers.splice(0)) {
        window.clearTimeout(id)
      }
      const timing = syncExpiry()
      if (!timing) {
        return
      }
      timers.push(
        window.setTimeout(
          () => setSessionExpiringSoon(true),
          Math.max(0, timing.msUntilWarning),
        ),
      )
      timers.push(window.setTimeout(redirectToLogin, timing.msUntilExpiry))
    }

    scheduleTimers()

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        scheduleTimers()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      for (const id of timers) {
        window.clearTimeout(id)
      }
    }
  }, [status, user, clearAuthState, navigate])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      isAuthenticated: status === 'authenticated',
      sessionExpiringSoon,
      establishSession,
      logout,
      refreshUser,
    }),
    [
      status,
      user,
      sessionExpiringSoon,
      establishSession,
      logout,
      refreshUser,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider')
  }
  return ctx
}
