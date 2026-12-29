import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Check, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react'
import { ApiRequestError } from '@/api/client'
import { getBusiness } from '@/api/business'
import {
  createCatalogItem,
  deleteCatalogItem,
  listCatalog,
  updateCatalogItem,
} from '@/api/catalog'
import { queryKeys } from '@/api/query-keys'
import type { CatalogItem, CreateCatalogItemBody } from '@/api/types'
import { getValidationFieldErrors } from '@/api/types'
import { BotOffTemplateNotice } from '@/components/bot-off-template-notice'
import { CatalogCsvImport } from '@/features/catalog/catalog-csv-import'
import {
  catalogFormDefaults,
  catalogFormSchema,
  type CatalogFormInput,
  type CatalogFormValues,
} from '@/features/catalog/catalog-schema'
import { cn } from '@/lib/utils'

const fieldClassName =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive'

type CatalogAvailabilityFilter = 'all' | 'available' | 'hidden'

function formatPrice(item: CatalogItem): string {
  return `$${item.price} ${item.currency}`
}

function filterCatalog(
  items: CatalogItem[],
  filter: CatalogAvailabilityFilter,
): CatalogItem[] {
  if (filter === 'available') {
    return items.filter((item) => item.isAvailable)
  }
  if (filter === 'hidden') {
    return items.filter((item) => !item.isAvailable)
  }
  return items
}

function AvailabilityBadge({ available }: { available: boolean }) {
  if (available) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-container px-2 py-0.5 text-on-success-container">
        <Check className="size-3.5" aria-hidden />
        <span className="font-label text-label-sm whitespace-nowrap">
          Disponible
        </span>
      </span>
    )
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-light-surface-container-high px-2 py-0.5 text-light-on-surface-variant">
      <EyeOff className="size-3.5" aria-hidden />
      <span className="font-label text-label-sm whitespace-nowrap">
        No disponible
      </span>
    </span>
  )
}

function toFormValues(item: CatalogItem): CatalogFormInput {
  return {
    name: item.name,
    description: item.description ?? '',
    price: item.price,
    currency: item.currency,
    durationMinutes: String(item.durationMinutes),
    isAvailable: item.isAvailable,
    sortOrder: String(item.sortOrder),
  }
}

function toCreateBody(values: CatalogFormValues): CreateCatalogItemBody {
  const description = values.description.trim()
  return {
    name: values.name.trim(),
    description: description.length > 0 ? description : null,
    price: values.price,
    currency: values.currency.trim(),
    durationMinutes: values.durationMinutes,
    isAvailable: values.isAvailable,
    sortOrder: values.sortOrder,
  }
}

function catalogErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return 'No se pudo completar la operación.'
  }
  switch (error.error.code) {
    case 'CATALOG_ITEM_NOT_FOUND':
      return 'El servicio ya no existe.'
    case 'CATALOG_ITEM_IN_USE':
      return 'No se puede borrar: hay citas asociadas a este servicio.'
    case 'VALIDATION_ERROR':
      return error.error.message || 'Revisa los datos del formulario.'
    default:
      return error.error.message || 'Ocurrió un error.'
  }
}

