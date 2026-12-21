import { api } from '@/api/client'
import type { AuthResponse, AuthUser } from '@/api/types'

export type LoginPayload = {
  email: string
  password: string
}

export type RegisterPayload = {
  email: string
  password: string
  name: string
  businessName: string
  timezone?: string
  evolutionInstanceName?: string
}

export type MessageResponse = {
  message?: string
}

export function login(payload: LoginPayload): Promise<AuthResponse> {
  return api<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
    auth: false,
  })
}

export function register(
  payload: RegisterPayload,
  operatorKey: string,
): Promise<AuthResponse> {
  return api<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
    auth: false,
    headers: {
      'X-Operator-Key': operatorKey,
    },
  })
}

export function refreshTokens(refreshToken: string): Promise<AuthResponse> {
  return api<AuthResponse>('/api/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
    auth: false,
  })
}

export function logoutServer(refreshToken: string): Promise<void> {
  return api<void>('/api/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
    auth: false,
  })
}

export function verifyEmail(token: string): Promise<MessageResponse> {
  return api<MessageResponse>('/api/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ token }),
    auth: false,
  })
}

export function resendVerification(email: string): Promise<MessageResponse> {
  return api<MessageResponse>('/api/auth/resend-verification', {
    method: 'POST',
    body: JSON.stringify({ email }),
    auth: false,
  })
}

export function forgotPassword(email: string): Promise<MessageResponse> {
  return api<MessageResponse>('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
    auth: false,
  })
}

export function resetPassword(
  token: string,
  password: string,
): Promise<MessageResponse> {
  return api<MessageResponse>('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
    auth: false,
  })
}

export function requestEmailChange(payload: {
  email: string
  password: string
}): Promise<MessageResponse> {
  return api<MessageResponse>('/api/users/email', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function confirmEmailChange(token: string): Promise<MessageResponse> {
  return api<MessageResponse>('/api/auth/confirm-email-change', {
    method: 'POST',
    body: JSON.stringify({ token }),
    auth: false,
  })
}

export function getMe(token?: string): Promise<AuthUser> {
  return api<AuthUser>('/api/users/me', {
    method: 'GET',
    token,
  })
}
