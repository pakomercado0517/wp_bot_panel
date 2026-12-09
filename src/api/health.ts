import { api } from '@/api/client'

export type HealthResponse = {
  ok?: boolean
  status?: string
}

export function getHealth(): Promise<HealthResponse> {
  return api<HealthResponse>('/health', { auth: false })
}
