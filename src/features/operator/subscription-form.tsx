import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { ApiRequestError } from '@/api/client'
import { updateOperatorSubscription } from '@/api/operator'
import {
  getValidationFieldErrors,
  type OperatorBilling,
  type UpdateSubscriptionBody,
} from '@/api/types'
import { wallDateKey } from '@/features/agenda/appointment-time'
import {
  billingErrorMessage,
  billingFieldClassName,
  formatPaidOn,
} from '@/features/operator/billing-ui'

type SubscriptionFormProps = {
  businessId: string
  businessName: string
  timezone: string
  billing: OperatorBilling
  operatorKey: string
  onAccessError: (error: unknown) => boolean
  onChanged: () => Promise<void>
}

export function SubscriptionForm({
  businessId,
  businessName,
  timezone,
  billing,
  operatorKey,
  onAccessError,
  onChanged,
}: SubscriptionFormProps) {
  // `null` significa sin editar: se muestra lo que dice el backend.
  const [exemptDraft, setExemptDraft] = useState<boolean | null>(null)
  const [dateDraft, setDateDraft] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const currentDate =
    billing.paidUntil === null ? '' : wallDateKey(billing.paidUntil, timezone)
  const exempt = exemptDraft ?? billing.billingExempt
  const date = dateDraft ?? currentDate
  const exemptChanged = exempt !== billing.billingExempt
  const dateChanged = date !== currentDate

  const updateMutation = useMutation({
    mutationFn: (body: UpdateSubscriptionBody) =>
      updateOperatorSubscription(businessId, body, operatorKey),
    onError: (error: unknown) => {
      if (onAccessError(error)) {
        return
      }
      const fieldError =
        error instanceof ApiRequestError
          ? getValidationFieldErrors(error.error).paidUntilDate
          : undefined
      setFormError(fieldError ?? billingErrorMessage(error))
    },
    onSettled: async (_data, error) => {
      if (onAccessError(error)) {
        return
      }
      await onChanged()
      if (!error) {
        setExemptDraft(null)
        setDateDraft(null)
      }
    },
  })

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body: UpdateSubscriptionBody = {}
    const changes: string[] = []
    if (exemptChanged) {
      body.billingExempt = exempt
      changes.push(exempt ? 'Marcar como exento' : 'Quitar la exención')
    }
    if (dateChanged) {
      body.paidUntilDate = date === '' ? null : date
      changes.push(
        date === ''
          ? 'Quitar la fecha de vigencia'
          : `Pagado hasta el ${formatPaidOn(date)}`,
      )
    }
    if (changes.length === 0) {
      return
    }
    const canSuspend =
      !exempt &&
      (exemptChanged || (dateChanged && (date === '' || date < currentDate)))
    const warning = canSuspend ? '\n\nEl bot puede quedar suspendido.' : ''
    const confirmed = window.confirm(
      `¿Ajustar la vigencia de ${businessName}?\n\n${changes.join('\n')}${warning}`,
    )
    if (!confirmed) {
      return
    }
    setFormError(null)
    updateMutation.mutate(body)
  }

  const saving = updateMutation.isPending

  return (
    <form className="flex flex-col gap-gutter-md" onSubmit={onSubmit}>
      <div>
        <h3 className="font-label text-label-lg">Ajustar vigencia</h3>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Para cortesías y correcciones. No registra un pago.
        </p>
      </div>
      <label className="flex items-center gap-gutter-sm font-body text-body-md">
        <input
          type="checkbox"
          checked={exempt}
          disabled={saving}
          onChange={(event) => setExemptDraft(event.target.checked)}
        />
        Exento de pago
      </label>
      <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-end">
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md">Pagado hasta</span>
          <input
            type="date"
            value={date}
            disabled={saving}
            onChange={(event) => setDateDraft(event.target.value)}
            className={billingFieldClassName}
          />
        </label>
        {date !== '' ? (
          <button
            type="button"
            disabled={saving}
            onClick={() => setDateDraft('')}
            className="w-fit rounded border border-light-outline-variant px-gutter-sm py-gutter-sm font-label text-label-md disabled:opacity-60"
          >
            Quitar fecha
          </button>
        ) : null}
      </div>
      {formError ? (
        <p className="font-body text-body-sm text-destructive" role="alert">
          {formError}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={saving || (!exemptChanged && !dateChanged)}
        className="w-full rounded border border-light-primary px-gutter-md py-gutter-sm font-label text-label-md text-light-primary disabled:opacity-60 sm:w-fit"
      >
        {saving ? 'Guardando…' : 'Guardar vigencia'}
      </button>
    </form>
  )
}
