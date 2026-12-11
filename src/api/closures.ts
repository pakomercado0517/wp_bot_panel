import { api } from '@/api/client'
import type { BusinessClosure, CreateClosureBody } from '@/api/types'

export function listClosures(): Promise<BusinessClosure[]> {
  return api<BusinessClosure[]>('/api/closures')
}

export function createClosure(
  body: CreateClosureBody,
): Promise<BusinessClosure> {
  return api<BusinessClosure>('/api/closures', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function deleteClosure(id: string): Promise<void> {
  return api<void>(`/api/closures/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}
