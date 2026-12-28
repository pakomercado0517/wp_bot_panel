import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router'
import { ApiRequestError } from '@/api/client'
import { getOperatorBilling, listOperatorPayments } from '@/api/operator'
import { queryKeys } from '@/api/query-keys'
import {
  billingErrorMessage,
  billingStatusClassName,
  billingStatusLabel,
  formatBillingDate,
} from '@/features/operator/billing-ui'
import { PaymentForm } from '@/features/operator/payment-form'
import { PaymentHistory } from '@/features/operator/payment-history'
import { SubscriptionForm } from '@/features/operator/subscription-form'
import { paths } from '@/routes/paths'

type BillingSectionProps = {
  businessId: string
  businessName: string
  timezone: string
  operatorKey: string
  onOperatorUnauthorized: () => void
}

export function BillingSection({
  businessId,
  businessName,
  timezone,
  operatorKey,
  onOperatorUnauthorized,
}: BillingSectionProps) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const billingQuery = useQuery({
    queryKey: queryKeys.operator.billing(businessId),
    queryFn: () => getOperatorBilling(businessId, operatorKey),
    retry: false,
  })
  const paymentsQuery = useQuery({
    queryKey: queryKeys.operator.payments(businessId),
    queryFn: () => listOperatorPayments(businessId, operatorKey),
    retry: false,
  })

  const onAccessError = useCallback(
    (error: unknown): boolean => {
      if (!(error instanceof ApiRequestError)) {
        return false
      }
      if (error.error.code === 'OPERATOR_UNAUTHORIZED') {
        onOperatorUnauthorized()
        return true
      }
      if (error.error.code === 'BUSINESS_NOT_FOUND') {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.operator.businesses(),
        })
        void navigate(paths.operator)
        return true
      }
      return false
    },
    [navigate, onOperatorUnauthorized, queryClient],
  )

  const queryError = billingQuery.error ?? paymentsQuery.error

  useEffect(() => {
    onAccessError(queryError)
  }, [onAccessError, queryError])

  async function onChanged() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: queryKeys.operator.billing(businessId),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.operator.payments(businessId),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.operator.businesses(),
      }),
    ])
  }

  const billing = billingQuery.data
  const refreshing = billingQuery.isFetching || paymentsQuery.isFetching

  return (
    <section className="flex flex-col gap-gutter-lg rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <h2 className="font-title text-title-md">Pagos</h2>
        <button
          type="button"
          disabled={refreshing}
          onClick={() => {
            void billingQuery.refetch()
            void paymentsQuery.refetch()
          }}
          className="rounded border border-light-outline-variant px-gutter-sm py-gutter-xs font-label text-label-md disabled:opacity-60"
        >
          {refreshing ? 'Actualizando…' : 'Actualizar'}
        </button>
      </div>

      {queryError ? (
        <p className="font-body text-body-sm text-destructive" role="alert">
          {billingErrorMessage(queryError)}
        </p>
      ) : null}
      {billingQuery.isPending ? (
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Cargando vigencia…
        </p>
      ) : null}

      {billing ? (
        <>
          <div className="flex flex-col gap-gutter-xs">
            <span className={billingStatusClassName(billing.status)}>
              {billingStatusLabel(billing.status, billing.paidUntil)}
            </span>
            {billing.paidUntil ? (
              <p className="font-body text-body-md">
                Vence: {formatBillingDate(billing.paidUntil, timezone)}
              </p>
            ) : null}
            {billing.graceEndsAt ? (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Fin de gracia:{' '}
                {formatBillingDate(billing.graceEndsAt, timezone)}
              </p>
            ) : null}
          </div>

          <PaymentForm
            businessId={businessId}
            businessName={businessName}
            timezone={timezone}
            billingExempt={billing.billingExempt}
            operatorKey={operatorKey}
            onAccessError={onAccessError}
            onChanged={onChanged}
          />

          {paymentsQuery.data ? (
            <PaymentHistory
              businessId={businessId}
              businessName={businessName}
              timezone={timezone}
              paidUntil={billing.paidUntil}
              payments={paymentsQuery.data}
              operatorKey={operatorKey}
              onAccessError={onAccessError}
              onChanged={onChanged}
            />
          ) : null}

          <SubscriptionForm
            businessId={businessId}
            businessName={businessName}
            timezone={timezone}
            billing={billing}
            operatorKey={operatorKey}
            onAccessError={onAccessError}
            onChanged={onChanged}
          />
        </>
      ) : null}
    </section>
  )
}
