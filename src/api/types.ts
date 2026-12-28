export type UserRole = 'OWNER' | 'STAFF'

export type AuthUser = {
  id: string
  businessId: string
  email: string
  name: string
  role: UserRole
  emailVerified?: boolean
  pendingEmail?: string | null
}

export type AuthResponse = {
  accessToken: string
  refreshToken: string
  user: AuthUser
}

export type WhatsappConnectionState = 'open' | 'connecting' | 'close'

export type WhatsappConnection = {
  evolutionInstanceName: string
  state: WhatsappConnectionState
  qr: string | null
}

export type HandoffStatus = 'BOT_HANDLING' | 'HUMAN_HANDLING' | 'RESOLVED'

export type FlowStep =
  | 'MENU'
  | 'CATALOG'
  | 'CATALOG_DETAIL'
  | 'BOOK_SERVICE'
  | 'BOOK_DATE'
  | 'BOOK_SLOT'
  | 'BOOK_CONFIRM'
  | 'MY_APPOINTMENTS'
  | 'APPOINTMENT_ACTION'
  | 'CANCEL_CONFIRM'
  | 'RESCHEDULE_DATE'
  | 'RESCHEDULE_SLOT'
  | 'RESCHEDULE_CONFIRM'

export type MessageAuthor = 'CUSTOMER' | 'BOT' | 'HUMAN'
export type MessageDirection = 'INBOUND' | 'OUTBOUND'

export type ConversationCustomerSummary = {
  id: string
  name: string | null
  phoneNumber: string
}

export type ConversationAppointment = {
  id: string
  startsAt: string
  endsAt: string
  status: AppointmentStatus
  serviceName: string
  staffName: string
}

export type ConversationListItem = {
  id: string
  handoffStatus: HandoffStatus
  flowStep: FlowStep
  lastMessageAt: string | null
  createdAt: string
  customer: ConversationCustomerSummary
  appointment: ConversationAppointment | null
}

export type ConversationMessageItem = {
  id: string
  whatsappMessageId: string
  body: string
  author: MessageAuthor
  direction: MessageDirection
  createdAt: string
}

export type ConversationHandoffResult = {
  id: string
  handoffStatus: HandoffStatus
  flowStep: FlowStep
  lastMessageAt: string | null
}

export type BusinessHourItem = {
  id: string
  weekday: number
  opensAt: string
  closesAt: string
  breakStartsAt: string | null
  breakEndsAt: string | null
}

export type BusinessHourInput = {
  weekday: number
  opensAt: string
  closesAt: string
  breakStartsAt?: string | null
  breakEndsAt?: string | null
}

export type BusinessSettings = {
  id: string
  name: string
  timezone: string
  evolutionInstanceName: string
  isBotActive: boolean
  welcomeMessage: string | null
  bookingConfirmationNote: string | null
  address: string | null
  mapsUrl: string | null
  paymentMethods: string | null
  handoffTimeoutMinutes: number
  cleanupMinutes: number
  hours: BusinessHourItem[]
}

export type UpdateBusinessBody = {
  timezone?: string
  welcomeMessage?: string
  bookingConfirmationNote?: string
  address?: string | null
  mapsUrl?: string | null
  paymentMethods?: string
  cleanupMinutes?: number
  hours?: BusinessHourInput[]
}

export type BusinessClosure = {
  id: string
  date: string
  label: string | null
}

export type CreateClosureBody = {
  date: string
  label?: string
}

export type BotStatusResponse = {
  id: string
  isBotActive: boolean
}

export type UpdateBotBody = {
  isBotActive: boolean
}

