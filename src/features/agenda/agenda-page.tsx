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

type AgendaView = 'upcoming' | 'day'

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
      <header className="flex shrink-0 items-center justify-between gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md">
        <div>
          <h1 className="font-headline text-headline-sm text-light-on-surface">
            Agenda
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Quien atiende y las citas que llegan por WhatsApp.
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="inline-flex items-center gap-gutter-sm rounded border border-light-outline-variant px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container"
        >
          <RefreshCw className="size-[18px]" aria-hidden />
          Actualizar
        </button>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-gutter-lg py-gutter-lg">
        <div className="mx-auto flex max-w-5xl flex-col gap-gutter-xl">
          <section
            className="flex flex-col gap-gutter-md"
            aria-labelledby="staff-heading"
          >
            <div className="flex items-center justify-between gap-gutter-md">
              <h2
                id="staff-heading"
                className="font-title text-title-lg text-light-on-surface"
              >
                Personal
              </h2>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-gutter-sm rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90"
              >
                <Plus className="size-[18px]" aria-hidden />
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
              <ul className="divide-y divide-light-outline-variant/50 rounded border border-light-outline-variant bg-light-surface-container-lowest">
                {staff.map((person) => (
                  <li
                    key={person.id}
                    className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-md py-gutter-md"
                  >
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-light-on-surface">
                        {person.name}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {person.isActive
                          ? 'Visible en el bot'
                          : 'Oculto en el bot. Sus citas se conservan.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={person.isActive}
                        disabled={activeMutation.isPending}
                        onClick={() =>
                          activeMutation.mutate({
                            id: person.id,
                            isActive: !person.isActive,
                          })
                        }
                        className={cn(
                          'inline-flex items-center rounded-sm px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-state-change ease-state-change disabled:opacity-60',
                          person.isActive
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-light-surface-container text-light-on-surface-variant',
                        )}
                      >
                        {person.isActive ? 'Activo' : 'Inactivo'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(person)}
                        className="inline-flex items-center gap-gutter-xs rounded border border-light-outline-variant px-gutter-sm py-gutter-xs font-label text-label-md text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container"
                      >
                        <Pencil className="size-4" aria-hidden />
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={deleteMutation.isPending}
                        onClick={() => handleDelete(person)}
                        className="inline-flex items-center gap-gutter-xs rounded border border-light-error/40 px-gutter-sm py-gutter-xs font-label text-label-md text-light-error transition-colors duration-state-change ease-state-change hover:bg-light-error-container disabled:opacity-60"
                      >
                        <Trash2 className="size-4" aria-hidden />
                        Borrar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            className="flex flex-col gap-gutter-md"
            aria-labelledby={view === 'upcoming' ? 'book-heading' : 'day-heading'}
          >
            <div
              className="flex flex-wrap gap-gutter-xs"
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
            </div>

            {view === 'upcoming' ? (
              <BookView
                timeZone={timeZone}
                timeZoneReady={businessQuery.isFetched}
                staff={staff}
              />
            ) : (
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
        'rounded px-gutter-md py-gutter-xs font-label text-label-lg transition-colors duration-state-change ease-state-change',
        selected
          ? 'bg-light-primary text-light-on-primary'
          : 'bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high',
      )}
    >
      {label}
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
            <div className="flex flex-wrap items-end justify-between gap-gutter-md">
              <h2
                id="day-heading"
                className="font-title text-title-lg text-light-on-surface"
              >
                Citas del día
              </h2>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">Fecha</span>
                <input
                  type="date"
                  value={date ?? ''}
                  onChange={(event) => onDateChange(event.target.value)}
                  className={fieldClassName}
                />
              </label>
            </div>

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
                              className="rounded border border-light-outline-variant/70 px-gutter-sm py-gutter-sm"
                            >
                              <p
                                className={cn(
                                  'font-label text-label-md text-light-on-surface',
                                  cancelled && 'text-light-outline line-through',
                                )}
                              >
                                {formatClock(item.startsAt, timeZone)}
                                {' – '}
                                {formatClock(item.endsAt, timeZone)}
                              </p>
                              <p
                                className={cn(
                                  'font-body text-body-sm text-light-on-surface',
                                  cancelled && 'text-light-outline line-through',
                                )}
                              >
                                {item.service.name}
                              </p>
                              <p
                                className={cn(
                                  'font-body text-body-sm text-light-on-surface-variant',
                                  cancelled && 'line-through',
                                )}
                              >
                                {item.customer.name ?? 'Sin nombre'} ·{' '}
                                {item.customer.phoneNumber}
                              </p>
                              <p className="font-label text-label-sm text-light-outline">
                                {appointmentStatusLabel(item.status)}
                              </p>
                              {cancelled ? null : (
                                <button
                                  type="button"
                                  disabled={cancelling}
                                  onClick={() => onCancel(item)}
                                  className="mt-gutter-xs inline-flex items-center rounded border border-light-error/40 px-gutter-sm py-gutter-xs font-label text-label-md text-light-error transition-colors duration-state-change ease-state-change hover:bg-light-error-container disabled:opacity-60"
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
