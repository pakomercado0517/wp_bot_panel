import { api } from '@/api/client'
import type {
  AppointmentBookResponse,
  AppointmentBookItem,
  AppointmentStatus,
  DayAppointments,
} from '@/api/types'

export type AppointmentBookQuery = {
  from: string
  to: string
  staffId?: string
  status?: AppointmentStatus
}

export function listAppointments(date: string): Promise<DayAppointments> {
  const params = new URLSearchParams({ date })
  return api<DayAppointments>(`/api/appointments?${params.toString()}`)
}

export function listAppointmentBook(
  query: AppointmentBookQuery,
): Promise<AppointmentBookResponse> {
  const params = new URLSearchParams({ from: query.from, to: query.to })
  if (query.staffId) {
    params.set('staffId', query.staffId)
  }
  if (query.status) {
    params.set('status', query.status)
  }
  return api<AppointmentBookResponse>(`/api/appointments/book?${params.toString()}`)
}

export function cancelAppointment(id: string): Promise<AppointmentBookItem> {
  return api<AppointmentBookItem>(
    `/api/appointments/${encodeURIComponent(id)}/cancel`,
    { method: 'POST' },
  )
}
