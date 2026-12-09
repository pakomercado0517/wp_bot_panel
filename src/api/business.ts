import { api } from '@/api/client'
import type {
  BotStatusResponse,
  BusinessSettings,
  UpdateBotBody,
  UpdateBusinessBody,
} from '@/api/types'

export function getBusiness(): Promise<BusinessSettings> {
  return api<BusinessSettings>('/api/business')
}

export function updateBusiness(
  body: UpdateBusinessBody,
): Promise<BusinessSettings> {
  return api<BusinessSettings>('/api/business', {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export function updateBotStatus(
  body: UpdateBotBody,
): Promise<BotStatusResponse> {
  return api<BotStatusResponse>('/api/business/bot', {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}
