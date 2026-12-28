import { useState } from 'react'
import { useBilling } from '@/features/billing/use-billing'
import {
  billingStatusClassName,
  billingStatusLabel,
  formatBillingDate,
} from '@/features/operator/billing-ui'

type MyPlanSectionProps = {
  businessName: string
  timezone: string
}

export function MyPlanSection({ businessName, timezone }: MyPlanSectionProps) {
  const billingQuery = useBilling()
  const [copyHint, setCopyHint] = useState<string | null>(null)

  const billing = billingQuery.data
  const transfer = billing?.status === 'EXEMPT' ? null : billing?.transfer

  async function copyClabe(clabe: string) {
    try {
      await navigator.clipboard.writeText(clabe)
      setCopyHint('CLABE copiada.')
    } catch {
      setCopyHint('No se pudo copiar. Selecciona la CLABE y cópiala.')
    }
  }

  return (
    <section className="flex flex-col gap-gutter-md rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <h2 className="font-title text-title-lg text-light-on-surface">
          Mi plan
        </h2>
        <button
          type="button"
          disabled={billingQuery.isFetching}
          onClick={() => {
            void billingQuery.refetch()
          }}
          className="rounded border border-light-outline-variant px-gutter-sm py-gutter-xs font-label text-label-md disabled:opacity-60"
        >
          {billingQuery.isFetching ? 'Actualizando…' : 'Actualizar'}
        </button>
      </div>

      {billingQuery.isPending ? (
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Cargando plan…
        </p>
      ) : null}
      {billingQuery.isError ? (
        <p className="font-body text-body-sm text-light-error" role="alert">
          No se pudo consultar tu plan. Pulsa Actualizar.
        </p>
      ) : null}

      {billing ? (
        <div className="flex flex-col gap-gutter-xs">
          <span className={billingStatusClassName(billing.status)}>
            {billingStatusLabel(billing.status, billing.paidUntil)}
          </span>
          {billing.paidUntil && billing.status !== 'EXEMPT' ? (
            <p className="font-body text-body-md text-light-on-surface">
              {billing.status === 'ACTIVE' ? 'Vence' : 'Venció'} el{' '}
              {formatBillingDate(billing.paidUntil, timezone)}
            </p>
          ) : null}
        </div>
      ) : null}

      {transfer ? (
        <>
          <dl className="grid gap-gutter-sm font-body text-body-md text-light-on-surface sm:grid-cols-2">
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Titular
              </dt>
              <dd>{transfer.beneficiary}</dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Banco
              </dt>
              <dd>{transfer.bank}</dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                CLABE
              </dt>
              <dd className="flex flex-wrap items-center gap-gutter-sm">
                <span className="break-all font-mono">{transfer.clabe}</span>
                <button
                  type="button"
                  onClick={() => {
                    void copyClabe(transfer.clabe)
                  }}
                  className="rounded border border-light-outline-variant px-gutter-sm py-gutter-xs font-label text-label-md"
                >
                  Copiar CLABE
                </button>
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Concepto
              </dt>
              <dd>{businessName}</dd>
            </div>
          </dl>
          {copyHint ? (
            <p className="font-body text-body-sm" role="status">
              {copyHint}
            </p>
          ) : null}
          <p className="font-body text-body-sm text-light-on-surface-variant">
            El pago se refleja cuando lo confirmamos.
          </p>
        </>
      ) : null}
    </section>
  )
}
