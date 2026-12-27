import { createContext } from 'react'
import type { AuthUser } from '@/api/types'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export type AuthContextValue = {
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

export const AuthContext = createContext<AuthContextValue | null>(null)
