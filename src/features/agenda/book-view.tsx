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

export function BookView({ timeZone, timeZoneReady, staff }: BookViewProps) {
  const queryClient = useQueryClient()
  const [rangeMode, setRangeMode] = useState<BookRangeMode>('upcoming')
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

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-end justify-between gap-gutter-md">
        <h2
          id="book-heading"
          className="font-title text-title-lg text-light-on-surface"
        >
          {rangeMode === 'recent' ? 'Citas recientes' : 'Próximas citas'}
        </h2>
        <div
          className="flex flex-wrap gap-gutter-xs"
          role="tablist"
          aria-label="Rango del libro"
        >
          <RangeButton
            selected={rangeMode === 'upcoming'}
            onClick={() => {
              setStaffNotice(null)
              setRangeMode('upcoming')
            }}
            label="Próximas"
          />
          <RangeButton
            selected={rangeMode === 'recent'}
            onClick={() => {
              setStaffNotice(null)
              setRangeMode('recent')
            }}
            label="Recientes"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-gutter-md">
        <label className="flex min-w-48 flex-col gap-gutter-xs">
          <span className="font-label text-label-md">Persona</span>
          <select
            className={fieldClassName}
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
        <label className="flex min-w-40 flex-col gap-gutter-xs">
          <span className="font-label text-label-md">Estado</span>
          <select
            className={fieldClassName}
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
        <div className="flex flex-col gap-gutter-lg">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {citaPhrase(appointments.length)} en el rango · {citaPhrase(todayCount)}{' '}
            hoy
          </p>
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

function RangeButton({
  selected,
  onClick,
  label,
}: {
  selected: boolean
  onClick: () => void
  label: string
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={cn(
        'rounded px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-state-change ease-state-change',
        selected
          ? 'bg-light-primary text-light-on-primary'
          : 'bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high',
      )}
    >
      {label}
    </button>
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
  return (
    <li
      className={cn(
        'flex flex-wrap items-start justify-between gap-gutter-md rounded border border-light-outline-variant/70 bg-light-surface-container-lowest px-gutter-md py-gutter-sm',
        cancelled && 'bg-light-surface-container',
      )}
    >
      <div
        className={cn(
          'min-w-0',
          cancelled && 'text-light-outline line-through',
        )}
      >
        <p className="font-label text-label-md text-light-on-surface">
          {formatClock(item.startsAt, timeZone)}
          {' – '}
          {formatClock(item.endsAt, timeZone)}
        </p>
        <p className="font-body text-body-md text-light-on-surface">
          {appointmentCustomerLabel(item.customer)}
        </p>
        <p className="font-mono text-mono-sm text-light-outline">
          {item.customer.phoneNumber}
        </p>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          {item.service.name} · {item.staff.name}
        </p>
        <p className="font-label text-label-sm text-light-outline">
          {appointmentStatusLabel(item.status)}
        </p>
      </div>
      {cancelled ? null : (
        <button
          type="button"
          disabled={cancelling}
          onClick={() => onCancel(item)}
          className="inline-flex items-center rounded border border-light-error/40 px-gutter-sm py-gutter-xs font-label text-label-md text-light-error transition-colors duration-state-change ease-state-change hover:bg-light-error-container disabled:opacity-60"
        >
          Cancelar cita
        </button>
      )}
    </li>
  )
}
