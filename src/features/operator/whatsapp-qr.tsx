import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { connectOperatorWhatsapp } from '@/api/operator'
import { ApiRequestError } from '@/api/client'
import { queryKeys } from '@/api/query-keys'
import type { WhatsappConnectionState } from '@/api/types'
import {
  getAuthSubmitError,
  getRateLimitCooldownMs,
  isRateLimited,
} from '@/features/auth/auth-errors'

const QR_POLL_MS = 10_000

type WhatsappQrProps = {
  businessId: string
  businessName: string
  operatorKey: string
  onOperatorUnauthorized: () => void
  onConnected?: () => void
}

function pollInterval(
  state: WhatsappConnectionState | undefined,
  error: unknown,
): number | false {
  if (state === 'open') {
    return false
  }
  if (!(error instanceof ApiRequestError)) {
    return QR_POLL_MS
  }
  if (isRateLimited(error)) {
    return getRateLimitCooldownMs()
  }
  if (
    error.error.code === 'OPERATOR_UNAUTHORIZED' ||
    error.error.code === 'VALIDATION_ERROR' ||
    error.error.code === 'BUSINESS_NOT_FOUND' ||
    error.error.code === 'API_PUBLIC_URL_REQUIRED'
  ) {
    return false
  }
  return QR_POLL_MS
}

function connectionMessage(error: ApiRequestError): string {
  switch (error.error.code) {
    case 'API_PUBLIC_URL_REQUIRED':
      return 'El servidor no tiene la URL pública del API. Sin eso WhatsApp no puede avisar los mensajes.'
    case 'EVOLUTION_CONNECT_FAILED':
      return 'Evolution no respondió. Volvemos a intentar.'
    case 'BUSINESS_NOT_FOUND':
      return 'No se encontró el negocio.'
    case 'VALIDATION_ERROR':
      return 'Faltan datos del negocio para conectar WhatsApp.'
    default:
      return getAuthSubmitError(error)
  }
}

export function WhatsappQr({
  businessId,
  businessName,
  operatorKey,
  onOperatorUnauthorized,
  onConnected,
}: WhatsappQrProps) {
  const connectionQuery = useQuery({
    queryKey: queryKeys.operator.whatsapp(businessId),
    queryFn: () => connectOperatorWhatsapp(businessId, operatorKey),
    retry: false,
    staleTime: 0,
    refetchIntervalInBackground: true,
    refetchInterval: (query) =>
      pollInterval(query.state.data?.state, query.state.error),
  })

  const connected = connectionQuery.data?.state === 'open'

  useEffect(() => {
    if (
      connectionQuery.error instanceof ApiRequestError &&
      connectionQuery.error.error.code === 'OPERATOR_UNAUTHORIZED'
    ) {
      onOperatorUnauthorized()
    }
  }, [connectionQuery.error, onOperatorUnauthorized])

  useEffect(() => {
    if (connected) {
      onConnected?.()
    }
  }, [connected, onConnected])

  const connection = connectionQuery.data
  const error =
    connectionQuery.error instanceof ApiRequestError
      ? connectionQuery.error
      : null

  return (
    <div className="mb-gutter-lg flex flex-col items-center gap-gutter-sm rounded border border-light-outline-variant/70 bg-light-surface px-gutter-md py-gutter-lg">
      <h2 className="self-start font-title text-title-md text-light-on-surface">
        WhatsApp de {businessName}
      </h2>

      {connection?.state === 'open' ? (
        <p className="self-start font-body text-body-md text-light-on-surface" role="status">
          El número quedó conectado.
        </p>
      ) : (
        <p className="self-start font-body text-body-sm text-light-on-surface-variant">
          Escanea el código con WhatsApp del negocio. Se actualiza solo.
        </p>
      )}

      {connectionQuery.isPending ? (
        <p className="font-body text-body-sm text-light-on-surface-variant" role="status">
          Preparando el código QR…
        </p>
      ) : null}

      {connection && connection.state !== 'open' && connection.qr ? (
        <img
          src={connection.qr}
          alt="Código QR de WhatsApp"
          className="size-64 bg-white p-2"
        />
      ) : null}

      {connection && connection.state !== 'open' && !connection.qr && !error ? (
        <p className="font-body text-body-sm text-light-on-surface-variant" role="status">
          Preparando el código QR…
        </p>
      ) : null}

      {error && error.error.code !== 'OPERATOR_UNAUTHORIZED' ? (
        <p
          className="self-stretch rounded bg-destructive/10 px-gutter-md py-gutter-sm font-body text-body-sm text-destructive"
          role="alert"
        >
          {connectionMessage(error)}
        </p>
      ) : null}
    </div>
  )
}
