import type { AppointmentCustomerSummary, AppointmentStatus } from '@/api/types'

export function appointmentCustomerLabel(
  customer: Pick<AppointmentCustomerSummary, 'name' | 'phoneNumber'>,
): string {
  const name = customer.name?.trim()
  return name && name.length > 0 ? name : customer.phoneNumber
}

export function appointmentStatusLabel(status: AppointmentStatus): string {
  if (status === 'PENDING') return 'Pendiente'
  if (status === 'CONFIRMED') return 'Confirmada'
  return 'Cancelada'
}

export function cancelAppointmentMessage(customer: string, when: string): string {
  return `¿Cancelar la cita de ${customer} del ${when}? El horario queda libre. El cliente no recibe un WhatsApp.`
}
