import { api } from '@/api/client'
import type { OwnerBilling } from '@/api/types'

export function getOwnerBilling(): Promise<OwnerBilling> {
  return api<OwnerBilling>('/api/business/billing')
}
