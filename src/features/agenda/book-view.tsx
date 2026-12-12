import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listAppointmentBook } from '@/api/appointments'
import { ApiRequestError } from '@/api/client'
import { queryKeys } from '@/api/query-keys'
import type { AppointmentBookItem, AppointmentStatus, StaffMember } from '@/api/types'
import {
  formatAppointmentWhen,
  formatClock,
  formatDayHeading,
  groupByWallDate,
  isBookRangeAllowed,
  MAX_BOOK_RANGE_DAYS,
  recentBookRange,
  todayInTimeZone,
  upcomingBookRange,
  wallDateKey,
} from '@/features/agenda/appointment-time'
import {
  appointmentCustomerLabel,
  appointmentStatusLabel,
  cancelAppointmentMessage,
} from '@/features/agenda/appointment-labels'
import {
  cancelErrorMessage,
  useCancelAppointment,
} from '@/features/agenda/use-cancel-appointment'
import { cn } from '@/lib/utils'

const POLL_MS = 30_000

const fieldClassName =
  'rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change focus:border-light-primary focus:ring-1 focus:ring-light-primary'

type BookRangeMode = 'upcoming' | 'recent'
type StatusFilter = '' | AppointmentStatus

function isStatusFilter(value: string): value is StatusFilter {
  return (
    value === '' ||
    value === 'PENDING' ||
    value === 'CONFIRMED' ||
    value === 'CANCELLED'
  )
}

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'PENDING', label: 'Pendiente' },
  { value: 'CONFIRMED', label: 'Confirmada' },
  { value: 'CANCELLED', label: 'Cancelada' },
]

type BookViewProps = {
  timeZone: string
  timeZoneReady: boolean
  staff: StaffMember[]
  rangeMode: BookRangeMode
}

function statusBadgeClass(status: AppointmentStatus): string {
  if (status === 'CONFIRMED') {
    return 'bg-success-container text-on-success-container'
  }
  if (status === 'PENDING') {
    return 'bg-warning-container text-on-warning-container'
  }
  return 'bg-light-surface-container-high text-light-on-surface-variant'
}

function isRateLimitedError(error: unknown): boolean {
  return (
    error instanceof ApiRequestError &&
    (error.status === 429 || error.error.code === 'RATE_LIMITED')
  )
}

function bookErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return 'No se pudieron cargar las reservaciones. Pulsa Actualizar para reintentar.'
  }
  if (error.error.code === 'VALIDATION_ERROR') {
    return 'El rango no es válido.'
  }
  if (error.error.code === 'STAFF_NOT_FOUND') {
    return 'Esa persona ya no está. Se quitó el filtro.'
  }
  if (error.error.code === 'RATE_LIMITED') {
    return error.error.message || 'Demasiadas consultas. Espera un momento.'
  }
  if (error.status >= 500) {
    return 'No se pudieron cargar las reservaciones. Pulsa Actualizar para reintentar.'
  }
  return 'No se pudieron cargar las reservaciones. Pulsa Actualizar para reintentar.'
}

function citaPhrase(count: number): string {
  return count === 1 ? '1 cita' : `${count} citas`
}

