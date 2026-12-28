import { ApiRequestError } from '@/api/client'
import type { BillingStatus, PaymentMethod } from '@/api/types'
import { FALLBACK_TIME_ZONE } from '@/features/agenda/appointment-time'
import { getAuthSubmitError } from '@/features/auth/auth-errors'

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'SPEI',
  'CASH',
  'DEBIT_CARD',
  'CREDIT_CARD',
]

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  SPEI: 'Transferencia SPEI',
  CASH: 'Efectivo',
  DEBIT_CARD: 'Tarjeta de débito',
  CREDIT_CARD: 'Tarjeta de crédito',
}

export const billingFieldClassName =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary disabled:opacity-60 aria-invalid:border-destructive'

export function billingStatusLabel(
  status: BillingStatus,
  paidUntil: string | null,
): string {
  switch (status) {
    case 'EXEMPT':
      return 'Exento'
    case 'ACTIVE':
      return 'Al corriente'
    case 'GRACE':
      return 'En gracia'
    case 'SUSPENDED':
      return paidUntil === null ? 'Sin activar' : 'Suspendido'
  }
}

export function billingStatusClassName(status: BillingStatus): string {
  const base = 'w-fit rounded-full px-gutter-sm py-0.5 font-label text-label-md'
  switch (status) {
    case 'EXEMPT':
      return `${base} bg-light-surface-container-high text-light-on-surface-variant`
    case 'ACTIVE':
      return `${base} bg-light-secondary-container text-light-primary`
    case 'GRACE':
      return `${base} bg-light-tertiary/10 text-light-tertiary`
    case 'SUSPENDED':
      return `${base} bg-light-error-container text-light-error`
  }
}

function formatDay(date: Date, timeZone: string): string {
  const options: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }
  try {
    return new Intl.DateTimeFormat('es-MX', { ...options, timeZone }).format(date)
  } catch {
    return new Intl.DateTimeFormat('es-MX', {
      ...options,
      timeZone: FALLBACK_TIME_ZONE,
    }).format(date)
  }
}

/** Instante UTC mostrado como día en la zona del negocio. */
export function formatBillingDate(iso: string, timeZone: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : formatDay(date, timeZone)
}

/** `YYYY-MM-DD` es un día de calendario: no se convierte de zona. */
export function formatPaidOn(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00Z`)
  return Number.isNaN(date.getTime()) ? isoDate : formatDay(date, 'UTC')
}

export function formatAmount(amount: string | number, currency: string): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency,
  }).format(Number(amount))
}

export function billingErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return getAuthSubmitError(error)
  }
  switch (error.error.code) {
    case 'PAYMENT_REFERENCE_TAKEN':
      return 'Esa referencia ya está registrada'
    case 'PAYMENT_NOT_VOIDABLE':
      return 'Anula primero el pago más reciente o ajusta la vigencia'
    case 'PAYMENT_NOT_FOUND':
      return 'Ese pago ya no existe. Revisa el historial actualizado.'
    case 'PAYMENT_ALREADY_VOIDED':
      return 'Ese pago ya estaba anulado. Revisa el historial actualizado.'
    default:
      return getAuthSubmitError(error)
  }
}
