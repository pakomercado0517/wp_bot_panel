import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { ApiRequestError } from '@/api/client'
import {
  createCatalogItem,
  deleteCatalogItem,
  listCatalog,
  updateCatalogItem,
} from '@/api/catalog'
import { queryKeys } from '@/api/query-keys'
import type { CatalogItem, CreateCatalogItemBody } from '@/api/types'
import { getValidationFieldErrors } from '@/api/types'
import {
  catalogFormDefaults,
  catalogFormSchema,
  type CatalogFormInput,
  type CatalogFormValues,
} from '@/features/catalog/catalog-schema'
import { cn } from '@/lib/utils'

const fieldClassName =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive'

function formatPrice(item: CatalogItem): string {
  return `$${item.price} ${item.currency}`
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

  const catalogQuery = useQuery({
    queryKey: queryKeys.catalog.list(),
    queryFn: listCatalog,
  })

  const {
    register,
    handleSubmit,
    reset,
    setError,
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
  const saving =
    isSubmitting || createMutation.isPending || updateMutation.isPending

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-between gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md">
        <div>
          <h1 className="font-headline text-headline-sm text-light-on-surface">
            Servicios
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Catálogo visible en WhatsApp cuando está disponible.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-gutter-sm rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90"
        >
          <Plus className="size-[18px]" aria-hidden />
          Nuevo servicio
        </button>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-gutter-lg py-gutter-lg">
        <div className="mx-auto flex max-w-4xl flex-col gap-gutter-lg">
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
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg"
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
          ) : (
            <ul className="divide-y divide-light-outline-variant/50 rounded border border-light-outline-variant bg-light-surface-container-lowest">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-start justify-between gap-gutter-md px-gutter-md py-gutter-md"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <p className="font-title text-title-md text-light-on-surface">
                        {item.name}
                      </p>
                      <span
                        className={cn(
                          'rounded-sm px-gutter-sm py-px font-label text-label-sm',
                          item.isAvailable
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-light-surface-container text-light-on-surface-variant',
                        )}
                      >
                        {item.isAvailable ? 'Disponible' : 'Oculto'}
                      </span>
                    </div>
                    {item.description ? (
                      <p className="mt-gutter-xs font-body text-body-sm text-light-on-surface-variant">
                        {item.description}
                      </p>
                    ) : null}
                    <p className="mt-gutter-xs font-mono text-mono-sm text-light-outline">
                      {formatPrice(item)} · {item.durationMinutes} min · orden{' '}
                      {item.sortOrder}
                    </p>
                  </div>
                  <div className="flex gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="inline-flex items-center gap-gutter-xs rounded border border-light-outline-variant px-gutter-sm py-gutter-xs font-label text-label-md text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container"
                    >
                      <Pencil className="size-4" aria-hidden />
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={deleteMutation.isPending}
                      onClick={() => handleDelete(item)}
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
        </div>
      </main>
    </div>
  )
}
