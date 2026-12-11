import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ApiRequestError } from '@/api/client'
import { createClosure, deleteClosure, listClosures } from '@/api/closures'
import { queryKeys } from '@/api/query-keys'
import type { BusinessClosure, CreateClosureBody } from '@/api/types'
import { getValidationFieldErrors } from '@/api/types'
import {
  formatDayHeading,
  todayInTimeZone,
} from '@/features/agenda/appointment-time'
import {
  createClosureFormSchema,
  type ClosureFormValues,
} from '@/features/business/closure-schema'
import { cn } from '@/lib/utils'

const fieldClassName =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive'

function toCreateBody(values: ClosureFormValues): CreateClosureBody {
  const label = values.label.trim()
  if (label.length === 0) {
    return { date: values.date }
  }
  return { date: values.date, label }
}

function closureErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return 'No se pudo completar la operación.'
  }
  switch (error.error.code) {
    case 'CLOSURE_DATE_TAKEN':
      return 'Esa fecha ya está cerrada.'
    case 'CLOSURE_NOT_FOUND':
      return 'Ese cierre ya no existe.'
    case 'VALIDATION_ERROR':
      return error.error.message || 'Revisa la fecha y la nota.'
    default:
      return error.error.message || 'Ocurrió un error.'
  }
}

function closureHeading(closure: BusinessClosure, today: string): string {
  const day = formatDayHeading(closure.date, today)
  if (closure.label) {
    return `${day} · ${closure.label}`
  }
  return day
}

type ClosuresSectionProps = {
  timezone: string
}

export function ClosuresSection({ timezone }: ClosuresSectionProps) {
  const queryClient = useQueryClient()
  const today = todayInTimeZone(timezone)
  const schema = useMemo(() => createClosureFormSchema(today), [today])
  const [formError, setFormError] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)

  const closuresQuery = useQuery({
    queryKey: queryKeys.closures.list(),
    queryFn: listClosures,
  })

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ClosureFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { date: today, label: '' },
  })

  const createMutation = useMutation({
    mutationFn: createClosure,
    onSuccess: async () => {
      setFormError(null)
      reset({ date: today, label: '' })
      await queryClient.invalidateQueries({
        queryKey: queryKeys.closures.list(),
      })
    },
    onError: (error: unknown) => {
      if (error instanceof ApiRequestError) {
        const fieldErrors = getValidationFieldErrors(error.error)
        if (fieldErrors.date) {
          setError('date', { message: fieldErrors.date })
        }
        if (fieldErrors.label) {
          setError('label', { message: fieldErrors.label })
        }
      }
      setFormError(closureErrorMessage(error))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteClosure,
    onSuccess: async () => {
      setListError(null)
      await queryClient.invalidateQueries({
        queryKey: queryKeys.closures.list(),
      })
    },
    onError: (error: unknown) => {
      setListError(closureErrorMessage(error))
    },
  })

  function onSubmit(values: ClosureFormValues) {
    setFormError(null)
    createMutation.mutate(toCreateBody(values))
  }

  function handleReopen(closure: BusinessClosure) {
    const heading = closureHeading(closure, today)
    const confirmed = window.confirm(
      `¿Reabrir ${heading}? WhatsApp volverá a ofrecer ese día.`,
    )
    if (!confirmed) {
      return
    }
    setListError(null)
    deleteMutation.mutate(closure.id)
  }

  const closures = closuresQuery.data ?? []
  const saving = isSubmitting || createMutation.isPending

  return (
    <section className="flex flex-col gap-gutter-md">
      <div>
        <h2 className="font-title text-title-lg text-light-on-surface">
          Días festivos
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Cierra una fecha sin cambiar el horario semanal. WhatsApp no ofrece
          ese día. Las citas que ya existan se quedan en la agenda.
        </p>
      </div>

      <form
        onSubmit={(event) => {
          void handleSubmit(onSubmit)(event)
        }}
        className="grid grid-cols-1 items-end gap-gutter-md sm:grid-cols-[auto_1fr_auto]"
      >
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface">
            Fecha
          </span>
          <input
            type="date"
            min={today}
            className={cn(fieldClassName, 'font-mono')}
            aria-invalid={Boolean(errors.date)}
            {...register('date')}
          />
          {errors.date ? (
            <span className="font-body text-body-sm text-light-error">
              {errors.date.message}
            </span>
          ) : null}
        </label>
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface">
            Nota (opcional)
          </span>
          <input
            className={fieldClassName}
            maxLength={80}
            placeholder="Navidad"
            aria-invalid={Boolean(errors.label)}
            {...register('label')}
          />
          {errors.label ? (
            <span className="font-body text-body-sm text-light-error">
              {errors.label.message}
            </span>
          ) : null}
        </label>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center rounded bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60"
        >
          {createMutation.isPending ? 'Cerrando…' : 'Cerrar día'}
        </button>
      </form>

      {formError ? (
        <p
          className="rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container"
          role="alert"
        >
          {formError}
        </p>
      ) : null}

      {closuresQuery.isLoading ? (
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Cargando días cerrados…
        </p>
      ) : null}

      {closuresQuery.isError ? (
        <p className="font-body text-body-sm text-light-error" role="alert">
          {closureErrorMessage(closuresQuery.error)}
        </p>
      ) : null}

      {listError ? (
        <p
          className="rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container"
          role="alert"
        >
          {listError}
        </p>
      ) : null}

      {!closuresQuery.isLoading && !closuresQuery.isError && closures.length === 0 ? (
        <p className="font-body text-body-md text-light-on-surface-variant">
          No hay días cerrados.
        </p>
      ) : null}

      {closures.length > 0 ? (
        <ul className="divide-y divide-light-outline-variant/50 rounded border border-light-outline-variant bg-light-surface-container-lowest">
          {closures.map((closure) => (
            <li
              key={closure.id}
              className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm"
            >
              <p className="font-body text-body-md text-light-on-surface">
                {closureHeading(closure, today)}
              </p>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => handleReopen(closure)}
                className="inline-flex items-center rounded border border-light-outline-variant px-gutter-sm py-gutter-xs font-label text-label-md text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container disabled:opacity-60"
              >
                Reabrir
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
