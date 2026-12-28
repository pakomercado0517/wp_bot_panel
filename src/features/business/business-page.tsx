import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm, useFieldArray, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ApiRequestError } from '@/api/client'
import { getBusiness, updateBusiness } from '@/api/business'
import { queryKeys } from '@/api/query-keys'
import type {
  BusinessHourInput,
  BusinessSettings,
  UpdateBusinessBody,
} from '@/api/types'
import { getValidationFieldErrors } from '@/api/types'
import { BotOffTemplateNotice } from '@/components/bot-off-template-notice'
import { EmailChangeSection } from '@/features/business/email-change-section'
import { ClosuresSection } from '@/features/business/closures-section'
import { HoursCsvImport } from '@/features/business/hours-csv-import'
import {
  businessFormSchema,
  defaultHoursForm,
  WEEKDAY_LABELS,
  type BusinessFormValues,
} from '@/features/business/business-schema'
import { MyPlanSection } from '@/features/billing/my-plan-section'
import { useBilling } from '@/features/billing/use-billing'
import { cn } from '@/lib/utils'

const fieldClassName =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive'

function toFormValues(data: BusinessSettings): BusinessFormValues {
  const hours = defaultHoursForm().map((day) => {
    const match = data.hours.find((h) => h.weekday === day.weekday)
    if (!match) {
      return day
    }
    const hasBreak =
      match.breakStartsAt !== null && match.breakEndsAt !== null
    return {
      weekday: day.weekday,
      enabled: true,
      opensAt: match.opensAt,
      closesAt: match.closesAt,
      breakEnabled: hasBreak,
      breakStartsAt: match.breakStartsAt ?? day.breakStartsAt,
      breakEndsAt: match.breakEndsAt ?? day.breakEndsAt,
    }
  })

  return {
    timezone: data.timezone,
    welcomeMessage: data.welcomeMessage ?? '',
    bookingConfirmationNote: data.bookingConfirmationNote ?? '',
    address: data.address ?? '',
    mapsUrl: data.mapsUrl ?? '',
    paymentMethods: data.paymentMethods ?? '',
    cleanupMinutes: data.cleanupMinutes ?? 0,
    hours,
  }
}

function toUpdateBody(
  values: BusinessFormValues,
  current: BusinessSettings | undefined,
): UpdateBusinessBody {
  const body: UpdateBusinessBody = {
    cleanupMinutes: values.cleanupMinutes,
    hours: values.hours.filter((h) => h.enabled).map((hour) => {
      const row: BusinessHourInput = {
        weekday: hour.weekday,
        opensAt: hour.opensAt,
        closesAt: hour.closesAt,
      }
      if (hour.breakEnabled) {
        row.breakStartsAt = hour.breakStartsAt
        row.breakEndsAt = hour.breakEndsAt
      }
      return row
    }),
  }

  const trimmedTimezone = values.timezone.trim()
  if (trimmedTimezone.length > 0 && trimmedTimezone !== current?.timezone) {
    body.timezone = trimmedTimezone
  }

  const textFields = [
    'welcomeMessage',
    'bookingConfirmationNote',
    'address',
    'mapsUrl',
    'paymentMethods',
  ] as const

  for (const field of textFields) {
    const trimmed = values[field].trim()
    if (trimmed.length > 0) {
      body[field] = trimmed
    } else if (current?.[field]?.trim()) {
      body[field] = ''
    }
  }

  return body
}

function submitErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return 'No se pudo guardar. Intenta de nuevo.'
  }
  switch (error.error.code) {
    case 'VALIDATION_ERROR':
      return error.error.message || 'Revisa los datos del formulario.'
    case 'BUSINESS_NOT_FOUND':
      return 'No se encontró el negocio.'
    default:
      return error.error.message || 'Ocurrió un error al guardar.'
  }
}

