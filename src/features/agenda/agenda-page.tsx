import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { listAppointments } from '@/api/appointments'
import { getBusiness } from '@/api/business'
import { ApiRequestError } from '@/api/client'
import { queryKeys } from '@/api/query-keys'
import { createStaff, deleteStaff, listStaff, updateStaff } from '@/api/staff'
import type { AppointmentItem, StaffMember } from '@/api/types'
import { getValidationFieldErrors } from '@/api/types'
import { BookView } from '@/features/agenda/book-view'
import {
  appointmentCustomerLabel,
  appointmentStatusLabel,
  cancelAppointmentMessage,
} from '@/features/agenda/appointment-labels'
import {
  FALLBACK_TIME_ZONE,
  formatAppointmentWhen,
  formatClock,
  todayInTimeZone,
} from '@/features/agenda/appointment-time'
import {
  staffNameDefaults,
  staffNameSchema,
  type StaffNameFormValues,
} from '@/features/agenda/staff-schema'
import {
  cancelErrorMessage,
  useCancelAppointment,
} from '@/features/agenda/use-cancel-appointment'
import { cn } from '@/lib/utils'

const POLL_MS = 30_000

const fieldClassName =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive'

type AgendaView = 'upcoming' | 'day' | 'recent'

type AgendaColumn = {
  id: string
  name: string
  isActive: boolean
  appointments: AppointmentItem[]
}

function isRateLimitedError(error: unknown): boolean {
  return (
    error instanceof ApiRequestError &&
    (error.status === 429 || error.error.code === 'RATE_LIMITED')
  )
}

function staffErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return 'No se pudo completar la operación.'
  }
  switch (error.error.code) {
    case 'STAFF_NOT_FOUND':
      return 'Esa persona ya no existe.'
    case 'STAFF_IN_USE':
      return 'No se puede borrar: tiene citas asociadas.'
    case 'VALIDATION_ERROR':
      return error.error.message || 'Revisa el nombre.'
    case 'RATE_LIMITED':
      return error.error.message || 'Demasiadas consultas. Espera un momento.'
    default:
      return error.error.message || 'Ocurrió un error.'
  }
}

function dayErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return 'No se pudo cargar la agenda.'
  }
  if (error.error.code === 'VALIDATION_ERROR') {
    return 'La fecha no es válida.'
  }
  if (error.error.code === 'RATE_LIMITED') {
    return error.error.message || 'Demasiadas consultas. Espera un momento.'
  }
  return error.error.message || 'No se pudo cargar la agenda.'
}

function agendaColumns(
  staff: StaffMember[],
  appointments: AppointmentItem[],
): AgendaColumn[] {
  const byStaff = new Map<string, AppointmentItem[]>()
  for (const item of appointments) {
    const current = byStaff.get(item.staff.id) ?? []
    current.push(item)
    byStaff.set(item.staff.id, current)
  }

  const columns: AgendaColumn[] = []
  const seen = new Set<string>()

  for (const person of staff) {
    const items = byStaff.get(person.id) ?? []
    if (!person.isActive && items.length === 0) {
      continue
    }
    columns.push({
      id: person.id,
      name: person.name,
      isActive: person.isActive,
      appointments: items,
    })
    seen.add(person.id)
  }

  for (const [id, items] of byStaff) {
    if (seen.has(id) || items.length === 0) {
      continue
    }
    const first = items[0]
    if (!first) {
      continue
    }
    columns.push({
      id,
      name: first.staff.name,
      isActive: false,
      appointments: items,
    })
  }

  return columns
}

