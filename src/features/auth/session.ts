import type { AuthUser } from '@/api/types'

const ACCESS_TOKEN_KEY = 'wp_bot_access_token'
const REFRESH_TOKEN_KEY = 'wp_bot_refresh_token'
const USER_KEY = 'wp_bot_user'

export type SessionSnapshot = {
  accessToken: string
  refreshToken: string | null
  user: AuthUser | null
}

export function getAccessToken(): string | null {
  return sessionStorage.getItem(ACCESS_TOKEN_KEY)
}

export function setAccessToken(token: string): void {
  sessionStorage.setItem(ACCESS_TOKEN_KEY, token)
}

export function clearAccessToken(): void {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY)
}

export function getRefreshToken(): string | null {
  return sessionStorage.getItem(REFRESH_TOKEN_KEY)
}

export function setRefreshToken(token: string): void {
  sessionStorage.setItem(REFRESH_TOKEN_KEY, token)
}

export function clearRefreshToken(): void {
  sessionStorage.removeItem(REFRESH_TOKEN_KEY)
}

export function getStoredUser(): AuthUser | null {
  const raw = sessionStorage.getItem(USER_KEY)
  if (!raw) {
    return null
  }

  try {
    return JSON.parse(raw) as AuthUser
  } catch {
    sessionStorage.removeItem(USER_KEY)
    return null
  }
}

export function setStoredUser(user: AuthUser): void {
  sessionStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearStoredUser(): void {
  sessionStorage.removeItem(USER_KEY)
}

export function getSession(): SessionSnapshot | null {
  const accessToken = getAccessToken()
  if (!accessToken) {
    return null
  }

  return {
    accessToken,
    refreshToken: getRefreshToken(),
    user: getStoredUser(),
  }
}

export function setSession(
  accessToken: string,
  user: AuthUser,
  refreshToken?: string,
): void {
  setAccessToken(accessToken)
  setStoredUser(user)
  if (refreshToken !== undefined) {
    setRefreshToken(refreshToken)
  }
}

export function clearSession(): void {
  clearAccessToken()
  clearRefreshToken()
  clearStoredUser()
}

/** Decodifica `exp` del JWT solo para UX (sin verificar firma). */
export function getTokenExpiresAt(token: string): number | null {
  try {
    const payload = token.split('.')[1]
    if (!payload) {
      return null
    }

    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    const json = atob(normalized)
    const parsed = JSON.parse(json) as { exp?: unknown }

    return typeof parsed.exp === 'number' ? parsed.exp * 1000 : null
  } catch {
    return null
  }
}

export function isTokenExpired(token: string, skewMs = 5_000): boolean {
  const expiresAt = getTokenExpiresAt(token)
  if (expiresAt == null) {
    return false
  }
  return Date.now() >= expiresAt - skewMs
}

export function hasValidSession(): boolean {
  const token = getAccessToken()
  const refreshToken = getRefreshToken()
  if (!token) {
    return Boolean(refreshToken)
  }
  if (isTokenExpired(token)) {
    if (refreshToken) {
      return true
    }
    clearSession()
    return false
  }
  return true
}
