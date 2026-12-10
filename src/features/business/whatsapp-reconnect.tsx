import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Unplug, X } from 'lucide-react'
import {
  connectBusinessWhatsapp,
  getBusinessWhatsapp,
} from '@/api/business'
import { ApiRequestError } from '@/api/client'
import { queryKeys } from '@/api/query-keys'
import type { WhatsappConnectionState } from '@/api/types'
import {
  getAuthSubmitError,
  getRateLimitCooldownMs,
  isRateLimited,
} from '@/features/auth/auth-errors'

const STATUS_POLL_MS = 60_000
const CONNECTION_POLL_MS = 10_000

function connectionPollInterval(
  state: WhatsappConnectionState | undefined,
  error: unknown,
): number | false {
  if (state === 'open') {
    return false
  }
  if (!(error instanceof ApiRequestError)) {
    return CONNECTION_POLL_MS
  }
  if (isRateLimited(error)) {
    return getRateLimitCooldownMs()
  }
  if (error.error.code === 'API_PUBLIC_URL_REQUIRED') {
    return false
  }
  return CONNECTION_POLL_MS
}

function connectionMessage(error: ApiRequestError): string {
  switch (error.error.code) {
    case 'API_PUBLIC_URL_REQUIRED':
      return 'Falta la URL pública del API. Es un fallo del servidor, no de tu número.'
    case 'EVOLUTION_CONNECT_FAILED':
      return 'Evolution no respondió. Volvemos a intentar.'
    case 'RATE_LIMITED':
      return 'Demasiadas consultas. Esperamos un momento y volvemos a pedir el código.'
    default:
      return getAuthSubmitError(error)
  }
}

type WhatsappReconnectDialogProps = {
  onClose: () => void
}

function WhatsappReconnectDialog({ onClose }: WhatsappReconnectDialogProps) {
  const queryClient = useQueryClient()
  const dialogRef = useRef<HTMLDivElement>(null)
  const connectionQuery = useQuery({
    queryKey: queryKeys.business.whatsappConnection(),
    queryFn: connectBusinessWhatsapp,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchIntervalInBackground: true,
    refetchInterval: (query) =>
      connectionPollInterval(query.state.data?.state, query.state.error),
  })

  const connected = connectionQuery.data?.state === 'open'

  useEffect(() => {
    if (!connected) {
      return
    }
    void queryClient.invalidateQueries({
      queryKey: queryKeys.business.whatsappStatus(),
    })
  }, [connected, queryClient])

  useEffect(() => {
    const previouslyFocused = document.activeElement
    dialogRef.current?.focus()

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus()
      }
    }
  }, [onClose])

  const connection = connectionQuery.data
  const error =
    connectionQuery.error instanceof ApiRequestError
      ? connectionQuery.error
      : null
  const showQr = Boolean(connection && connection.state !== 'open' && connection.qr)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 px-gutter-md">
      <div className="absolute inset-0" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="whatsapp-reconnect-title"
        aria-describedby="whatsapp-reconnect-description"
        tabIndex={-1}
        className="relative flex w-full max-w-md flex-col gap-gutter-md rounded border border-light-outline-variant bg-light-surface px-gutter-lg py-gutter-lg shadow-lg outline-none"
      >
        <div className="flex items-start justify-between gap-gutter-sm">
          <h2
            id="whatsapp-reconnect-title"
            className="font-title text-title-md text-light-on-surface"
          >
            Volver a vincular WhatsApp
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container hover:text-light-on-surface"
            aria-label="Cerrar"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        {connected ? (
          <p
            id="whatsapp-reconnect-description"
            className="font-body text-body-md text-light-on-surface"
            role="status"
          >
            El número quedó conectado.
          </p>
        ) : (
          <p
            id="whatsapp-reconnect-description"
            className="font-body text-body-sm text-light-on-surface-variant"
          >
            Escanea el código con el mismo número del negocio, en WhatsApp →
            Dispositivos vinculados.
          </p>
        )}

        {connectionQuery.isPending ? (
          <p
            className="font-body text-body-sm text-light-on-surface-variant"
            role="status"
          >
            Preparando el código QR…
          </p>
        ) : null}

        {showQr && connection?.qr ? (
          <img
            src={connection.qr}
            alt="Código QR de WhatsApp"
            className="mx-auto size-64 bg-white p-2"
          />
        ) : null}

        {connection && connection.state !== 'open' && !connection.qr && !error ? (
          <p
            className="font-body text-body-sm text-light-on-surface-variant"
            role="status"
          >
            Preparando el código QR…
          </p>
        ) : null}

        {error ? (
          <p
            className="rounded bg-destructive/10 px-gutter-md py-gutter-sm font-body text-body-sm text-destructive"
            role="alert"
          >
            {connectionMessage(error)}
          </p>
        ) : null}
      </div>
    </div>
  )
}

export function WhatsappReconnect() {
  const [dialogOpen, setDialogOpen] = useState(false)
  const closeDialog = useCallback(() => {
    setDialogOpen(false)
  }, [])
  const statusQuery = useQuery({
    queryKey: queryKeys.business.whatsappStatus(),
    queryFn: getBusinessWhatsapp,
    retry: false,
    refetchInterval: STATUS_POLL_MS,
  })

  const state = statusQuery.data?.state
  const disconnected = state === 'close' || state === 'connecting'

  return (
    <>
      {disconnected ? (
        <div
          role="status"
          className="flex shrink-0 flex-wrap items-center justify-between gap-gutter-sm border-b border-warning/30 bg-warning-container px-gutter-lg py-gutter-sm text-on-warning-container"
        >
          <div className="flex min-w-0 items-center gap-gutter-sm">
            <Unplug className="size-4 shrink-0" aria-hidden />
            <p className="font-body text-body-sm">
              WhatsApp está desconectado. El bot no puede contestar.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDialogOpen(true)
            }}
            className="rounded bg-warning px-gutter-sm py-gutter-xs font-label text-label-md text-on-warning transition-opacity duration-state-change ease-state-change hover:opacity-90"
          >
            Volver a vincular
          </button>
        </div>
      ) : null}
      {dialogOpen ? (
        <WhatsappReconnectDialog onClose={closeDialog} />
      ) : null}
    </>
  )
}
