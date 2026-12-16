import type {
  ConversationAppointment,
  ConversationListItem,
  HandoffStatus,
  MessageAuthor,
} from '@/api/types'
import { formatAppointmentWhen } from '@/features/agenda/appointment-time'

export type ChatMode = 'bot' | 'human'
export type MessageRole = 'customer' | 'bot' | 'human'
export type ConversationFilter = 'all' | 'bot' | 'human'

const FLOW_STEP_LABELS: Record<ConversationListItem['flowStep'], string> = {
  MENU: 'Menú',
  CATALOG: 'Catálogo',
  CATALOG_DETAIL: 'Detalle del servicio',
  BOOK_SERVICE: 'Elegir servicio',
  BOOK_DATE: 'Elegir fecha',
  BOOK_SLOT: 'Elegir horario',
  BOOK_CONFIRM: 'Confirmar cita',
  MY_APPOINTMENTS: 'Mis citas',
  APPOINTMENT_ACTION: 'Cancelar o cambiar',
  CANCEL_CONFIRM: 'Confirmar cancelación',
  RESCHEDULE_DATE: 'Elegir día',
  RESCHEDULE_SLOT: 'Elegir horario',
  RESCHEDULE_CONFIRM: 'Confirmar cambio',
}

export function handoffToMode(status: HandoffStatus): ChatMode {
  return status === 'HUMAN_HANDLING' ? 'human' : 'bot'
}

export function authorToRole(author: MessageAuthor): MessageRole {
  switch (author) {
    case 'CUSTOMER':
      return 'customer'
    case 'HUMAN':
      return 'human'
    case 'BOT':
      return 'bot'
  }
}

export function roleLabel(role: MessageRole): string {
  if (role === 'customer') return 'Cliente'
  if (role === 'human') return 'Equipo'
  return 'Bot'
}

export function customerDisplayName(chat: ConversationListItem): string {
  const name = chat.customer.name?.trim()
  return name && name.length > 0 ? name : 'Cliente'
}

export function flowStepLabel(step: ConversationListItem['flowStep']): string {
  return FLOW_STEP_LABELS[step]
}

export function filterConversations(
  chats: ConversationListItem[],
  filter: ConversationFilter,
): ConversationListItem[] {
  if (filter === 'bot') {
    return chats.filter((chat) => handoffToMode(chat.handoffStatus) === 'bot')
  }
  if (filter === 'human') {
    return chats.filter((chat) => handoffToMode(chat.handoffStatus) === 'human')
  }
  return chats
}

export function formatMessageTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}

export function formatConversationAppointmentLine(
  appointment: ConversationAppointment,
  timeZone: string,
): string {
  const when = formatAppointmentWhen(appointment.startsAt, timeZone)
  const detail = `${appointment.serviceName} · ${appointment.staffName} · ${when}`
  if (appointment.status === 'CANCELLED') {
    return `Cancelada · ${detail}`
  }
  return detail
}

export function formatRelativeActivity(iso: string | null): string {
  if (!iso) {
    return 'Sin actividad'
  }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return 'Sin actividad'
  }
  return new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}
