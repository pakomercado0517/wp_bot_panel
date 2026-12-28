import { useQuery } from '@tanstack/react-query'
import { getBusiness } from '@/api/business'
import { queryKeys } from '@/api/query-keys'
import type { OwnerBilling } from '@/api/types'
import {
  inclusiveDayCount,
  todayInTimeZone,
  wallDateKey,
} from '@/features/agenda/appointment-time'
import { useBilling } from '@/features/billing/use-billing'
import { formatBillingDate } from '@/features/operator/billing-ui'
import { cn } from '@/lib/utils'

const NOTICE_DAYS = 5

function bannerText(billing: OwnerBilling, timeZone: string): string | null {
  const { status, paidUntil, graceEndsAt } = billing
  if (status === 'SUSPENDED') {
    return paidUntil === null
      ? 'Activa tu cuenta: el bot empezará a contestar cuando registremos tu primer pago.'
      : 'Tu bot está suspendido por falta de pago. Tus clientes no reciben respuesta.'
  }
  if (status === 'EXEMPT' || paidUntil === null) {
    return null
  }
  const due = formatBillingDate(paidUntil, timeZone)
  if (status === 'GRACE') {
    return graceEndsAt === null
      ? null
      : `Tu plan venció el ${due}. El bot se detendrá el ${formatBillingDate(graceEndsAt, timeZone)}.`
  }
  const daysLeft =
    inclusiveDayCount(
      todayInTimeZone(timeZone),
      wallDateKey(paidUntil, timeZone),
    ) - 1
  return daysLeft <= NOTICE_DAYS
    ? `Tu plan vence el ${due}. Haz tu transferencia para no detener el bot.`
    : null
}

export function BillingBanner() {
  const businessQuery = useQuery({
    queryKey: queryKeys.business.detail(),
    queryFn: getBusiness,
  })
  const billingQuery = useBilling()

  const business = businessQuery.data
  const billing = billingQuery.data
  if (!business || !billing) {
    return null
  }

  const text = bannerText(billing, business.timezone)
  if (text === null) {
    return null
  }

  return (
    <div
      role="status"
      className={cn(
        'flex shrink-0 border-b border-light-outline-variant/60 px-gutter-md py-gutter-sm md:px-gutter-lg',
        billing.status === 'SUSPENDED'
          ? 'bg-light-error-container text-light-on-error-container'
          : 'bg-warning-container text-on-warning-container',
      )}
    >
      <p className="font-body text-body-sm">{text}</p>
    </div>
  )
}
