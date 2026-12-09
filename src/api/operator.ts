import { api } from '@/api/client'
import type { WhatsappConnection } from '@/api/types'

export function connectOperatorWhatsapp(
  businessId: string,
  operatorKey: string,
): Promise<WhatsappConnection> {
  return api<WhatsappConnection>('/api/operator/whatsapp/connection', {
    method: 'POST',
    body: JSON.stringify({ businessId }),
    auth: false,
    headers: {
      'X-Operator-Key': operatorKey,
    },
  })
}
