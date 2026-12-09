import { env } from '@/lib/env'
import { queryClient } from '@/lib/query-client'
import { isApiError, type ApiError, type AuthResponse } from '@/api/types'
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  setSession,
} from '@/features/auth/session'

type ApiOptions = RequestInit & {
  token?: string | null
  /** Si es `false`, no adjunta el Bearer de la sesión. Default: true. */
  auth?: boolean
  /** Uso interno para reintentar una sola vez tras refresh. */
  _retried?: boolean
}

export class ApiRequestError extends Error {
  readonly status: number
  readonly error: ApiError

  constructor(status: number, error: ApiError) {
    super(error.message)
    this.name = 'ApiRequestError'
    this.status = status
    this.error = error
  }
}

type UnauthorizedHandler = () => void

let unauthorizedHandler: UnauthorizedHandler | null = null
let refreshPromise: Promise<string | null> | null = null

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler
}

function handleUnauthorized(): void {
  clearSession()
  queryClient.clear()
  unauthorizedHandler?.()
}

async function tryRefreshTokens(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise
  }

  const refreshToken = getRefreshToken()
  if (!refreshToken) {
    return null
  }

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${env.apiUrl}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      })
      if (!res.ok) {
        return null
      }
      const data = (await res.json()) as AuthResponse
      setSession(data.accessToken, data.user, data.refreshToken)
      return data.accessToken
    } catch {
      return null
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const {
    token,
    auth = true,
    _retried = false,
    headers: initHeaders,
    ...rest
  } = options
  const headers = new Headers(initHeaders)

  if (!headers.has('Content-Type') && rest.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }

  const bearer = token === undefined ? (auth ? getAccessToken() : null) : token
  if (bearer) {
    headers.set('Authorization', `Bearer ${bearer}`)
  }

  const res = await fetch(`${env.apiUrl}${path}`, {
    ...rest,
    headers,
  })

  if (res.status === 204) {
    return undefined as T
  }

  const data: unknown = await res.json().catch(() => null)

  if (!res.ok) {
    const error: ApiError = extractApiError(data, res.statusText)

    if (
      res.status === 401 &&
      auth &&
      (error.code === 'UNAUTHORIZED' || error.code === 'USER_NOT_FOUND')
    ) {
      if (token === undefined && !_retried) {
        const nextToken = await tryRefreshTokens()
        if (nextToken) {
          return api<T>(path, { ...options, _retried: true })
        }
      }
      handleUnauthorized()
    }

    throw new ApiRequestError(res.status, error)
  }

  return data as T
}

function extractApiError(data: unknown, fallbackStatusText: string): ApiError {
  if (
    typeof data === 'object' &&
    data !== null &&
    'error' in data &&
    isApiError((data as { error: unknown }).error)
  ) {
    return (data as { error: ApiError }).error
  }

  return {
    code: 'INTERNAL_ERROR',
    message: fallbackStatusText || 'Error de red',
  }
}