export function CatalogPage() {
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [availabilityFilter, setAvailabilityFilter] =
    useState<CatalogAvailabilityFilter>('all')
  const formSectionRef = useRef<HTMLElement>(null)

  const catalogQuery = useQuery({
    queryKey: queryKeys.catalog.list(),
    queryFn: listCatalog,
  })

  const businessQuery = useQuery({
    queryKey: queryKeys.business.detail(),
    queryFn: getBusiness,
  })

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<CatalogFormInput, unknown, CatalogFormValues>({
    resolver: zodResolver(catalogFormSchema),
    defaultValues: catalogFormDefaults,
  })

  const invalidateList = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.catalog.list() })

  const createMutation = useMutation({
    mutationFn: createCatalogItem,
    onSuccess: async () => {
      setFormError(null)
      setIsFormOpen(false)
      setEditingId(null)
      reset(catalogFormDefaults)
      await invalidateList()
    },
    onError: (error: unknown) => {
      applyFieldErrors(error)
      setFormError(catalogErrorMessage(error))
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string
      body: CreateCatalogItemBody
    }) => updateCatalogItem(id, body),
    onSuccess: async () => {
      setFormError(null)
      setIsFormOpen(false)
      setEditingId(null)
      reset(catalogFormDefaults)
      await invalidateList()
    },
    onError: (error: unknown) => {
      applyFieldErrors(error)
      setFormError(catalogErrorMessage(error))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteCatalogItem,
    onSuccess: async () => {
      setListError(null)
      await invalidateList()
    },
    onError: (error: unknown) => {
      setListError(catalogErrorMessage(error))
    },
  })

  function applyFieldErrors(error: unknown) {
    if (!(error instanceof ApiRequestError)) return
    const fieldErrors = getValidationFieldErrors(error.error)
    for (const [field, message] of Object.entries(fieldErrors)) {
      if (
        field === 'name' ||
        field === 'description' ||
        field === 'price' ||
        field === 'currency' ||
        field === 'durationMinutes' ||
        field === 'isAvailable' ||
        field === 'sortOrder'
      ) {
        setError(field, { message })
      }
    }
  }

  function openCreate() {
    setEditingId(null)
    setFormError(null)
    reset(catalogFormDefaults)
    setIsFormOpen(true)
  }

  function openEdit(item: CatalogItem) {
    setEditingId(item.id)
    setFormError(null)
    reset(toFormValues(item))
    setIsFormOpen(true)
  }

  function closeForm() {
    setIsFormOpen(false)
    setEditingId(null)
    setFormError(null)
    reset(catalogFormDefaults)
  }

  function onSubmit(values: CatalogFormValues) {
    setFormError(null)
    const body = toCreateBody(values)
    if (editingId) {
      updateMutation.mutate({ id: editingId, body })
    } else {
      createMutation.mutate(body)
    }
  }

  function handleDelete(item: CatalogItem) {
    const confirmed = window.confirm(
      `¿Eliminar «${item.name}»? Esta acción no se puede deshacer.`,
    )
    if (!confirmed) return
    deleteMutation.mutate(item.id)
  }

  const items = catalogQuery.data ?? []
  const availableCount = items.filter((item) => item.isAvailable).length
  const hiddenCount = items.length - availableCount
  const visibleItems = filterCatalog(items, availabilityFilter)
  const saving =
    isSubmitting || createMutation.isPending || updateMutation.isPending

  useEffect(() => {
    if (!isFormOpen) return
    formSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
    setFocus('name')
  }, [editingId, isFormOpen, setFocus])

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <main className="min-h-0 flex-1 overflow-y-auto p-gutter-md md:p-gutter-lg">
        <div className="mx-auto flex max-w-3xl flex-col gap-gutter-md md:gap-gutter-lg">
          <div className="flex items-center justify-between gap-gutter-sm md:flex-wrap md:gap-gutter-md md:border-b md:border-light-outline-variant md:pb-gutter-md">
            <div className="flex min-w-0 flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-sm text-light-on-surface md:text-headline-md">
                Servicios
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant md:text-body-md">
                <span className="md:hidden">Catálogo de WhatsApp</span>
                <span className="hidden md:inline">
                  Catálogo visible en WhatsApp cuando está disponible.
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex shrink-0 items-center justify-center gap-gutter-xs rounded bg-light-primary px-gutter-md py-gutter-sm text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
            >
              <Plus className="size-[18px]" aria-hidden />
              <span className="font-label text-label-md whitespace-nowrap md:text-label-lg">
                <span className="md:hidden">Nuevo</span>
                <span className="hidden md:inline">Nuevo servicio</span>
              </span>
            </button>
          </div>

          {businessQuery.data?.isBotActive === false ? (
            <BotOffTemplateNotice />
          ) : null}

          <CatalogCsvImport items={items} />

          <div
            className="flex items-center gap-gutter-xs overflow-x-auto"
            role="tablist"
            aria-label="Filtrar servicios"
          >
            {(
              [
                {
                  id: 'all',
                  label: `Todos (${items.length})`,
                },
                {
                  id: 'available',
                  label: `Disponibles (${availableCount})`,
                },
                {
                  id: 'hidden',
                  label: `Ocultos (${hiddenCount})`,
                  wideLabel: `No disponibles (${hiddenCount})`,
                },
              ] as const
            ).map((item) => {
              const selected = availabilityFilter === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setAvailabilityFilter(item.id)}
                  className={cn(
                    'rounded-full px-gutter-sm py-1 font-label text-label-md whitespace-nowrap transition-colors duration-state-change ease-state-change md:px-gutter-md md:py-1.5',
                    selected
                      ? 'bg-light-secondary-container text-light-on-secondary-container'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low',
                  )}
                >
                  {'wideLabel' in item ? (
                    <>
                      <span className="md:hidden">{item.label}</span>
                      <span className="hidden md:inline">{item.wideLabel}</span>
                    </>
                  ) : (
                    item.label
                  )}
                </button>
              )
            })}
          </div>
          {listError || catalogQuery.isError ? (
            <p
              className="rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container"
              role="alert"
            >
              {listError ??
                (catalogQuery.error instanceof ApiRequestError
                  ? catalogQuery.error.error.message
                  : 'No se pudo cargar el catálogo.')}
            </p>
          ) : null}

          {isFormOpen ? (
            <section
              ref={formSectionRef}
              className="scroll-mt-gutter-md rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg"
              aria-labelledby="catalog-form-heading"
            >
              <h2
                id="catalog-form-heading"
                className="font-title text-title-lg text-light-on-surface"
              >
                {editingId ? 'Editar servicio' : 'Nuevo servicio'}
              </h2>

              <form
                className="mt-gutter-md grid gap-gutter-md sm:grid-cols-2"
                onSubmit={(event) => {
                  void handleSubmit(onSubmit)(event)
                }}
              >
                <label className="flex flex-col gap-gutter-xs sm:col-span-2">
                  <span className="font-label text-label-md">Nombre</span>
                  <input
                    className={fieldClassName}
                    aria-invalid={Boolean(errors.name)}
                    {...register('name')}
                  />
                  {errors.name ? (
                    <span className="font-body text-body-sm text-light-error">
                      {errors.name.message}
                    </span>
                  ) : null}
                </label>

                <label className="flex flex-col gap-gutter-xs sm:col-span-2">
                  <span className="font-label text-label-md">Descripción</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Se muestra al elegir el número del servicio. No aparece en
                    la lista.
                  </span>
                  <textarea
                    rows={2}
                    className={fieldClassName}
                    {...register('description')}
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md">
                    Precio (número)
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    className={fieldClassName}
                    aria-invalid={Boolean(errors.price)}
                    {...register('price')}
                  />
                  {errors.price ? (
                    <span className="font-body text-body-sm text-light-error">
                      {errors.price.message}
                    </span>
                  ) : null}
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md">Moneda</span>
                  <input
                    className={fieldClassName}
                    aria-invalid={Boolean(errors.currency)}
                    {...register('currency')}
                  />
                  {errors.currency ? (
                    <span className="font-body text-body-sm text-light-error">
                      {errors.currency.message}
                    </span>
                  ) : null}
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md">
                    Duración (minutos)
                  </span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    className={fieldClassName}
                    aria-invalid={Boolean(errors.durationMinutes)}
                    {...register('durationMinutes')}
                  />
                  {errors.durationMinutes ? (
                    <span className="font-body text-body-sm text-light-error">
                      {errors.durationMinutes.message}
                    </span>
                  ) : null}
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md">Orden</span>
                  <input
                    type="number"
                    step="1"
                    className={fieldClassName}
                    aria-invalid={Boolean(errors.sortOrder)}
                    {...register('sortOrder')}
                  />
                  {errors.sortOrder ? (
                    <span className="font-body text-body-sm text-light-error">
                      {errors.sortOrder.message}
                    </span>
                  ) : null}
                </label>

                <label className="inline-flex items-center gap-gutter-sm sm:col-span-2">
                  <input
                    type="checkbox"
                    className="size-4 accent-light-primary"
                    {...register('isAvailable')}
                  />
                  <span className="font-label text-label-md text-light-on-surface">
                    Disponible en WhatsApp
                  </span>
                </label>

                {formError ? (
                  <p
                    className="sm:col-span-2 rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container"
                    role="alert"
                  >
                    {formError}
                  </p>
                ) : null}

                <div className="flex gap-gutter-sm sm:col-span-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60"
                  >
                    {saving
                      ? 'Guardando…'
                      : editingId
                        ? 'Guardar cambios'
                        : 'Crear servicio'}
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
            </section>
          ) : null}

          {catalogQuery.isLoading ? (
            <p className="font-body text-body-md text-light-on-surface-variant">
              Cargando catálogo…
            </p>
          ) : items.length === 0 ? (
            <p className="font-body text-body-md text-light-on-surface-variant">
              Aún no hay servicios. Crea el primero.
            </p>
          ) : visibleItems.length === 0 ? (
            <p className="font-body text-body-md text-light-on-surface-variant">
              No hay servicios en este filtro.
            </p>
          ) : (
            <ul className="flex flex-col gap-gutter-sm md:gap-gutter-md">
              {visibleItems.map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    'flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant p-gutter-md md:flex-row md:items-start md:justify-between md:gap-gutter-md',
                    item.isAvailable
                      ? 'bg-light-surface-container-lowest'
                      : 'bg-light-surface-container-low',
                    editingId === item.id &&
                      'border-light-primary ring-1 ring-light-primary',
                  )}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-gutter-sm md:gap-gutter-xs">
                    <div className="flex items-start justify-between gap-gutter-sm md:justify-start">
                      <div className="flex min-w-0 flex-col gap-gutter-xs md:flex-row md:flex-wrap md:items-center md:gap-gutter-sm">
                        <h2 className="font-headline text-title-lg text-light-on-surface">
                          {item.name}
                        </h2>
                        <span className="font-mono text-mono-sm text-light-on-surface tabular-nums md:hidden">
                          {formatPrice(item)} · {item.durationMinutes} min
                        </span>
                        <span className="hidden md:inline-flex">
                          <AvailabilityBadge available={item.isAvailable} />
                        </span>
                      </div>
                      <span className="md:hidden">
                        <AvailabilityBadge available={item.isAvailable} />
                      </span>
                    </div>
                    {item.description ? (
                      <p className="text-pretty font-body text-body-sm text-light-on-surface-variant">
                        {item.description}
                      </p>
                    ) : null}
                    <div className="hidden flex-wrap items-center gap-gutter-md pt-gutter-xs md:flex">
                      <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {formatPrice(item)}
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {item.durationMinutes} min
                      </span>
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Posición {item.sortOrder}
                      </span>
                    </div>
                  </div>
                  <div
                    className={cn(
                      'flex items-center justify-end gap-gutter-xs border-t border-light-outline-variant pt-gutter-xs md:shrink-0 md:border-0 md:pt-0',
                      !item.isAvailable &&
                        '[&_button]:bg-light-surface-container-lowest',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="inline-flex items-center gap-1 rounded border border-light-outline-variant px-2.5 py-1 font-label text-label-sm text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low md:px-gutter-sm md:py-1.5 md:text-label-md"
                    >
                      <Pencil className="size-4" aria-hidden />
                      Editar
                    </button>
                    <button
                      type="button"
                      aria-label={`Borrar ${item.name}`}
                      disabled={deleteMutation.isPending}
                      onClick={() => handleDelete(item)}
                      className="inline-flex size-8 items-center justify-center rounded border border-light-outline-variant text-light-error transition-colors duration-state-change ease-state-change hover:bg-light-error-container/40 disabled:opacity-60"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  )
}
