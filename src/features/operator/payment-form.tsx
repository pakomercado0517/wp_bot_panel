import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { ApiRequestError } from '@/api/client'
import { createOperatorPayment } from '@/api/operator'
import { getValidationFieldErrors, type CreatePaymentBody } from '@/api/types'
import { todayInTimeZone } from '@/features/agenda/appointment-time'
import {
  billingErrorMessage,
  billingFieldClassName,
  formatAmount,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
} from '@/features/operator/billing-ui'
import {
  createPaymentFormSchema,
  type PaymentFormValues,
} from '@/features/operator/payment-schema'

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, index) => index + 1)

type PaymentFormProps = {
  businessId: string
  businessName: string
  timezone: string
  billingExempt: boolean
  operatorKey: string
  /** Devuelve `true` si el error ya se resolvió fuera de la sección. */
  onAccessError: (error: unknown) => boolean
  onChanged: () => Promise<void>
}

function toCreateBody(values: PaymentFormValues): CreatePaymentBody {
  const body: CreatePaymentBody = {
    amount: Number(values.amount),
    method: values.method,
    paidOn: values.paidOn,
    months: Number(values.months),
  }
  return values.reference ? { ...body, reference: values.reference } : body
}

function Field({
  label,
  error,
  children,
}: {
  label: string
  error: string | undefined
  children: ReactNode
}) {
  return (
    <label className="flex flex-col gap-gutter-xs">
      <span className="font-label text-label-md">{label}</span>
      {children}
      {error ? (
        <span className="font-body text-body-sm text-destructive">{error}</span>
      ) : null}
    </label>
  )
}

export function PaymentForm({
  businessId,
  businessName,
  timezone,
  billingExempt,
  operatorKey,
  onAccessError,
  onChanged,
}: PaymentFormProps) {
  const today = todayInTimeZone(timezone)
  const schema = useMemo(() => createPaymentFormSchema(today), [today])
  const sending = useRef(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const defaults: PaymentFormValues = {
    amount: '',
    method: 'SPEI',
    reference: '',
    paidOn: today,
    months: '1',
  }
  const {
    register,
    handleSubmit,
    reset,
    setError,
    control,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  })
  const method = useWatch({ control, name: 'method' })

  const createMutation = useMutation({
    mutationFn: (body: CreatePaymentBody) =>
      createOperatorPayment(businessId, body, operatorKey),
    onSuccess: () => {
      reset(defaults)
      setSaved(true)
    },
    onError: (error: unknown) => {
      if (onAccessError(error)) {
        return
      }
      if (!(error instanceof ApiRequestError)) {
        setFormError(
          'No se pudo confirmar el registro. Revisa el historial antes de intentar de nuevo.',
        )
        return
      }
      const fieldErrors = getValidationFieldErrors(error.error)
      for (const field of [
        'amount',
        'method',
        'reference',
        'paidOn',
        'months',
      ] as const) {
        const message = fieldErrors[field]
        if (message) {
          setError(field, { message })
        }
      }
      if (error.error.code === 'PAYMENT_REFERENCE_TAKEN') {
        setError('reference', { message: billingErrorMessage(error) })
        return
      }
      setFormError(billingErrorMessage(error))
    },
    // También tras un fallo: el pago pudo haberse guardado.
    onSettled: async (_data, error) => {
      if (!onAccessError(error)) {
        await onChanged()
      }
      sending.current = false
    },
  })

  function onSubmit(values: PaymentFormValues) {
    if (sending.current) {
      return
    }
    setFormError(null)
    setSaved(false)
    const body = toCreateBody(values)
    const months = body.months === 1 ? '1 mes' : `${body.months} meses`
    const warning = billingExempt
      ? '\n\nEl negocio está exento: al registrar el pago deja de estarlo.'
      : ''
    const confirmed = window.confirm(
      `¿Registrar un pago de ${formatAmount(body.amount, 'MXN')} por ${months} para ${businessName}?${warning}`,
    )
    if (!confirmed) {
      return
    }
    sending.current = true
    createMutation.mutate(body)
  }

  const saving = createMutation.isPending

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void handleSubmit(onSubmit)(event)
      }}
      className="flex flex-col gap-gutter-md"
    >
      <h3 className="font-label text-label-lg">Registrar pago</h3>
      <div className="grid grid-cols-1 items-start gap-gutter-md sm:grid-cols-2">
        <Field label="Monto (MXN)" error={errors.amount?.message}>
          <input
            type="text"
            inputMode="decimal"
            placeholder="500.00"
            className={billingFieldClassName}
            aria-invalid={Boolean(errors.amount)}
            {...register('amount')}
          />
        </Field>
        <Field label="Método" error={errors.method?.message}>
          <select className={billingFieldClassName} {...register('method')}>
            {PAYMENT_METHODS.map((value) => (
              <option key={value} value={value}>
                {PAYMENT_METHOD_LABELS[value]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label={method === 'SPEI' ? 'Referencia' : 'Referencia (opcional)'}
          error={errors.reference?.message}
        >
          <input
            type="text"
            maxLength={60}
            placeholder={
              method === 'SPEI' ? 'Clave de rastreo' : 'Folio o autorización'
            }
            className={billingFieldClassName}
            aria-invalid={Boolean(errors.reference)}
            {...register('reference')}
          />
        </Field>
        <Field label="Fecha de pago" error={errors.paidOn?.message}>
          <input
            type="date"
            max={today}
            className={billingFieldClassName}
            aria-invalid={Boolean(errors.paidOn)}
            {...register('paidOn')}
          />
        </Field>
        <Field label="Meses" error={errors.months?.message}>
          <select className={billingFieldClassName} {...register('months')}>
            {MONTH_OPTIONS.map((value) => (
              <option key={value} value={String(value)}>
                {value}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {formError ? (
        <p className="font-body text-body-sm text-destructive" role="alert">
          {formError}
        </p>
      ) : null}
      {saved ? (
        <p className="font-body text-body-sm text-light-primary" role="status">
          Pago registrado.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={saving}
        className="w-full rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-md text-light-on-primary disabled:opacity-60 sm:w-fit"
      >
        {saving ? 'Guardando…' : 'Registrar pago'}
      </button>
    </form>
  )
}