export function BusinessPage() {
  const queryClient = useQueryClient()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saveHint, setSaveHint] = useState(false)
  const suspended = useBilling().data?.status === 'SUSPENDED'

  const businessQuery = useQuery({
    queryKey: queryKeys.business.detail(),
    queryFn: getBusiness,
  })

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<BusinessFormValues>({
    resolver: zodResolver(businessFormSchema),
    defaultValues: {
      timezone: '',
      welcomeMessage: '',
      bookingConfirmationNote: '',
      address: '',
      mapsUrl: '',
      paymentMethods: '',
      cleanupMinutes: 0,
      hours: defaultHoursForm(),
    },
  })

  const { fields } = useFieldArray({ control, name: 'hours' })
  const hoursWatch = useWatch({ control, name: 'hours' })

  useEffect(() => {
    if (businessQuery.data) {
      reset(toFormValues(businessQuery.data))
    }
  }, [businessQuery.data, reset])

  const saveMutation = useMutation({
    mutationFn: (values: BusinessFormValues) =>
      updateBusiness(toUpdateBody(values, businessQuery.data)),
    onSuccess: (data) => {
      setSubmitError(null)
      queryClient.setQueryData(queryKeys.business.detail(), data)
      reset(toFormValues(data))
      setSaveHint(true)
      window.setTimeout(() => setSaveHint(false), 2000)
    },
    onError: (error: unknown) => {
      let hoursFieldError: string | null = null
      if (error instanceof ApiRequestError) {
        const fieldErrors = getValidationFieldErrors(error.error)
        for (const [field, message] of Object.entries(fieldErrors)) {
          if (
            field === 'timezone' ||
            field === 'welcomeMessage' ||
            field === 'bookingConfirmationNote' ||
            field === 'address' ||
            field === 'mapsUrl' ||
            field === 'paymentMethods' ||
            field === 'cleanupMinutes'
          ) {
            setError(field, { message })
          } else if (field === 'hours') {
            hoursFieldError = message
          }
        }
      }
      setSubmitError(hoursFieldError ?? submitErrorMessage(error))
    },
  })

  function onSubmit(values: BusinessFormValues) {
    setSubmitError(null)
    saveMutation.mutate(values)
  }

  if (businessQuery.isLoading) {
    return (
      <main className="flex min-h-0 flex-1 items-center justify-center overflow-hidden px-gutter-lg py-gutter-xl">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Cargando negocio…
        </p>
      </main>
    )
  }

  if (businessQuery.isError || !businessQuery.data) {
    return (
      <main className="flex min-h-0 flex-1 items-center justify-center overflow-hidden px-gutter-lg py-gutter-xl">
        <p className="font-body text-body-md text-light-error">
          {businessQuery.error instanceof ApiRequestError
            ? businessQuery.error.error.message
            : 'No se pudo cargar el negocio.'}
        </p>
      </main>
    )
  }

  const business = businessQuery.data

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <header className="shrink-0 border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md">
        <h1 className="font-headline text-headline-sm text-light-on-surface">
          Negocio
        </h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          {business.name} · {business.timezone}
        </p>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-gutter-lg py-gutter-lg">
        <div className="mx-auto flex max-w-3xl flex-col gap-gutter-lg">
        {business.isBotActive === false ? <BotOffTemplateNotice /> : null}
        <MyPlanSection
          businessName={business.name}
          timezone={business.timezone}
        />
        <form
          onSubmit={(event) => {
            void handleSubmit(onSubmit)(event)
          }}
          className="flex flex-col gap-gutter-lg"
        >
          <section className="flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-lg text-light-on-surface">
              Datos generales
            </h2>
            <dl className="grid gap-gutter-sm font-body text-body-sm text-light-on-surface-variant sm:grid-cols-2">
              <div>
                <dt className="font-label text-label-sm">Instancia Evolution</dt>
                <dd className="font-mono text-mono-sm text-light-on-surface">
                  {business.evolutionInstanceName}
                </dd>
              </div>
              <div>
                <dt className="font-label text-label-sm">
                  Timeout de handoff
                </dt>
                <dd className="text-light-on-surface">
                  {business.handoffTimeoutMinutes} min
                </dd>
              </div>
              <div>
                <dt className="font-label text-label-sm">Bot</dt>
                <dd className="text-light-on-surface">
                  {!business.isBotActive
                    ? 'Apagado'
                    : suspended
                      ? 'Suspendido por pago'
                      : 'Activo'}
                </dd>
              </div>
            </dl>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Zona horaria (IANA)
              </span>
              <input
                className={cn(fieldClassName, 'font-mono')}
                placeholder="America/Mexico_City"
                aria-invalid={Boolean(errors.timezone)}
                {...register('timezone')}
              />
              {errors.timezone ? (
                <span className="font-body text-body-sm text-light-error">
                  {errors.timezone.message}
                </span>
              ) : null}
            </label>
          </section>

          <section className="flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-lg text-light-on-surface">
              Textos al cliente
            </h2>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Mensaje de bienvenida
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Solo el saludo. El bot añade las opciones y avisa que, por ahora,
                solo entiende números.
              </span>
              <textarea
                rows={3}
                maxLength={240}
                className={fieldClassName}
                aria-invalid={Boolean(errors.welcomeMessage)}
                {...register('welcomeMessage')}
              />
              {errors.welcomeMessage ? (
                <span className="font-body text-body-sm text-light-error">
                  {errors.welcomeMessage.message}
                </span>
              ) : null}
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Nota al confirmar la cita
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Texto breve después de los datos de la cita. Déjalo vacío si no
                quieres agregar nada.
              </span>
              <textarea
                rows={2}
                maxLength={160}
                className={fieldClassName}
                aria-invalid={Boolean(errors.bookingConfirmationNote)}
                {...register('bookingConfirmationNote')}
              />
              {errors.bookingConfirmationNote ? (
                <span className="font-body text-body-sm text-light-error">
                  {errors.bookingConfirmationNote.message}
                </span>
              ) : null}
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Dirección
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                La línea que ve el cliente en WhatsApp.
              </span>
              <input
                className={fieldClassName}
                aria-invalid={Boolean(errors.address)}
                {...register('address')}
              />
              {errors.address ? (
                <span className="font-body text-body-sm text-light-error">
                  {errors.address.message}
                </span>
              ) : null}
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                URL de Maps
              </span>
              <input
                type="url"
                className={fieldClassName}
                aria-invalid={Boolean(errors.mapsUrl)}
                {...register('mapsUrl')}
              />
              {errors.mapsUrl ? (
                <span className="font-body text-body-sm text-light-error">
                  {errors.mapsUrl.message}
                </span>
              ) : null}
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Métodos de pago
              </span>
              <textarea
                rows={2}
                className={fieldClassName}
                aria-invalid={Boolean(errors.paymentMethods)}
                {...register('paymentMethods')}
              />
              {errors.paymentMethods ? (
                <span className="font-body text-body-sm text-light-error">
                  {errors.paymentMethods.message}
                </span>
              ) : null}
            </label>
          </section>

          <section className="flex flex-col gap-gutter-md">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">
                Horarios
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Al guardar se reemplaza el horario completo. Desmarca un día
                para cerrarlo. La hora de comida es del negocio: WhatsApp no
                ofrece citas en ese tramo.
              </p>
            </div>

            <label className="flex max-w-xs flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Margen entre citas (minutos)
              </span>
              <input
                type="number"
                min={0}
                max={120}
                step={1}
                inputMode="numeric"
                className={cn(fieldClassName, 'font-mono')}
                aria-invalid={Boolean(errors.cleanupMinutes)}
                {...register('cleanupMinutes', { valueAsNumber: true })}
              />
              <span className="font-body text-body-sm text-light-on-surface-variant">
                El mismo número aplica a todos los servicios. 0 no agrega
                tiempo. El menú de WhatsApp sigue mostrando solo la duración
                del servicio.
              </span>
              {errors.cleanupMinutes ? (
                <span className="font-body text-body-sm text-light-error">
                  {errors.cleanupMinutes.message}
                </span>
              ) : null}
            </label>

            <HoursCsvImport
              formIsDirty={isDirty}
              onImported={(data) => {
                reset(toFormValues(data))
              }}
            />

            <ul className="flex flex-col gap-gutter-sm">
              {fields.map((field, index) => {
                const label =
                  WEEKDAY_LABELS.find((d) => d.weekday === field.weekday)
                    ?.label ?? `Día ${field.weekday}`
                const day = hoursWatch?.[index]
                const dayEnabled = day?.enabled ?? false
                const breakEnabled = day?.breakEnabled ?? false
                return (
                  <li
                    key={field.id}
                    className="flex flex-col gap-gutter-sm rounded border border-light-outline-variant/70 bg-light-surface-container-lowest px-gutter-md py-gutter-sm"
                  >
                    <div className="grid grid-cols-[auto_1fr] items-center gap-gutter-md sm:grid-cols-[140px_1fr_1fr]">
                      <label className="inline-flex items-center gap-gutter-sm">
                        <input
                          type="checkbox"
                          className="size-4 accent-light-primary"
                          {...register(`hours.${index}.enabled`)}
                        />
                        <span className="font-label text-label-md text-light-on-surface">
                          {label}
                        </span>
                      </label>
                      <input
                        type="hidden"
                        {...register(`hours.${index}.weekday`, {
                          valueAsNumber: true,
                        })}
                      />
                      <label className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Abre
                        </span>
                        <input
                          className={cn(fieldClassName, 'font-mono')}
                          aria-invalid={Boolean(
                            errors.hours?.[index]?.opensAt,
                          )}
                          {...register(`hours.${index}.opensAt`)}
                        />
                        {errors.hours?.[index]?.opensAt ? (
                          <span className="font-body text-body-sm text-light-error">
                            {errors.hours[index].opensAt.message}
                          </span>
                        ) : null}
                      </label>
                      <label className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Cierra
                        </span>
                        <input
                          className={cn(fieldClassName, 'font-mono')}
                          aria-invalid={Boolean(
                            errors.hours?.[index]?.closesAt,
                          )}
                          {...register(`hours.${index}.closesAt`)}
                        />
                        {errors.hours?.[index]?.closesAt ? (
                          <span className="font-body text-body-sm text-light-error">
                            {errors.hours[index].closesAt.message}
                          </span>
                        ) : null}
                      </label>
                    </div>
                    {dayEnabled ? (
                      <div className="flex flex-col gap-gutter-sm border-t border-light-outline-variant/50 pt-gutter-sm sm:pl-[calc(140px+var(--spacing-gutter-md))]">
                        <label className="inline-flex items-center gap-gutter-sm">
                          <input
                            type="checkbox"
                            className="size-4 accent-light-primary"
                            {...register(`hours.${index}.breakEnabled`)}
                          />
                          <span className="font-label text-label-md text-light-on-surface">
                            Hora de comida
                          </span>
                        </label>
                        {breakEnabled ? (
                          <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                            <label className="flex flex-col gap-gutter-xs">
                              <span className="font-label text-label-sm text-light-on-surface-variant">
                                Empieza
                              </span>
                              <input
                                className={cn(fieldClassName, 'font-mono')}
                                aria-invalid={Boolean(
                                  errors.hours?.[index]?.breakStartsAt,
                                )}
                                {...register(`hours.${index}.breakStartsAt`)}
                              />
                              {errors.hours?.[index]?.breakStartsAt ? (
                                <span className="font-body text-body-sm text-light-error">
                                  {errors.hours[index].breakStartsAt.message}
                                </span>
                              ) : null}
                            </label>
                            <label className="flex flex-col gap-gutter-xs">
                              <span className="font-label text-label-sm text-light-on-surface-variant">
                                Termina
                              </span>
                              <input
                                className={cn(fieldClassName, 'font-mono')}
                                aria-invalid={Boolean(
                                  errors.hours?.[index]?.breakEndsAt,
                                )}
                                {...register(`hours.${index}.breakEndsAt`)}
                              />
                              {errors.hours?.[index]?.breakEndsAt ? (
                                <span className="font-body text-body-sm text-light-error">
                                  {errors.hours[index].breakEndsAt.message}
                                </span>
                              ) : null}
                            </label>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </section>

          {submitError ? (
            <p
              className="rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container"
              role="alert"
            >
              {submitError}
            </p>
          ) : null}

          {saveHint ? (
            <p
              className="rounded border border-success/30 bg-success-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-success-container"
              role="status"
            >
              Cambios guardados.
            </p>
          ) : null}

          <div className="flex items-center gap-gutter-md">
            <button
              type="submit"
              disabled={isSubmitting || saveMutation.isPending || !isDirty}
              className="inline-flex items-center rounded bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60"
            >
              {saveMutation.isPending ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </div>
        </form>
        <ClosuresSection timezone={business.timezone} />
        <EmailChangeSection />
        </div>
      </main>
    </div>
  )
}
