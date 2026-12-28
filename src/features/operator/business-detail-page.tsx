import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { ApiRequestError } from '@/api/client'
import {
  createOperatorStaff,
  getOperatorBusiness,
  importOperatorCatalog,
  listOperatorCatalog,
  listOperatorStaff,
  updateOperatorBot,
  updateOperatorBusiness,
} from '@/api/operator'
import { queryKeys } from '@/api/query-keys'
import { BrandLogo } from '@/components/brand-logo'
import { getAuthSubmitError } from '@/features/auth/auth-errors'
import { HoursCsvImport } from '@/features/business/hours-csv-import'
import { CatalogCsvImport } from '@/features/catalog/catalog-csv-import'
import { BillingSection } from '@/features/operator/billing-section'
import { useOperatorKey } from '@/features/operator/use-operator-key'
import { WhatsappQr } from '@/features/operator/whatsapp-qr'
import { paths } from '@/routes/paths'

export function OperatorBusinessDetailPage() {
  const { businessId = '' } = useParams<{ businessId: string }>()
  const { operatorKey, rejectOperatorKey } = useOperatorKey()
  const queryClient = useQueryClient()
  const [staffName, setStaffName] = useState('')
  const [staffError, setStaffError] = useState<string | null>(null)
  const [botError, setBotError] = useState<string | null>(null)
  const [showQr, setShowQr] = useState(false)

  const businessQuery = useQuery({
    queryKey: queryKeys.operator.business(businessId),
    queryFn: () => getOperatorBusiness(businessId, operatorKey),
    enabled: businessId.length > 0,
    retry: false,
  })
  const catalogQuery = useQuery({
    queryKey: queryKeys.operator.catalog(businessId),
    queryFn: () => listOperatorCatalog(businessId, operatorKey),
    enabled: businessId.length > 0,
    retry: false,
  })
  const staffQuery = useQuery({
    queryKey: queryKeys.operator.staff(businessId),
    queryFn: () => listOperatorStaff(businessId, operatorKey),
    enabled: businessId.length > 0,
    retry: false,
  })

  useEffect(() => {
    const error = businessQuery.error ?? catalogQuery.error ?? staffQuery.error
    if (
      error instanceof ApiRequestError &&
      error.error.code === 'OPERATOR_UNAUTHORIZED'
    ) {
      rejectOperatorKey()
    }
  }, [businessQuery.error, catalogQuery.error, rejectOperatorKey, staffQuery.error])

  const staffMutation = useMutation({
    mutationFn: (name: string) =>
      createOperatorStaff(businessId, { name }, operatorKey),
    onSuccess: async () => {
      setStaffName('')
      setStaffError(null)
      await queryClient.invalidateQueries({
        queryKey: queryKeys.operator.staff(businessId),
      })
    },
    onError: (error: unknown) => {
      if (
        error instanceof ApiRequestError &&
        error.error.code === 'OPERATOR_UNAUTHORIZED'
      ) {
        rejectOperatorKey()
        return
      }
      setStaffError(getAuthSubmitError(error))
    },
  })

  const botMutation = useMutation({
    mutationFn: (isBotActive: boolean) =>
      updateOperatorBot(businessId, { isBotActive }, operatorKey),
    onSuccess: async () => {
      setBotError(null)
      await queryClient.invalidateQueries({
        queryKey: queryKeys.operator.business(businessId),
      })
      await queryClient.invalidateQueries({
        queryKey: queryKeys.operator.businesses(),
      })
    },
    onError: (error: unknown) => {
      if (
        error instanceof ApiRequestError &&
        error.error.code === 'OPERATOR_UNAUTHORIZED'
      ) {
        rejectOperatorKey()
        return
      }
      setBotError(getAuthSubmitError(error))
    },
  })

  function onAddStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = staffName.trim()
    if (!name) {
      setStaffError('Escribe el nombre de la persona.')
      return
    }
    staffMutation.mutate(name)
  }

  const business = businessQuery.data

  return (
    <div className="min-h-screen bg-light-surface px-page-margin py-gutter-xl font-body text-light-on-surface">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-lg">
        <Link
          to={paths.home}
          className="inline-flex items-center gap-gutter-sm self-start text-light-primary"
        >
          <BrandLogo />
        </Link>
        <Link
          to={paths.operator}
          className="font-label text-label-md text-light-primary hover:underline"
        >
          Volver a negocios
        </Link>

        {businessQuery.isPending ? (
          <p className="text-light-on-surface-variant">Cargando negocio…</p>
        ) : null}

        {businessQuery.error &&
        !(
          businessQuery.error instanceof ApiRequestError &&
          businessQuery.error.error.code === 'OPERATOR_UNAUTHORIZED'
        ) ? (
          <p className="rounded bg-destructive/10 px-gutter-md py-gutter-sm text-body-sm text-destructive" role="alert">
            {getAuthSubmitError(businessQuery.error)}
          </p>
        ) : null}

        {business ? (
          <>
            <header className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-sm tracking-tight">
                {business.name}
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Horarios: {business.hours.length}. Bot{' '}
                {business.isBotActive ? 'encendido' : 'apagado'}.
              </p>
            </header>

            <BillingSection
              key={businessId}
              businessId={businessId}
              businessName={business.name}
              timezone={business.timezone}
              operatorKey={operatorKey}
              onOperatorUnauthorized={rejectOperatorKey}
            />

            <HoursCsvImport
              formIsDirty={false}
              queryKey={queryKeys.operator.business(businessId)}
              saveHours={(hours) =>
                updateOperatorBusiness(businessId, { hours }, operatorKey)
              }
              onImported={() => {
                void queryClient.invalidateQueries({
                  queryKey: queryKeys.operator.business(businessId),
                })
              }}
            />

            <CatalogCsvImport
              items={catalogQuery.data ?? []}
              importItems={(body) =>
                importOperatorCatalog(businessId, body, operatorKey)
              }
              onImported={async () => {
                await queryClient.invalidateQueries({
                  queryKey: queryKeys.operator.catalog(businessId),
                })
              }}
            />

            <section className="flex flex-col gap-gutter-md rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
              <h2 className="font-title text-title-md">Personal</h2>
              <ul className="flex flex-col gap-gutter-xs">
                {(staffQuery.data ?? []).map((member) => (
                  <li key={member.id} className="font-body text-body-md">
                    {member.name}
                    {member.isActive ? '' : ' (inactivo)'}
                  </li>
                ))}
              </ul>
              <form className="flex flex-col gap-gutter-sm sm:flex-row" onSubmit={onAddStaff}>
                <input
                  type="text"
                  value={staffName}
                  onChange={(event) => setStaffName(event.target.value)}
                  placeholder="Nombre"
                  className="w-full rounded border border-light-outline-variant px-gutter-md py-gutter-sm"
                />
                <button
                  type="submit"
                  disabled={staffMutation.isPending}
                  className="rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-md text-light-on-primary disabled:opacity-60"
                >
                  Agregar
                </button>
              </form>
              {staffError ? (
                <p className="font-body text-body-sm text-destructive" role="alert">
                  {staffError}
                </p>
              ) : null}
            </section>

            <section className="flex flex-col gap-gutter-md rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
              <h2 className="font-title text-title-md">WhatsApp</h2>
              {showQr ? (
                <WhatsappQr
                  businessId={businessId}
                  businessName={business.name}
                  operatorKey={operatorKey}
                  onOperatorUnauthorized={rejectOperatorKey}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setShowQr(true)}
                  className="w-fit rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-md text-light-on-primary"
                >
                  Generar código QR
                </button>
              )}
            </section>

            <section className="flex flex-col gap-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
              <h2 className="font-title text-title-md">Bot</h2>
              <button
                type="button"
                disabled={botMutation.isPending}
                onClick={() => botMutation.mutate(!business.isBotActive)}
                className="w-fit rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-md text-light-on-primary disabled:opacity-60"
              >
                {business.isBotActive ? 'Apagar bot' : 'Encender bot'}
              </button>
              {botError ? (
                <p className="font-body text-body-sm text-destructive" role="alert">
                  {botError}
                </p>
              ) : null}
            </section>
          </>
        ) : null}
      </div>
    </div>
  )
}