export function AgendaPage() {
  const queryClient = useQueryClient()
  const [pickedDate, setPickedDate] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [view, setView] = useState<AgendaView>('upcoming')
  const cancelMutation = useCancelAppointment()

  const businessQuery = useQuery({
    queryKey: queryKeys.business.detail(),
    queryFn: getBusiness,
  })

  const timeZone = businessQuery.data?.timezone ?? FALLBACK_TIME_ZONE
  const date =
    pickedDate ??
    (businessQuery.isFetched ? todayInTimeZone(timeZone) : null)

  const staffQuery = useQuery({
    queryKey: queryKeys.staff.list(),
    queryFn: listStaff,
  })

  const dayQuery = useQuery({
    queryKey: queryKeys.appointments.day(date ?? ''),
    queryFn: () => listAppointments(date ?? ''),
    enabled: view === 'day' && date !== null,
    refetchInterval: (query) =>
      isRateLimitedError(query.state.error) ? false : POLL_MS,
  })

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<StaffNameFormValues>({
    resolver: zodResolver(staffNameSchema),
    defaultValues: staffNameDefaults,
  })

  async function invalidateAgenda() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.staff.list() }),
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments.all }),
    ])
  }

  const createMutation = useMutation({
    mutationFn: createStaff,
    onSuccess: async () => {
      setFormError(null)
      setIsFormOpen(false)
      setEditingId(null)
      reset(staffNameDefaults)
      await invalidateAgenda()
    },
    onError: (error: unknown) => {
      applyNameError(error)
      setFormError(staffErrorMessage(error))
    },
  })

  const renameMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      updateStaff(id, { name }),
    onSuccess: async () => {
      setFormError(null)
      setIsFormOpen(false)
      setEditingId(null)
      reset(staffNameDefaults)
      await invalidateAgenda()
    },
    onError: (error: unknown) => {
      applyNameError(error)
      setFormError(staffErrorMessage(error))
    },
  })

  const activeMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      updateStaff(id, { isActive }),
    onSuccess: async () => {
      setListError(null)
      await invalidateAgenda()
    },
    onError: (error: unknown) => {
      setListError(staffErrorMessage(error))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteStaff,
    onSuccess: async () => {
      setListError(null)
      await invalidateAgenda()
    },
    onError: (error: unknown) => {
      setListError(staffErrorMessage(error))
    },
  })

  function applyNameError(error: unknown) {
    if (!(error instanceof ApiRequestError)) {
      return
    }
    const fieldErrors = getValidationFieldErrors(error.error)
    const message = fieldErrors.name
    if (message) {
      setError('name', { message })
    }
  }

  function openCreate() {
    setEditingId(null)
    setFormError(null)
    reset(staffNameDefaults)
    setIsFormOpen(true)
  }

  function openEdit(person: StaffMember) {
    setEditingId(person.id)
    setFormError(null)
    reset({ name: person.name })
    setIsFormOpen(true)
  }

  function closeForm() {
    setIsFormOpen(false)
    setEditingId(null)
    setFormError(null)
    reset(staffNameDefaults)
  }

  function onSubmit(values: StaffNameFormValues) {
    setFormError(null)
    const name = values.name.trim()
    if (editingId) {
      renameMutation.mutate({ id: editingId, name })
      return
    }
    createMutation.mutate({ name })
  }

  function handleDelete(person: StaffMember) {
    const confirmed = window.confirm(
      `¿Eliminar a «${person.name}»? Esta acción no se puede deshacer.`,
    )
    if (!confirmed) {
      return
    }
    deleteMutation.mutate(person.id)
  }

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.staff.list() })
    if (view === 'day') {
      if (date) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.appointments.day(date),
        })
      }
      return
    }
    void queryClient.invalidateQueries({
      queryKey: [...queryKeys.appointments.all, 'book'],
    })
  }

  function handleCancelAppointment(item: AppointmentItem) {
    const customer = appointmentCustomerLabel(item.customer)
    const when = formatAppointmentWhen(item.startsAt, timeZone)
    const confirmed = window.confirm(cancelAppointmentMessage(customer, when))
    if (!confirmed) {
      return
    }
    cancelMutation.mutate(item.id)
  }

  const staff = staffQuery.data ?? []
  const appointments = dayQuery.data?.appointments ?? []
  const columns = agendaColumns(staff, appointments)
  const saving =
    isSubmitting || createMutation.isPending || renameMutation.isPending

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <main className="min-h-0 flex-1 overflow-y-auto bg-light-surface p-gutter-md md:p-gutter-lg lg:p-gutter-xl">
        <div className="mx-auto flex max-w-3xl flex-col gap-gutter-lg lg:max-w-4xl lg:gap-gutter-xl">
          <div className="flex items-start justify-between gap-gutter-sm md:border-b md:border-light-outline-variant md:pb-gutter-md">
            <div className="flex min-w-0 flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-sm text-light-on-surface md:text-headline-md">
                Agenda
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant md:text-body-md">
                Quien atiende y las citas que llegan por WhatsApp.
              </p>
            </div>
            <button
              type="button"
              aria-label="Actualizar agenda"
              onClick={refresh}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded border border-light-outline-variant text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary md:size-9"
            >
              <RefreshCw className="size-[18px] md:size-5" aria-hidden />
            </button>
          </div>
          <section
            className="flex flex-col gap-gutter-md"
            aria-labelledby="staff-heading"
          >
            <div className="flex items-center justify-between gap-gutter-sm md:gap-gutter-md">
              <h2
                id="staff-heading"
                className="font-headline text-title-lg text-light-on-surface md:text-headline-sm"
              >
                Personal
              </h2>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1 rounded bg-light-primary px-gutter-sm py-1.5 font-label text-label-md text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container md:gap-gutter-xs md:px-gutter-md md:py-gutter-sm lg:text-label-lg"
              >
                <Plus className="size-4 md:size-[18px]" aria-hidden />
                Agregar
              </button>
            </div>

            {listError || staffQuery.isError ? (
              <p
                className="rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container"
                role="alert"
              >
                {listError ??
                  (staffQuery.error instanceof ApiRequestError
                    ? staffQuery.error.error.message
                    : 'No se pudo cargar el personal.')}
              </p>
            ) : null}

            {isFormOpen ? (
              <form
                className="flex flex-wrap items-end gap-gutter-md rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg"
                onSubmit={(event) => {
                  void handleSubmit(onSubmit)(event)
                }}
              >
                <label className="flex min-w-0 flex-1 flex-col gap-gutter-xs">
                  <span className="font-label text-label-md">
                    {editingId ? 'Nuevo nombre' : 'Nombre'}
                  </span>
                  <input
                    className={fieldClassName}
                    aria-invalid={Boolean(errors.name)}
                    autoComplete="off"
                    {...register('name')}
                  />
                  {errors.name ? (
                    <span className="font-body text-body-sm text-light-error">
                      {errors.name.message}
                    </span>
                  ) : null}
                </label>
                  {formError ? (
                    <p
                      className="basis-full font-body text-body-sm text-light-error"
                      role="alert"
                    >
                    {formError}
                  </p>
                ) : null}
                <div className="flex gap-gutter-sm">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60"
                  >
                    {saving
                      ? 'Guardando…'
                      : editingId
                        ? 'Guardar'
                        : 'Agregar'}
                  </button>
                  <button
                    type="button"
                    onClick={closeForm}
                    className="inline-flex items-center rounded border border-light-outline-variant px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            ) : null}

            {staffQuery.isLoading ? (
              <p className="font-body text-body-md text-light-on-surface-variant">
                Cargando personal…
              </p>
            ) : staff.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant">
                Aún no hay personal.
              </p>
            ) : (
              <ul className="divide-y divide-light-outline-variant overflow-hidden rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
                {staff.map((person) => (
                  <li
                    key={person.id}
                    className="flex items-center justify-between gap-gutter-sm p-gutter-md md:gap-gutter-md lg:px-gutter-lg"
                  >
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-gutter-xs">
                        <span className="font-title text-title-md text-light-on-surface">
                          {person.name}
                        </span>
                        <StaffActiveToggle
                          person={person}
                          pending={activeMutation.isPending}
                          onToggle={() =>
                            activeMutation.mutate({
                              id: person.id,
                              isActive: !person.isActive,
                            })
                          }
                          className="md:hidden"
                        />
                      </div>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {person.isActive
                          ? 'Visible en el bot'
                          : 'Oculto en el bot. Sus citas se conservan.'}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-gutter-xs lg:gap-gutter-sm">
                      <StaffActiveToggle
                        person={person}
                        pending={activeMutation.isPending}
                        onToggle={() =>
                          activeMutation.mutate({
                            id: person.id,
                            isActive: !person.isActive,
                          })
                        }
                        className="hidden md:inline-flex"
                      />
                      <button
                        type="button"
                        aria-label={`Editar ${person.name}`}
                        onClick={() => openEdit(person)}
                        className="inline-flex size-8 items-center justify-center gap-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low md:h-auto md:w-auto md:px-gutter-sm md:py-1.5"
                      >
                        <Pencil className="size-4" aria-hidden />
                        <span className="hidden font-label text-label-md md:inline">
                          Editar
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Borrar ${person.name}`}
                        disabled={deleteMutation.isPending}
                        onClick={() => handleDelete(person)}
                        className="inline-flex size-8 items-center justify-center gap-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-error transition-colors duration-state-change ease-state-change hover:bg-light-error-container/40 disabled:opacity-60 lg:h-auto lg:w-auto lg:px-gutter-sm lg:py-1.5"
                      >
                        <Trash2 className="size-4" aria-hidden />
                        <span className="hidden font-label text-label-md lg:inline">
                          Borrar
                        </span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            className="flex flex-col gap-gutter-md"
            aria-labelledby={view === 'day' ? 'day-heading' : 'book-heading'}
          >
            <div className="flex flex-col gap-gutter-sm md:flex-row md:flex-wrap md:items-center md:justify-between">
              <h2
                id={view === 'day' ? 'day-heading' : 'book-heading'}
                className="font-headline text-title-lg text-light-on-surface md:text-headline-sm"
              >
                {view === 'day'
                  ? 'Citas del día'
                  : view === 'recent'
                    ? 'Citas recientes'
                    : 'Próximas citas'}
              </h2>
              <div
                className="grid grid-cols-3 rounded border border-light-outline-variant bg-light-surface-container p-1 md:inline-flex"
                role="tablist"
                aria-label="Vista de citas"
              >
                <ViewTab
                  selected={view === 'upcoming'}
                  label="Próximas"
                  onClick={() => setView('upcoming')}
                />
                <ViewTab
                  selected={view === 'day'}
                  label="Día"
                  onClick={() => setView('day')}
                />
                <ViewTab
                  selected={view === 'recent'}
                  label="Recientes"
                  onClick={() => setView('recent')}
                />
              </div>
            </div>

            {view === 'day' ? (
              <DayAppointments
                date={date}
                timeZone={timeZone}
                columns={columns}
                isLoading={date === null || dayQuery.isLoading}
                isError={dayQuery.isError}
                errorMessage={
                  dayQuery.isError ? dayErrorMessage(dayQuery.error) : null
                }
                cancelError={
                  cancelMutation.isError
                    ? cancelErrorMessage(cancelMutation.error)
                    : null
                }
                cancelling={cancelMutation.isPending}
                onDateChange={setPickedDate}
                onCancel={handleCancelAppointment}
              />
            ) : (
              <BookView
                timeZone={timeZone}
                timeZoneReady={businessQuery.isFetched}
                staff={staff}
                rangeMode={view === 'recent' ? 'recent' : 'upcoming'}
              />
            )}
          </section>
        </div>
      </main>
    </div>
  )
}

function ViewTab({
  selected,
  label,
  onClick,
}: {
  selected: boolean
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={cn(
        'rounded px-gutter-sm py-1 font-label text-label-md whitespace-nowrap transition-colors duration-state-change ease-state-change md:px-gutter-md',
        selected
          ? 'bg-light-primary text-light-on-primary'
          : 'text-light-on-surface-variant hover:text-light-on-surface',
      )}
    >
      {label}
    </button>
  )
}

function StaffActiveToggle({
  person,
  pending,
  onToggle,
  className,
}: {
  person: StaffMember
  pending: boolean
  onToggle: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={person.isActive}
      disabled={pending}
      onClick={onToggle}
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 font-label text-label-sm whitespace-nowrap transition-colors duration-state-change ease-state-change disabled:opacity-60 md:px-gutter-sm',
        person.isActive
          ? 'bg-success-container text-on-success-container'
          : 'bg-light-surface-container-high text-light-on-surface-variant',
        className,
      )}
    >
      {person.isActive ? 'Activo' : 'Inactivo'}
    </button>
  )
}

function DayAppointments({
  date,
  timeZone,
  columns,
  isLoading,
  isError,
  errorMessage,
  cancelError,
  cancelling,
  onDateChange,
  onCancel,
}: {
  date: string | null
  timeZone: string
  columns: AgendaColumn[]
  isLoading: boolean
  isError: boolean
  errorMessage: string | null
  cancelError: string | null
  cancelling: boolean
  onDateChange: (value: string) => void
  onCancel: (item: AppointmentItem) => void
}) {
  return (
    <div className="flex flex-col gap-gutter-md">
            <label className="flex w-full flex-col gap-gutter-xs sm:w-56">
              <span className="font-label text-label-sm text-light-on-surface md:text-label-md">
                Fecha
              </span>
              <input
                type="date"
                value={date ?? ''}
                onChange={(event) => onDateChange(event.target.value)}
                className={fieldClassName}
              />
            </label>

            {cancelError ? (
              <p
                className="rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container"
                role="alert"
              >
                {cancelError}
              </p>
            ) : null}

            {isError && errorMessage ? (
              <p
                className="rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container"
                role="alert"
              >
                {errorMessage}
              </p>
            ) : null}

            {isLoading ? (
              <p className="font-body text-body-md text-light-on-surface-variant">
                Cargando citas…
              </p>
            ) : columns.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant">
                No hay personal activo ni citas este día.
              </p>
            ) : (
              <div className="flex gap-gutter-md overflow-x-auto pb-gutter-sm">
                {columns.map((column) => (
                  <article
                    key={column.id}
                    className="flex w-72 shrink-0 flex-col gap-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md"
                  >
                    <header>
                      <h3 className="font-title text-title-md text-light-on-surface">
                        {column.name}
                      </h3>
                      {!column.isActive ? (
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          Inactivo en el bot
                        </p>
                      ) : null}
                    </header>
                    {column.appointments.length === 0 ? (
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Sin citas
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-gutter-sm">
                        {column.appointments.map((item) => {
                          const cancelled = item.status === 'CANCELLED'
                          return (
                            <li
                              key={item.id}
                              className={cn(
                                'flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-sm',
                                cancelled && 'bg-light-surface-container',
                              )}
                            >
                              <div className="flex items-center justify-between gap-gutter-sm">
                                <p
                                  className={cn(
                                    'font-mono text-mono-sm text-light-on-surface tabular-nums',
                                    cancelled && 'text-light-outline line-through',
                                  )}
                                >
                                  {formatClock(item.startsAt, timeZone)}
                                  {' – '}
                                  {formatClock(item.endsAt, timeZone)}
                                </p>
                                <span
                                  className={cn(
                                    'inline-flex rounded-full px-2 py-0.5 font-label text-label-sm whitespace-nowrap',
                                    item.status === 'CONFIRMED'
                                      ? 'bg-success-container text-on-success-container'
                                      : item.status === 'PENDING'
                                        ? 'bg-warning-container text-on-warning-container'
                                        : 'bg-light-surface-container-high text-light-on-surface-variant',
                                  )}
                                >
                                  {appointmentStatusLabel(item.status)}
                                </span>
                              </div>
                              <div
                                className={cn(
                                  'flex flex-col gap-0.5',
                                  cancelled && 'text-light-outline line-through',
                                )}
                              >
                                <p className="font-title text-title-md text-light-on-surface">
                                  {item.customer.name ?? 'Sin nombre'}
                                </p>
                                <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                                  {item.customer.phoneNumber}
                                </p>
                                <p className="font-body text-body-sm text-light-on-surface-variant">
                                  {item.service.name}
                                </p>
                              </div>
                              {cancelled ? null : (
                                <button
                                  type="button"
                                  disabled={cancelling}
                                  onClick={() => onCancel(item)}
                                  className="w-full rounded border border-light-outline-variant py-1.5 font-label text-label-md text-light-error transition-colors duration-state-change ease-state-change hover:bg-light-error-container/40 disabled:opacity-60"
                                >
                                  Cancelar cita
                                </button>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            )}
    </div>
  )
}