export function BookView({
  timeZone,
  timeZoneReady,
  staff,
  rangeMode,
}: BookViewProps) {
  const queryClient = useQueryClient()
  const [staffId, setStaffId] = useState('')
  const [status, setStatus] = useState<StatusFilter>('')
  const [staffNotice, setStaffNotice] = useState<string | null>(null)
  const cancelMutation = useCancelAppointment()

  const today = timeZoneReady ? todayInTimeZone(timeZone) : ''
  const range = timeZoneReady
    ? rangeMode === 'recent'
      ? recentBookRange(timeZone)
      : upcomingBookRange(timeZone)
    : null
  const rangeAllowed = range
    ? isBookRangeAllowed(range.from, range.to)
    : false

  const bookQuery = useQuery({
    queryKey: queryKeys.appointments.book(
      range?.from ?? '',
      range?.to ?? '',
      staffId,
      status,
    ),
    queryFn: () =>
      listAppointmentBook({
        from: range?.from ?? '',
        to: range?.to ?? '',
        staffId: staffId || undefined,
        status: status || undefined,
      }),
    enabled: timeZoneReady && rangeAllowed && range !== null,
    refetchInterval: (query) =>
      isRateLimitedError(query.state.error) ? false : POLL_MS,
  })

  const staffMissing =
    bookQuery.error instanceof ApiRequestError &&
    bookQuery.error.error.code === 'STAFF_NOT_FOUND' &&
    staffId !== ''

  if (staffMissing) {
    setStaffId('')
    setStaffNotice('Esa persona ya no está. Se quitó el filtro.')
    void queryClient.invalidateQueries({ queryKey: queryKeys.staff.list() })
  }

  function handleCancel(item: AppointmentBookItem) {
    const customer = appointmentCustomerLabel(item.customer)
    const when = formatAppointmentWhen(item.startsAt, timeZone)
    const confirmed = window.confirm(cancelAppointmentMessage(customer, when))
    if (!confirmed) {
      return
    }
    cancelMutation.mutate(item.id)
  }

  const appointments = bookQuery.data?.appointments ?? []
  const groups = groupByWallDate(appointments, timeZone)
  const todayCount = appointments.filter(
    (item) => wallDateKey(item.startsAt, timeZone) === today,
  ).length

  const summary = `${citaPhrase(appointments.length)} en el rango · ${citaPhrase(todayCount)} hoy`

  return (
    <div className="flex flex-col gap-gutter-md">
      {bookQuery.isSuccess ? (
        <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
          {summary}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-gutter-sm md:gap-gutter-md lg:grid-cols-[220px_220px]">
        <label className="flex min-w-0 flex-col gap-1 md:gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface md:text-label-md">
            Persona
          </span>
          <select
            className={cn(fieldClassName, 'w-full')}
            value={staffId}
            onChange={(event) => {
              setStaffNotice(null)
              setStaffId(event.target.value)
            }}
          >
            <option value="">Todas</option>
            {staff.map((person) => (
              <option key={person.id} value={person.id}>
                {person.isActive ? person.name : `${person.name} (inactivo)`}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-1 md:gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface md:text-label-md">
            Estado
          </span>
          <select
            className={cn(fieldClassName, 'w-full')}
            value={status}
            onChange={(event) => {
              const value = event.target.value
              if (isStatusFilter(value)) {
                setStaffNotice(null)
                setStatus(value)
              }
            }}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value || 'all'} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {staffNotice ? (
        <p
          className="rounded border border-light-outline-variant bg-light-surface-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface"
          role="status"
        >
          {staffNotice}
        </p>
      ) : null}

      {cancelMutation.isError ? (
        <p
          className="rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container"
          role="alert"
        >
          {cancelErrorMessage(cancelMutation.error)}
        </p>
      ) : null}

      {!timeZoneReady ? (
        <p className="font-body text-body-md text-light-on-surface-variant">
          Cargando reservaciones…
        </p>
      ) : !rangeAllowed ? (
        <p
          className="rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container"
          role="alert"
        >
          El máximo es {MAX_BOOK_RANGE_DAYS} días.
        </p>
      ) : bookQuery.isError ? (
        <p
          className="rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container"
          role="alert"
        >
          {bookErrorMessage(bookQuery.error)}
        </p>
      ) : bookQuery.isLoading ? (
        <p className="font-body text-body-md text-light-on-surface-variant">
          Cargando reservaciones…
        </p>
      ) : appointments.length === 0 ? (
        <p className="font-body text-body-md text-light-on-surface-variant">
          No hay reservaciones en este rango.
        </p>
      ) : (
        <div className="flex flex-col gap-gutter-md">
          {groups.map((group) => (
            <section key={group.date || 'sin-fecha'} className="flex flex-col gap-gutter-sm">
              <h3 className="font-title text-title-md text-light-on-surface">
                {group.date ? formatDayHeading(group.date, today) : 'Sin fecha'}
              </h3>
              <ul className="flex flex-col gap-gutter-sm">
                {group.items.map((item) => (
                  <BookRow
                    key={item.id}
                    item={item}
                    timeZone={timeZone}
                    cancelling={cancelMutation.isPending}
                    onCancel={handleCancel}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

function BookRow({
  item,
  timeZone,
  cancelling,
  onCancel,
}: {
  item: AppointmentBookItem
  timeZone: string
  cancelling: boolean
  onCancel: (item: AppointmentBookItem) => void
}) {
  const cancelled = item.status === 'CANCELLED'
  const timeLabel = `${formatClock(item.startsAt, timeZone)} – ${formatClock(item.endsAt, timeZone)}`
  return (
    <li
      className={cn(
        'flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md md:flex-row md:items-center md:justify-between md:gap-gutter-md lg:gap-gutter-lg lg:p-gutter-lg',
        cancelled && 'bg-light-surface-container',
      )}
    >
      <div className="flex min-w-0 flex-col gap-gutter-sm md:flex-row md:items-start md:gap-gutter-md lg:gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-sm md:w-28 md:shrink-0 md:flex-col md:items-start md:gap-gutter-xs lg:w-32">
          <span
            className={cn(
              'font-mono text-mono-sm text-light-on-surface tabular-nums',
              cancelled && 'text-light-outline line-through',
            )}
          >
            {timeLabel}
          </span>
          <span
            className={cn(
              'inline-flex items-center self-start rounded-full px-2 py-0.5 font-label text-label-sm whitespace-nowrap md:px-gutter-sm',
              statusBadgeClass(item.status),
            )}
          >
            {appointmentStatusLabel(item.status)}
          </span>
        </div>
        <div
          className={cn(
            'flex min-w-0 flex-col gap-0.5',
            cancelled && 'text-light-outline line-through',
          )}
        >
          <span className="font-title text-title-md text-light-on-surface">
            {appointmentCustomerLabel(item.customer)}
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {item.customer.phoneNumber}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {item.service.name} · {item.staff.name}
          </span>
        </div>
      </div>
      {cancelled ? null : (
        <button
          type="button"
          disabled={cancelling}
          onClick={() => onCancel(item)}
          className="w-full shrink-0 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-label text-label-md whitespace-nowrap text-light-error transition-colors duration-state-change ease-state-change hover:bg-light-error-container/40 disabled:opacity-60 md:w-auto md:px-gutter-sm lg:px-gutter-md"
        >
          Cancelar cita
        </button>
      )}
    </li>
  )
}
