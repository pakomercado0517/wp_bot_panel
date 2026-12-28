import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  createOperatorInvite,
  getOperatorWhatsapp,
  listOperatorBusinesses,
} from '@/api/operator'
import { ApiRequestError } from '@/api/client'
import { queryKeys } from '@/api/query-keys'
import { BrandLogo } from '@/components/brand-logo'
import { getAuthSubmitError } from '@/features/auth/auth-errors'
import {
  billingStatusClassName,
  billingStatusLabel,
} from '@/features/operator/billing-ui'
import { useOperatorKey } from '@/features/operator/use-operator-key'
import { paths } from '@/routes/paths'

function whatsappLabel(state: string | undefined): string {
  if (state === 'open') {
    return 'Conectado'
  }
  if (state === 'connecting') {
    return 'Esperando escaneo'
  }
  if (state === 'close') {
    return 'Desconectado'
  }
  return 'Sin consultar'
}

function BusinessWhatsappState({
  businessId,
  operatorKey,
  onUnauthorized,
}: {
  businessId: string
  operatorKey: string
  onUnauthorized: () => void
}) {
  const statusQuery = useQuery({
    queryKey: queryKeys.operator.whatsappStatus(businessId),
    queryFn: () => getOperatorWhatsapp(businessId, operatorKey),
    retry: false,
  })

  useEffect(() => {
    if (
      statusQuery.error instanceof ApiRequestError &&
      statusQuery.error.error.code === 'OPERATOR_UNAUTHORIZED'
    ) {
      onUnauthorized()
    }
  }, [onUnauthorized, statusQuery.error])

  return (
    <span className="font-body text-body-sm text-light-on-surface-variant">
      WhatsApp: {whatsappLabel(statusQuery.data?.state)}
    </span>
  )
}

export function OperatorBusinessesPage() {
  const { operatorKey, rejectOperatorKey } = useOperatorKey()
  const [inviteUrl, setInviteUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const listQuery = useQuery({
    queryKey: queryKeys.operator.businesses(),
    queryFn: () => listOperatorBusinesses(operatorKey),
    retry: false,
  })

  useEffect(() => {
    if (
      listQuery.error instanceof ApiRequestError &&
      listQuery.error.error.code === 'OPERATOR_UNAUTHORIZED'
    ) {
      rejectOperatorKey()
    }
  }, [listQuery.error, rejectOperatorKey])

  const inviteMutation = useMutation({
    mutationFn: () => createOperatorInvite(operatorKey),
    onSuccess: (data) => {
      setActionError(null)
      setInviteUrl(data.inviteUrl)
      setCopied(false)
    },
    onError: (error: unknown) => {
      if (
        error instanceof ApiRequestError &&
        error.error.code === 'OPERATOR_UNAUTHORIZED'
      ) {
        rejectOperatorKey()
        return
      }
      setActionError(getAuthSubmitError(error))
    },
  })

  async function copyInvite() {
    if (!inviteUrl) {
      return
    }
    await navigator.clipboard.writeText(inviteUrl)
    setCopied(true)
  }

  const businesses = listQuery.data ?? []

  return (
    <div className="min-h-screen bg-light-surface px-page-margin py-gutter-xl font-body text-light-on-surface">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-lg">
        <Link
          to={paths.home}
          className="inline-flex items-center gap-gutter-sm self-start text-light-primary"
        >
          <BrandLogo />
        </Link>

        <header className="flex flex-col gap-gutter-sm sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-headline text-headline-sm tracking-tight">
              Negocios
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Crea una invitación, carga datos y conecta WhatsApp.
            </p>
          </div>
          <button
            type="button"
            disabled={inviteMutation.isPending}
            onClick={() => inviteMutation.mutate()}
            className="rounded-md bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary disabled:opacity-60"
          >
            {inviteMutation.isPending ? 'Creando…' : 'Crear invitación'}
          </button>
        </header>

        {inviteUrl ? (
          <div className="flex flex-col gap-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
            <p className="font-label text-label-md">Enlace de invitación</p>
            <p className="break-all font-body text-body-sm">{inviteUrl}</p>
            <button
              type="button"
              onClick={() => {
                void copyInvite()
              }}
              className="w-fit rounded border border-light-outline-variant px-gutter-sm py-gutter-xs font-label text-label-md"
            >
              {copied ? 'Copiado' : 'Copiar enlace'}
            </button>
          </div>
        ) : null}

        {actionError ? (
          <p className="rounded bg-destructive/10 px-gutter-md py-gutter-sm font-body text-body-sm text-destructive" role="alert">
            {actionError}
          </p>
        ) : null}

        {listQuery.isPending ? (
          <p className="font-body text-body-md text-light-on-surface-variant">
            Cargando negocios…
          </p>
        ) : null}

        {listQuery.error &&
        !(
          listQuery.error instanceof ApiRequestError &&
          listQuery.error.error.code === 'OPERATOR_UNAUTHORIZED'
        ) ? (
          <p className="rounded bg-destructive/10 px-gutter-md py-gutter-sm font-body text-body-sm text-destructive" role="alert">
            {getAuthSubmitError(listQuery.error)}
          </p>
        ) : null}

        {listQuery.isSuccess && businesses.length === 0 ? (
          <p className="font-body text-body-md text-light-on-surface-variant">
            Todavía no hay negocios. Crea una invitación para el primer alta.
          </p>
        ) : null}

        <ul className="flex flex-col gap-gutter-sm">
          {businesses.map((business) => (
            <li key={business.id}>
              <Link
                to={paths.operatorBusiness(business.id)}
                className="flex flex-col gap-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md transition-colors hover:border-light-primary"
              >
                <span className="font-title text-title-md">{business.name}</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  {business.ownerEmail || 'Sin correo de dueño'}
                </span>
                <span className="flex flex-wrap items-center gap-gutter-sm">
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Bot {business.isBotActive ? 'encendido' : 'apagado'}
                  </span>
                  <span className={billingStatusClassName(business.billingStatus)}>
                    {billingStatusLabel(business.billingStatus, business.paidUntil)}
                  </span>
                </span>
                <BusinessWhatsappState
                  businessId={business.id}
                  operatorKey={operatorKey}
                  onUnauthorized={rejectOperatorKey}
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