export type CatalogItem = {
  id: string
  name: string
  description: string | null
  /** Precio formateado con 2 decimales (ej. `"250.00"`). */
  price: string
  currency: string
  durationMinutes: number
  isAvailable: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export type CreateCatalogItemBody = {
  name: string
  description?: string | null
  /** Number positivo al crear/editar. */
  price: number
  currency?: string
  durationMinutes: number
  isAvailable?: boolean
  sortOrder?: number
}

export type UpdateCatalogItemBody = {
  name?: string
  description?: string | null
  price?: number
  currency?: string
  durationMinutes?: number
  isAvailable?: boolean
  sortOrder?: number
}

export type ImportCatalogBody = {
  items: CreateCatalogItemBody[]
}

export type StaffMember = {
  id: string
  name: string
  isActive: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export type CreateStaffBody = {
  name: string
  isActive?: boolean
  sortOrder?: number
}

export type UpdateStaffBody = {
  name?: string
  isActive?: boolean
  sortOrder?: number
}

export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED'

export type AppointmentStaffSummary = {
  id: string
  name: string
}

export type AppointmentServiceSummary = {
  id: string
  name: string
}

export type AppointmentCustomerSummary = {
  id: string
  name: string | null
  phoneNumber: string
}

export type AppointmentItem = {
  id: string
  startsAt: string
  endsAt: string
  status: AppointmentStatus
  staff: AppointmentStaffSummary
  service: AppointmentServiceSummary
  customer: AppointmentCustomerSummary
}

export type DayAppointments = {
  date: string
  appointments: AppointmentItem[]
}

export type AppointmentBookItem = AppointmentItem & {
  createdAt: string
}

export type AppointmentBookResponse = {
  from: string
  to: string
  appointments: AppointmentBookItem[]
}

export type BillingStatus = 'EXEMPT' | 'ACTIVE' | 'GRACE' | 'SUSPENDED'

export type PaymentMethod = 'SPEI' | 'CASH' | 'DEBIT_CARD' | 'CREDIT_CARD'

export type Payment = {
  id: string
  /** Monto formateado con 2 decimales (ej. `"500.00"`). */
  amount: string
  currency: string
  method: PaymentMethod
  reference: string | null
  /** Fecha de calendario `YYYY-MM-DD`. */
  paidOn: string
  months: number
  periodStart: string
  periodEnd: string
  voidedAt: string | null
  createdAt: string
}

export type OperatorBilling = {
  status: BillingStatus
  billingExempt: boolean
  paidUntil: string | null
  graceEndsAt: string | null
}

export type TransferDetails = {
  beneficiary: string
  bank: string
  clabe: string
}

export type OwnerBilling = {
  status: BillingStatus
  paidUntil: string | null
  graceEndsAt: string | null
  transfer: TransferDetails | null
}

export type CreatePaymentBody = {
  /** Number positivo con máximo 2 decimales. */
  amount: number
  method: PaymentMethod
  reference?: string
  paidOn: string
  months: number
}

export type UpdateSubscriptionBody = {
  billingExempt?: boolean
  paidUntilDate?: string | null
}

export type PaymentMutationResponse = {
  payment: Payment
  billing: OperatorBilling
}

export type ValidationErrorDetails = {
  formErrors?: string[]
  fieldErrors?: Record<string, string[] | undefined>
}

export type ApiError = {
  code: string
  message: string
  details?: ValidationErrorDetails
}

export function isValidationErrorDetails(
  value: unknown,
): value is ValidationErrorDetails {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const record = value as Record<string, unknown>
  if (
    'formErrors' in record &&
    record.formErrors !== undefined &&
    !Array.isArray(record.formErrors)
  ) {
    return false
  }
  if (
    'fieldErrors' in record &&
    record.fieldErrors !== undefined &&
    (typeof record.fieldErrors !== 'object' || record.fieldErrors === null)
  ) {
    return false
  }
  return true
}

export function isApiError(value: unknown): value is ApiError {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const record = value as Record<string, unknown>
  if (typeof record.code !== 'string' || typeof record.message !== 'string') {
    return false
  }
  if (
    'details' in record &&
    record.details !== undefined &&
    !isValidationErrorDetails(record.details)
  ) {
    return false
  }
  return true
}

export function getValidationFieldErrors(
  error: ApiError,
): Record<string, string> {
  if (error.code !== 'VALIDATION_ERROR' || !error.details?.fieldErrors) {
    return {}
  }

  const result: Record<string, string> = {}
  for (const [field, messages] of Object.entries(error.details.fieldErrors)) {
    const first = messages?.[0]
    if (first) {
      result[field] = first
    }
  }
  return result
}

export function isHandoffStatus(value: string): value is HandoffStatus {
  return (
    value === 'BOT_HANDLING' ||
    value === 'HUMAN_HANDLING' ||
    value === 'RESOLVED'
  )
}

export function isMessageAuthor(value: string): value is MessageAuthor {
  return value === 'CUSTOMER' || value === 'BOT' || value === 'HUMAN'
}
